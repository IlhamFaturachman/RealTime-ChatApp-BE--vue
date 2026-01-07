const mongoose = require('mongoose');
const dotenv = require('dotenv');
const Conversation = require('./models/Conversation');
const Message = require('./models/Message');
const User = require('./models/User');

dotenv.config();

const seedConversation = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('MongoDB Connected');

    // IDs dari users yang sudah ada
    const andiId = '695dd782cca67f00ea9927df';
    const ilhamId = '695dd782cca67f00ea9927d7';

    // Get user info
    const andi = await User.findById(andiId);
    const ilham = await User.findById(ilhamId);

    if (!andi || !ilham) {
      console.error('Users not found! Run seedUsers.js first');
      process.exit(1);
    }

    console.log(`Found users: ${andi.name} and ${ilham.name}`);

    // Clear existing conversations and messages
    await Conversation.deleteMany({});
    await Message.deleteMany({});
    console.log('Cleared existing conversations and messages');

    // Create conversation
    const conversation = await Conversation.create({
      participants: [andiId, ilhamId],
      unreadCount: {
        [andiId]: 0,
        [ilhamId]: 2  // Ilham has 2 unread messages from Andi
      }
    });

    console.log('Created conversation');

    // Create messages (Andi -> Ilham)
    const messages = [
      {
        senderName: andi.name,
        senderAvatar: andi.avatar,
        senderId: andiId,
        receiverId: ilhamId,
        conversationId: conversation._id,
        content: 'Hai Ilham, apa kabar?',
        timestamp: new Date('2026-01-07T10:00:00Z'),
        read: true
      },
      {
        senderName: ilham.name,
        senderAvatar: ilham.avatar,
        senderId: ilhamId,
        receiverId: andiId,
        conversationId: conversation._id,
        content: 'Hai Andi! Baik nih, kamu gimana?',
        timestamp: new Date('2026-01-07T10:05:00Z'),
        read: true
      },
      {
        senderName: andi.name,
        senderAvatar: andi.avatar,
        senderId: andiId,
        receiverId: ilhamId,
        conversationId: conversation._id,
        content: 'Alhamdulillah baik juga. Lagi sibuk apa sekarang?',
        timestamp: new Date('2026-01-07T10:10:00Z'),
        read: true
      },
      {
        senderName: ilham.name,
        senderAvatar: ilham.avatar,
        senderId: ilhamId,
        receiverId: andiId,
        conversationId: conversation._id,
        content: 'Lagi belajar Vue.js sama bikin chat app 😊',
        timestamp: new Date('2026-01-07T10:15:00Z'),
        read: true
      },
      {
        senderName: andi.name,
        senderAvatar: andi.avatar,
        senderId: andiId,
        receiverId: ilhamId,
        conversationId: conversation._id,
        content: 'Wah keren! Pake Socket.io ya?',
        timestamp: new Date('2026-01-07T10:20:00Z'),
        read: false  // Unread message 1
      },
      {
        senderName: andi.name,
        senderAvatar: andi.avatar,
        senderId: andiId,
        receiverId: ilhamId,
        conversationId: conversation._id,
        content: 'Nanti kasih tau ya hasilnya 👍',
        timestamp: new Date('2026-01-07T10:21:00Z'),
        read: false  // Unread message 2
      }
    ];

    const createdMessages = await Message.insertMany(messages);
    console.log(`Created ${createdMessages.length} messages`);

    // Update conversation with last message
    const lastMessage = createdMessages[createdMessages.length - 1];
    conversation.lastMessage = lastMessage._id;
    conversation.lastMessageAt = lastMessage.timestamp;
    await conversation.save();

    console.log('\n✅ Seeding completed successfully!');
    console.log('\nConversation Details:');
    console.log('======================');
    console.log(`Conversation ID: ${conversation._id}`);
    console.log(`Between: ${andi.name} ↔️ ${ilham.name}`);
    console.log(`Total Messages: ${messages.length}`);
    console.log(`Unread for Ilham: 2 messages`);
    console.log('\nTest API:');
    console.log('1. Login as Ilham (ilham@example.com / password123)');
    console.log('2. GET /api/conversations');
    console.log(`3. GET /api/messages?conversationId=${conversation._id}`);

    process.exit(0);
  } catch (error) {
    console.error('Error seeding conversation:', error);
    process.exit(1);
  }
};

seedConversation();
