const mongoose = require('mongoose');

const conversationSchema = new mongoose.Schema({
  participants: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  }],
  lastMessage: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Message'
  },
  lastMessageAt: {
    type: Date,
    default: Date.now,
    index: true
  },
  // unreadCount per user: { userId: count }
  unreadCount: {
    type: Map,
    of: Number,
    default: {}
  }
}, {
  timestamps: true
});

// Index untuk query yang lebih cepat
conversationSchema.index({ participants: 1 });
conversationSchema.index({ lastMessageAt: -1 });

// Method untuk check if user is participant
conversationSchema.methods.isParticipant = function(userId) {
  return this.participants.some(p => p.toString() === userId.toString());
};

// Static method untuk find or create conversation
conversationSchema.statics.findOrCreate = async function(participant1, participant2) {
  let conversation = await this.findOne({
    participants: { $all: [participant1, participant2] }
  }).populate('lastMessage');

  if (!conversation) {
    conversation = await this.create({
      participants: [participant1, participant2],
      unreadCount: {
        [participant1]: 0,
        [participant2]: 0
      }
    });
  }

  return conversation;
};

module.exports = mongoose.model('Conversation', conversationSchema);
