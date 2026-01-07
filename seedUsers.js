const mongoose = require('mongoose');
const dotenv = require('dotenv');
const User = require('./models/User');

dotenv.config();

const users = [
  {
    name: 'Ilham Fatur',
    username: 'ilham',
    email: 'ilham@example.com',
    phone: '081234567890',
    password: 'password123',
    avatar: 'https://ui-avatars.com/api/?name=Ilham+Fatur&background=4F46E5&color=fff'
  },
  {
    name: 'Sarah Putri',
    username: 'sarah',
    email: 'sarah@example.com',
    phone: '081234567891',
    password: 'password123',
    avatar: 'https://ui-avatars.com/api/?name=Sarah+Putri&background=EC4899&color=fff'
  },
  {
    name: 'Budi Santoso',
    username: 'budi',
    email: 'budi@example.com',
    phone: '081234567892',
    password: 'password123',
    avatar: 'https://ui-avatars.com/api/?name=Budi+Santoso&background=10B981&color=fff'
  },
  {
    name: 'Rina Wijaya',
    username: 'rina',
    email: 'rina@example.com',
    phone: '081234567893',
    password: 'password123',
    avatar: 'https://ui-avatars.com/api/?name=Rina+Wijaya&background=F59E0B&color=fff'
  },
  {
    name: 'Andi Pratama',
    username: 'andi',
    email: 'andi@example.com',
    phone: '081234567894',
    password: 'password123',
    avatar: 'https://ui-avatars.com/api/?name=Andi+Pratama&background=EF4444&color=fff'
  }
];

const seedUsers = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('MongoDB Connected');

    // Clear existing users
    await User.deleteMany({});
    console.log('Cleared existing users');

    // Create new users
    for (const userData of users) {
      await User.create(userData);
      console.log(`Created user: ${userData.username}`);
    }

    console.log('\n✅ Seeding completed successfully!');
    console.log('\nTest Users:');
    console.log('==================');
    users.forEach(user => {
      console.log(`Username: ${user.username}`);
      console.log(`Email: ${user.email}`);
      console.log(`Password: ${user.password}`);
      console.log('------------------');
    });

    process.exit(0);
  } catch (error) {
    console.error('Error seeding users:', error);
    process.exit(1);
  }
};

seedUsers();
