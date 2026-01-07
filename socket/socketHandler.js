const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Message = require('../models/Message');
const Conversation = require('../models/Conversation');

// Store online users: { userId: socketId }
const onlineUsers = new Map();

// Export untuk akses di routes
const getOnlineUsers = () => onlineUsers;

module.exports = (io) => {
  // Export untuk digunakan di routes
  module.exports.io = io;
  module.exports.getOnlineUsers = getOnlineUsers;
  
  // Middleware untuk authentication
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth.token;
      
      if (!token) {
        return next(new Error('Authentication error: No token provided'));
      }

      // Verify token
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(decoded.id).select('-password');
      
      if (!user) {
        return next(new Error('Authentication error: User not found'));
      }

      // Attach user info to socket
      socket.userId = user._id.toString();
      socket.userName = user.name;
      socket.userAvatar = user.avatar;
      
      next();
    } catch (error) {
      console.error('Socket auth error:', error.message);
      next(new Error('Authentication error: Invalid token'));
    }
  });

  io.on('connection', (socket) => {
    console.log(`✅ User connected: ${socket.userName} (${socket.userId})`);

    // Add user to online users
    onlineUsers.set(socket.userId, socket.id);

    // Update user status to online
    User.findByIdAndUpdate(socket.userId, { 
      status: 'online',
      lastSeen: Date.now()
    }).then(() => {
      // Broadcast to all users that this user is online
      io.emit('user-status-changed', {
        userId: socket.userId,
        status: 'online'
      });
    });

    // Send list of online users to the connected user
    socket.emit('online-users', Array.from(onlineUsers.keys()));

    // Join user to their personal room (for private notifications)
    socket.join(socket.userId);

    /**
     * Event: send-message
     * Send private message to another user
     */
    socket.on('send-message', async (data) => {
      try {
        const { conversationId, receiverId, content } = data;

        // Validation
        if (!content || !content.trim()) {
          socket.emit('error', { message: 'Message content cannot be empty' });
          return;
        }

        if (!conversationId && !receiverId) {
          socket.emit('error', { message: 'Either conversationId or receiverId is required' });
          return;
        }

        let conversation;
        let actualReceiverId;

        // Case 1: conversationId provided
        if (conversationId) {
          conversation = await Conversation.findById(conversationId);
          if (!conversation) {
            socket.emit('error', { message: 'Conversation not found' });
            return;
          }

          if (!conversation.isParticipant(socket.userId)) {
            socket.emit('error', { message: 'Not authorized' });
            return;
          }

          actualReceiverId = conversation.participants.find(
            p => p.toString() !== socket.userId
          );
        } 
        // Case 2: receiverId provided (auto-create conversation)
        else if (receiverId) {
          if (receiverId === socket.userId) {
            socket.emit('error', { message: 'Cannot send message to yourself' });
            return;
          }

          const receiver = await User.findById(receiverId);
          if (!receiver) {
            socket.emit('error', { message: 'Receiver not found' });
            return;
          }

          conversation = await Conversation.findOrCreate(socket.userId, receiverId);
          actualReceiverId = receiverId;
        }

        // Create message
        const message = await Message.create({
          senderName: socket.userName,
          senderAvatar: socket.userAvatar,
          senderId: socket.userId,
          receiverId: actualReceiverId,
          conversationId: conversation._id,
          content: content.trim(),
          timestamp: new Date()
        });

        // Update conversation
        conversation.lastMessage = message._id;
        conversation.lastMessageAt = message.timestamp;
        const receiverUnreadCount = conversation.unreadCount?.get(actualReceiverId.toString()) || 0;
        conversation.unreadCount.set(actualReceiverId.toString(), receiverUnreadCount + 1);
        await conversation.save();

        // Populate conversation for response
        await conversation.populate('lastMessage');

        // Format conversation response
        const formattedConversation = {
          _id: conversation._id,
          participants: conversation.participants.map(p => p.toString()),
          lastMessage: conversation.lastMessage,
          createdAt: conversation.createdAt,
          updatedAt: conversation.updatedAt
        };

        // Send to receiver if online
        const receiverSocketId = onlineUsers.get(actualReceiverId.toString());
        if (receiverSocketId) {
          io.to(receiverSocketId).emit('newMessage', message.toObject());
        }

        // Send confirmation to sender
        socket.emit('message-sent', {
          message: message.toObject(),
          conversation: formattedConversation
        });

      } catch (error) {
        console.error('Error sending message:', error);
        socket.emit('error', { message: 'Failed to send message' });
      }
    });

    /**
     * Event: typing
     * Send typing indicator to receiver
     */
    socket.on('typing', (data) => {
      const { receiverId, conversationId } = data;
      const receiverSocketId = onlineUsers.get(receiverId);
      
      if (receiverSocketId) {
        io.to(receiverSocketId).emit('user-typing', {
          userId: socket.userId,
          userName: socket.userName,
          conversationId
        });
      }
    });

    /**
     * Event: stop-typing
     * Stop typing indicator
     */
    socket.on('stop-typing', (data) => {
      const { receiverId, conversationId } = data;
      const receiverSocketId = onlineUsers.get(receiverId);
      
      if (receiverSocketId) {
        io.to(receiverSocketId).emit('user-stop-typing', {
          userId: socket.userId,
          conversationId
        });
      }
    });

    /**
     * Event: mark-read
     * Mark messages as read
     */
    socket.on('mark-read', async (data) => {
      try {
        const { conversationId, senderId } = data;

        // Mark all messages as read
        await Message.updateMany(
          {
            conversationId,
            receiverId: socket.userId,
            read: false
          },
          {
            $set: { read: true }
          }
        );

        // Update conversation unread count
        const conversation = await Conversation.findById(conversationId);
        if (conversation) {
          conversation.unreadCount.set(socket.userId, 0);
          await conversation.save();
        }

        // Notify sender that messages were read
        const senderSocketId = onlineUsers.get(senderId);
        if (senderSocketId) {
          io.to(senderSocketId).emit('messages-read', {
            conversationId,
            readBy: socket.userId
          });
        }

        socket.emit('mark-read-success', { conversationId });

      } catch (error) {
        console.error('Error marking messages as read:', error);
        socket.emit('error', { message: 'Failed to mark messages as read' });
      }
    });

    /**
     * Event: disconnect
     * Handle user disconnection
     */
    socket.on('disconnect', async () => {
      console.log(`❌ User disconnected: ${socket.userName} (${socket.userId})`);

      // Remove user from online users
      onlineUsers.delete(socket.userId);

      // Update user status to offline
      await User.findByIdAndUpdate(socket.userId, {
        status: 'offline',
        lastSeen: Date.now()
      });

      // Broadcast to all users that this user is offline
      io.emit('user-status-changed', {
        userId: socket.userId,
        status: 'offline',
        lastSeen: Date.now()
      });
    });

    /**
     * Event: error
     * Handle socket errors
     */
    socket.on('error', (error) => {
      console.error('Socket error:', error);
    });
  });

  return io;
};
