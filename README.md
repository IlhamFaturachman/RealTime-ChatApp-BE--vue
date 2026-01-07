# MaxChat Backend

Backend API untuk aplikasi chat real-time MaxChat dengan authentication dan Socket.io.

## Features

- 🔐 Authentication (Register, Login, Logout)
- 💬 Real-time messaging dengan Socket.io
- 👥 User management
- 📱 Online/Offline status
- ✅ Message read receipts
- ⌨️ Typing indicators
- 🔍 User search

## Tech Stack

- Node.js
- Express.js
- MongoDB + Mongoose
- Socket.io
- JWT Authentication
- bcryptjs

## Installation

1. Install dependencies:
```bash
npm install
```

2. Copy `.env.example` ke `.env` dan sesuaikan konfigurasi:
```bash
cp .env.example .env
```

3. Edit file `.env`:
```env
PORT=3000
MONGODB_URI=mongodb://localhost:27017/maxchat
JWT_SECRET=your_jwt_secret_key_change_this_in_production
JWT_EXPIRE=7d
NODE_ENV=development
CLIENT_URL=http://localhost:5173
```

4. Pastikan MongoDB sudah running

5. Start server:
```bash
# Development mode
npm run dev

# Production mode
npm start
```

## API Endpoints

### Authentication
- `POST /api/auth/register` - Register user baru
- `POST /api/auth/login` - Login user
- `GET /api/auth/me` - Get current user (protected)
- `POST /api/auth/logout` - Logout user (protected)

### Users
- `GET /api/users` - Get semua user kecuali current user (protected)
- `GET /api/users/:id` - Get user by ID (protected)
- `GET /api/users/search/:query` - Search users (protected)

### Messages
- `GET /api/messages/:userId` - Get conversation dengan user tertentu (protected)
- `POST /api/messages` - Send message (protected)
- `GET /api/messages/conversations/all` - Get semua conversations (protected)
- `PUT /api/messages/:messageId/read` - Mark message as read (protected)

## Socket.io Events

### Client to Server
- `private-message` - Send private message
  ```javascript
  socket.emit('private-message', {
    receiverId: 'user_id',
    content: 'message content',
    type: 'text' // or 'image', 'file'
  });
  ```

- `typing` - Send typing indicator
  ```javascript
  socket.emit('typing', { receiverId: 'user_id' });
  ```

- `stop-typing` - Stop typing indicator
  ```javascript
  socket.emit('stop-typing', { receiverId: 'user_id' });
  ```

- `message-read` - Mark message as read
  ```javascript
  socket.emit('message-read', {
    messageId: 'message_id',
    senderId: 'sender_id'
  });
  ```

### Server to Client
- `online-users` - List of online users
- `user-status` - User online/offline status change
- `receive-message` - Receive new message
- `message-sent` - Confirmation message sent
- `user-typing` - User is typing
- `user-stop-typing` - User stopped typing
- `message-read-confirmation` - Message was read

## Socket.io Connection (Client)

```javascript
import { io } from 'socket.io-client';

const socket = io('http://localhost:3000', {
  auth: {
    token: 'your_jwt_token'
  }
});

socket.on('connect', () => {
  console.log('Connected to server');
});

socket.on('receive-message', (message) => {
  console.log('New message:', message);
});
```

## Project Structure

```
backend/
├── config/
│   └── db.js                 # Database configuration
├── middleware/
│   └── auth.js               # JWT authentication middleware
├── models/
│   ├── User.js               # User model
│   └── Message.js            # Message model
├── routes/
│   ├── auth.js               # Authentication routes
│   ├── users.js              # User routes
│   └── messages.js           # Message routes
├── socket/
│   └── socketHandler.js      # Socket.io event handlers
├── utils/
│   └── generateToken.js      # JWT token generator
├── .env.example              # Environment variables example
├── .gitignore
├── package.json
├── server.js                 # Main application file
└── README.md
```

## Development

Install nodemon untuk auto-reload saat development:
```bash
npm install -D nodemon
```

Run development server:
```bash
npm run dev
```

## License

ISC
