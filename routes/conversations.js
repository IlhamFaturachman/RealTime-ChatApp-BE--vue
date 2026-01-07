const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const Conversation = require('../models/Conversation');
const Message = require('../models/Message');
const User = require('../models/User');

/**
 * @route   GET /api/conversations
 * @desc    Get all conversations for logged in user
 * @access  Private
 */
router.get('/', protect, async (req, res) => {
  try {
    const userId = req.userId;

    // Find all conversations where user is participant
    const conversations = await Conversation.find({
      participants: userId
    })
    .populate('participants', '_id name username email avatar status lastSeen')
    .populate('lastMessage')
    .sort({ updatedAt: -1 });

    // Format response with populated participants
    const formattedConversations = conversations.map(conv => {
      const convObj = conv.toObject();
      
      return {
        _id: convObj._id,
        participants: convObj.participants,
        lastMessage: convObj.lastMessage,
        createdAt: convObj.createdAt,
        updatedAt: convObj.updatedAt
      };
    });

    res.json({
      success: true,
      data: formattedConversations
    });
  } catch (error) {
    console.error('Error fetching conversations:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching conversations'
    });
  }
});

/**
 * @route   POST /api/conversations
 * @desc    Create new conversation or return existing
 * @access  Private
 */
router.post('/', protect, async (req, res) => {
  try {
    const { participantId } = req.body;
    const userId = req.userId;

    // Validation
    if (!participantId) {
      return res.status(400).json({
        success: false,
        message: 'Participant ID is required'
      });
    }

    if (participantId === userId) {
      return res.status(400).json({
        success: false,
        message: 'Cannot create conversation with yourself'
      });
    }

    // Check if participant exists
    const participant = await User.findById(participantId);
    if (!participant) {
      return res.status(404).json({
        success: false,
        message: 'Participant not found'
      });
    }

    // Find or create conversation
    const conversation = await Conversation.findOrCreate(userId, participantId);
    await conversation.populate('participants', '_id name username email avatar status lastSeen');
    await conversation.populate('lastMessage');

    // Format response with populated participants
    const formattedConversation = {
      _id: conversation._id,
      participants: conversation.participants,
      lastMessage: conversation.lastMessage,
      createdAt: conversation.createdAt,
      updatedAt: conversation.updatedAt
    };

    res.status(201).json({
      success: true,
      data: formattedConversation
    });
  } catch (error) {
    console.error('Error creating conversation:', error);
    res.status(500).json({
      success: false,
      message: 'Error creating conversation'
    });
  }
});

/**
 * @route   GET /api/conversations/:id
 * @desc    Get conversation by ID
 * @access  Private
 */
router.get('/:id', protect, async (req, res) => {
  try {
    const userId = req.userId;
    const conversationId = req.params.id;

    const conversation = await Conversation.findById(conversationId)
      .populate('participants', '_id name username email avatar status lastSeen')
      .populate('lastMessage');

    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: 'Conversation not found'
      });
    }

    // Check if user is participant
    if (!conversation.isParticipant(userId)) {
      return res.status(403).json({
        success: false,
        message: 'You are not a participant in this conversation'
      });
    }

    // Format response with populated participants
    const formattedConversation = {
      _id: conversation._id,
      participants: conversation.participants,
      lastMessage: conversation.lastMessage,
      createdAt: conversation.createdAt,
      updatedAt: conversation.updatedAt
    };

    res.json({
      success: true,
      data: formattedConversation
    });
  } catch (error) {
    console.error('Error fetching conversation:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching conversation'
    });
  }
});

module.exports = router;
