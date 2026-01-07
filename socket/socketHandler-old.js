const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Message = require('../models/Message');

// Store online users
const onlineUsers = new Map();

module.exports = (io) => {
  // Middleware untuk authentication
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth.token;
      
      if (!token) {
        return next(new Error('Authentication error'));
      }

      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(decoded.id).select('-password');
      
      if (!user) {
        return next(new Error('User not found'));
      }

      socket.userId = user._id.toString();
      socket.username = user.username;
      next();
    } catch (error) {
      next(new Error('Authentication error'));
    }
  });

  io.on('connection', (socket) => {
    console.log(`User connected: ${socket.username} (${socket.userId})`);

    // Add user to online users
    onlineUsers.set(socket.userId, socket.id);

    // Update user status to online
    User.findByIdAndUpdate(socket.userId, { 
      status: 'online',
      lastSeen: Date.now()
    }).then(() => {
      // Broadcast to all users that this user is online
      io.emit('user-status', {
        userId: socket.userId,
        status: 'online'
      });
    });

    // Send list of online users
    socket.emit('online-users', Array.from(onlineUsers.keys()));

    // Join user to their personal room
    socket.join(socket.userId);

    // Handle private message
    socket.on('private-message', async (data) => {
      try {
        const { receiverId, content, type } = data;

        // Save message to database
        const message = await Message.create({
          sender: socket.userId,
          receiver: receiverId,
          content,
          type: type || 'text'
        });

        const populatedMessage = await Message.findById(message._id)
          .populate('sender', 'username avatar status')
          .populate('receiver', 'username avatar status');

        // Send to receiver if online
        const receiverSocketId = onlineUsers.get(receiverId);
        if (receiverSocketId) {
          io.to(receiverSocketId).emit('receive-message', populatedMessage);
        }

        // Send confirmation to sender
        socket.emit('message-sent', populatedMessage);

      } catch (error) {
        console.error('Error sending message:', error);
        socket.emit('message-error', { error: 'Failed to send message' });
      }
    });

    // Handle typing indicator
    socket.on('typing', (data) => {
      const { receiverId } = data;
      const receiverSocketId = onlineUsers.get(receiverId);
      
      if (receiverSocketId) {
        io.to(receiverSocketId).emit('user-typing', {
          userId: socket.userId,
          username: socket.username
        });
      }
    });

    // Handle stop typing
    socket.on('stop-typing', (data) => {
      const { receiverId } = data;
      const receiverSocketId = onlineUsers.get(receiverId);
      
      if (receiverSocketId) {
        io.to(receiverSocketId).emit('user-stop-typing', {
          userId: socket.userId
        });
      }
    });

    // Handle message read
    socket.on('message-read', async (data) => {
      try {
        const { messageId, senderId } = data;

        await Message.findByIdAndUpdate(messageId, {
          read: true,
          readAt: Date.now()
        });

        // Notify sender that message was read
        const senderSocketId = onlineUsers.get(senderId);
        if (senderSocketId) {
          io.to(senderSocketId).emit('message-read-confirmation', {
            messageId,
            readBy: socket.userId,
            readAt: Date.now()
          });
        }
      } catch (error) {
        console.error('Error marking message as read:', error);
      }
    });

    // Handle disconnect
    socket.on('disconnect', async () => {
      console.log(`User disconnected: ${socket.username} (${socket.userId})`);

      // Remove user from online users
      onlineUsers.delete(socket.userId);

      // Update user status to offline
      await User.findByIdAndUpdate(socket.userId, {
        status: 'offline',
        lastSeen: Date.now()
      });

      // Broadcast to all users that this user is offline
      io.emit('user-status', {
        userId: socket.userId,
        status: 'offline',
        lastSeen: Date.now()
      });
    });

    // Handle errors
    socket.on('error', (error) => {
      console.error('Socket error:', error);
    });
  });

  // Return io instance for use in other parts of the application
  return io;
};
