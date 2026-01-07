const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const Message = require('../models/Message');
const Conversation = require('../models/Conversation');
const User = require('../models/User');

/**
 * @route   GET /api/messages?conversationId=xxx&page=1&limit=50
 * @desc    Get messages for a conversation with pagination
 * @access  Private
 */
router.get('/', protect, async (req, res) => {
  try {
    const userId = req.userId;
    const { conversationId, page = 1, limit = 50 } = req.query;

    // Validation
    if (!conversationId) {
      return res.status(400).json({
        success: false,
        message: 'Conversation ID is required'
      });
    }

    // Check if conversation exists and user is participant
    const conversation = await Conversation.findById(conversationId);
    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: 'Conversation not found'
      });
    }

    if (!conversation.isParticipant(userId)) {
      return res.status(403).json({
        success: false,
        message: 'You are not a participant in this conversation'
      });
    }

    // Parse pagination params
    const pageNum = parseInt(page);
    const limitNum = parseInt(limit);
    const skip = (pageNum - 1) * limitNum;

    // Get messages with pagination
    const messages = await Message.find({ conversationId })
      .sort({ timestamp: 1 }) // Oldest first
      .skip(skip)
      .limit(limitNum);

    // Check if there are more messages
    const totalMessages = await Message.countDocuments({ conversationId });
    const hasMore = skip + messages.length < totalMessages;

    // Mark messages as read for current user
    const unreadMessages = messages.filter(
      msg => !msg.read && msg.receiverId.toString() === userId
    );

    if (unreadMessages.length > 0) {
      await Message.updateMany(
        {
          _id: { $in: unreadMessages.map(m => m._id) },
          receiverId: userId
        },
        { $set: { read: true } }
      );

      // Decrement unread count in conversation
      const currentUnreadCount = conversation.unreadCount?.get(userId) || 0;
      const newUnreadCount = Math.max(0, currentUnreadCount - unreadMessages.length);
      conversation.unreadCount.set(userId, newUnreadCount);
      await conversation.save();
    }

    res.json({
      success: true,
      data: messages,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total: totalMessages,
        hasMore
      }
    });
  } catch (error) {
    console.error('Error fetching messages:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching messages'
    });
  }
});

/**
 * @route   POST /api/messages
 * @desc    Send a new message (auto-create conversation if not exists)
 * @access  Private
 */
router.post('/', protect, async (req, res) => {
  try {
    const userId = req.userId;
    const user = req.user;
    const { conversationId, receiverId, content } = req.body;

    // Validation
    if (!content) {
      return res.status(400).json({
        success: false,
        message: 'Content is required'
      });
    }

    if (!content.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Message content cannot be empty'
      });
    }

    // Need either conversationId OR receiverId
    if (!conversationId && !receiverId) {
      return res.status(400).json({
        success: false,
        message: 'Either conversationId or receiverId is required'
      });
    }

    let conversation;
    let actualReceiverId;

    // Case 1: conversationId provided
    if (conversationId) {
      conversation = await Conversation.findById(conversationId);
      if (!conversation) {
        return res.status(404).json({
          success: false,
          message: 'Conversation not found'
        });
      }

      if (!conversation.isParticipant(userId)) {
        return res.status(403).json({
          success: false,
          message: 'You are not a participant in this conversation'
        });
      }

      // Get receiver ID (the other participant)
      actualReceiverId = conversation.participants.find(
        p => p.toString() !== userId
      );
    } 
    // Case 2: receiverId provided (auto-create conversation)
    else if (receiverId) {
      if (receiverId === userId) {
        return res.status(400).json({
          success: false,
          message: 'Cannot send message to yourself'
        });
      }

      // Check if receiver exists
      const receiver = await User.findById(receiverId);
      if (!receiver) {
        return res.status(404).json({
          success: false,
          message: 'Receiver not found'
        });
      }

      // Find or create conversation
      conversation = await Conversation.findOrCreate(userId, receiverId);
      actualReceiverId = receiverId;
    }

    // Create message with auto-populated sender info
    const message = await Message.create({
      senderName: user.name,
      senderAvatar: user.avatar,
      senderId: userId,
      receiverId: actualReceiverId,
      conversationId: conversation._id,
      content: content.trim(),
      timestamp: new Date()
    });

    // Update conversation
    conversation.lastMessage = message._id;
    conversation.lastMessageAt = message.timestamp;
    
    // Increment unread count for receiver
    const receiverUnreadCount = conversation.unreadCount?.get(actualReceiverId.toString()) || 0;
    conversation.unreadCount.set(actualReceiverId.toString(), receiverUnreadCount + 1);
    
    await conversation.save();

    // ✅ EMIT SOCKET EVENT untuk real-time
    const socketHandler = require('../socket/socketHandler');
    const io = socketHandler.io;
    const onlineUsers = socketHandler.getOnlineUsers();

    if (io && onlineUsers) {
      const receiverSocketId = onlineUsers.get(actualReceiverId.toString());
      
      if (receiverSocketId) {
        // Emit message langsung (sesuai frontend listener)
        io.to(receiverSocketId).emit('newMessage', message);

        console.log(`📤 Socket event sent to ${actualReceiverId}:`, {
          event: 'newMessage',
          socketId: receiverSocketId,
          messageId: message._id
        });
      } else {
        console.log(`⚠️ Receiver ${actualReceiverId} is offline`);
      }
    }

    res.status(201).json({
      success: true,
      data: message
    });
  } catch (error) {
    console.error('Error sending message:', error);
    res.status(500).json({
      success: false,
      message: 'Error sending message'
    });
  }
});

/**
 * @route   PATCH /api/messages/read/:conversationId
 * @desc    Mark all messages in conversation as read
 * @access  Private
 */
router.patch('/read/:conversationId', protect, async (req, res) => {
  try {
    const userId = req.userId;
    const { conversationId } = req.params;

    // Check if conversation exists and user is participant
    const conversation = await Conversation.findById(conversationId);
    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: 'Conversation not found'
      });
    }

    if (!conversation.isParticipant(userId)) {
      return res.status(403).json({
        success: false,
        message: 'You are not a participant in this conversation'
      });
    }

    // Mark all unread messages as read
    await Message.updateMany(
      {
        conversationId,
        receiverId: userId,
        read: false
      },
      {
        $set: { read: true }
      }
    );

    // Reset unread count for user
    conversation.unreadCount.set(userId, 0);
    await conversation.save();

    res.json({
      success: true,
      message: 'Messages marked as read'
    });
  } catch (error) {
    console.error('Error marking messages as read:', error);
    res.status(500).json({
      success: false,
      message: 'Error marking messages as read'
    });
  }
});

module.exports = router;
