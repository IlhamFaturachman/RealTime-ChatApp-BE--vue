# Chat Application API Documentation

## Overview
REST API untuk Chat Application dengan JWT authentication, real-time messaging support, dan conversation management.

## Base URL
```
http://localhost:3000/api
```

## Authentication
Semua endpoint (kecuali auth) memerlukan JWT token di header:
```
Authorization: Bearer <your_jwt_token>
```

---

## Endpoints

### 1. Authentication

#### Register
```http
POST /api/auth/register
```

**Body:**
```json
{
  "name": "Ilham Fatur",
  "email": "ilham@example.com",
  "phone": "081234567890",
  "password": "password123"
}
```

**Response (201):**
```json
{
  "success": true,
  "data": {
    "_id": "...",
    "name": "Ilham Fatur",
    "username": "ilham",
    "email": "ilham@example.com",
    "phone": "081234567890",
    "avatar": "https://...",
    "status": "offline",
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
  }
}
```

#### Login
```http
POST /api/auth/login
```

**Body:**
```json
{
  "email": "ilham@example.com",
  "password": "password123"
}
```

**Response (200):**
```json
{
  "success": true,
  "data": {
    "_id": "...",
    "name": "Ilham Fatur",
    "username": "ilham",
    "email": "ilham@example.com",
    "phone": "081234567890",
    "avatar": "https://...",
    "status": "online",
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
  }
}
```

---

### 2. Conversations

#### Get All Conversations
```http
GET /api/conversations
```

**Headers:**
```
Authorization: Bearer <token>
```

**Response (200):**
```json
{
  "success": true,
  "data": [
    {
      "_id": "conversation_id",
      "participants": [
        {
          "_id": "user_id",
          "name": "Sarah Putri",
          "username": "sarah",
          "avatar": "https://...",
          "status": "online"
        }
      ],
      "lastMessage": {
        "_id": "message_id",
        "senderName": "Sarah Putri",
        "senderAvatar": "https://...",
        "senderId": "user_id",
        "receiverId": "your_user_id",
        "conversationId": "conversation_id",
        "content": "Hello!",
        "read": false,
        "timestamp": "2026-01-07T10:30:00.000Z",
        "createdAt": "2026-01-07T10:30:00.000Z",
        "updatedAt": "2026-01-07T10:30:00.000Z"
      },
      "lastMessageAt": "2026-01-07T10:30:00.000Z",
      "unreadCount": 3,
      "createdAt": "2026-01-06T09:00:00.000Z",
      "updatedAt": "2026-01-07T10:30:00.000Z"
    }
  ]
}
```

#### Create or Get Conversation
```http
POST /api/conversations
```

**Headers:**
```
Authorization: Bearer <token>
```

**Body:**
```json
{
  "participantId": "other_user_id"
}
```

**Response (201):**
```json
{
  "success": true,
  "data": {
    "_id": "conversation_id",
    "participants": [
      {
        "_id": "user1_id",
        "name": "Ilham Fatur",
        "username": "ilham",
        "avatar": "https://...",
        "status": "online"
      },
      {
        "_id": "user2_id",
        "name": "Sarah Putri",
        "username": "sarah",
        "avatar": "https://...",
        "status": "online"
      }
    ],
    "lastMessage": null,
    "lastMessageAt": "2026-01-07T10:00:00.000Z",
    "createdAt": "2026-01-07T10:00:00.000Z",
    "updatedAt": "2026-01-07T10:00:00.000Z"
  }
}
```

**Error Responses:**
- `400`: Participant ID is required
- `400`: Cannot create conversation with yourself
- `404`: Participant not found

#### Get Conversation by ID
```http
GET /api/conversations/:id
```

**Headers:**
```
Authorization: Bearer <token>
```

**Response (200):**
```json
{
  "success": true,
  "data": {
    "_id": "conversation_id",
    "participants": [...],
    "lastMessage": {...},
    "lastMessageAt": "2026-01-07T10:30:00.000Z",
    "createdAt": "2026-01-07T10:00:00.000Z",
    "updatedAt": "2026-01-07T10:30:00.000Z"
  }
}
```

**Error Responses:**
- `404`: Conversation not found
- `403`: You are not a participant in this conversation

---

### 3. Messages

#### Get Messages with Pagination
```http
GET /api/messages?conversationId=xxx&page=1&limit=50
```

**Headers:**
```
Authorization: Bearer <token>
```

**Query Parameters:**
- `conversationId` (required): ID of the conversation
- `page` (optional, default: 1): Page number
- `limit` (optional, default: 50): Messages per page

**Response (200):**
```json
{
  "success": true,
  "data": [
    {
      "_id": "message_id",
      "senderName": "Ilham Fatur",
      "senderAvatar": "https://...",
      "senderId": "user_id",
      "receiverId": "other_user_id",
      "conversationId": "conversation_id",
      "content": "Hello, how are you?",
      "read": true,
      "timestamp": "2026-01-07T10:30:00.000Z",
      "createdAt": "2026-01-07T10:30:00.000Z",
      "updatedAt": "2026-01-07T10:30:00.000Z"
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 50,
    "total": 123,
    "hasMore": true
  }
}
```

**Business Logic:**
- Messages sorted by timestamp (oldest first)
- Auto marks messages as read when fetched
- Decrements unread count in conversation

**Error Responses:**
- `400`: Conversation ID is required
- `404`: Conversation not found
- `403`: You are not a participant in this conversation

#### Send Message
```http
POST /api/messages
```

**Headers:**
```
Authorization: Bearer <token>
```

**Body:**
```json
{
  "conversationId": "conversation_id",
  "content": "Hello, how are you?"
}
```

**Response (201):**
```json
{
  "success": true,
  "data": {
    "_id": "message_id",
    "senderName": "Ilham Fatur",
    "senderAvatar": "https://...",
    "senderId": "your_user_id",
    "receiverId": "other_user_id",
    "conversationId": "conversation_id",
    "content": "Hello, how are you?",
    "read": false,
    "timestamp": "2026-01-07T10:30:00.000Z",
    "createdAt": "2026-01-07T10:30:00.000Z",
    "updatedAt": "2026-01-07T10:30:00.000Z"
  }
}
```

**Business Logic:**
- `senderName` and `senderAvatar` auto-populated from authenticated user
- `senderId` extracted from JWT token (security)
- Auto updates `lastMessage` and `lastMessageAt` in conversation
- Increments `unreadCount` for receiver

**Error Responses:**
- `400`: Conversation ID and content are required
- `400`: Message content cannot be empty
- `404`: Conversation not found
- `403`: You are not a participant in this conversation

#### Mark Messages as Read
```http
PATCH /api/messages/read/:conversationId
```

**Headers:**
```
Authorization: Bearer <token>
```

**Response (200):**
```json
{
  "success": true,
  "message": "Messages marked as read"
}
```

**Business Logic:**
- Marks all unread messages in conversation as read
- Resets unread count to 0 for current user

**Error Responses:**
- `404`: Conversation not found
- `403`: You are not a participant in this conversation

---

### 4. Users

#### Get All Users
```http
GET /api/users
```

**Headers:**
```
Authorization: Bearer <token>
```

**Response (200):**
```json
{
  "success": true,
  "data": [
    {
      "_id": "user_id",
      "name": "Sarah Putri",
      "username": "sarah",
      "email": "sarah@example.com",
      "phone": "081234567891",
      "avatar": "https://...",
      "status": "online",
      "lastSeen": "2026-01-07T10:30:00.000Z",
      "createdAt": "2026-01-06T09:00:00.000Z",
      "updatedAt": "2026-01-07T10:30:00.000Z"
    }
  ]
}
```

#### Search Users
```http
GET /api/users/search/:query
```

**Headers:**
```
Authorization: Bearer <token>
```

**Example:**
```
GET /api/users/search/sarah
```

**Response (200):**
```json
{
  "success": true,
  "data": [
    {
      "_id": "user_id",
      "name": "Sarah Putri",
      "username": "sarah",
      "email": "sarah@example.com",
      "phone": "081234567891",
      "avatar": "https://...",
      "status": "online"
    }
  ]
}
```

---

## Error Handling

All errors follow consistent format:

```json
{
  "success": false,
  "message": "Error description"
}
```

### Common HTTP Status Codes
- `200`: Success
- `201`: Created
- `400`: Bad Request (validation error)
- `401`: Unauthorized (missing/invalid token)
- `403`: Forbidden (not allowed)
- `404`: Not Found
- `500`: Internal Server Error

---

## Data Models

### User
```typescript
{
  _id: string
  name: string
  username: string
  email: string
  phone: string
  password: string (hashed, not returned in API)
  avatar: string
  status: 'online' | 'offline' | 'away'
  lastSeen: Date
  createdAt: Date
  updatedAt: Date
}
```

### Message
```typescript
{
  _id: string
  senderName: string
  senderAvatar?: string
  senderId: string (ref: User)
  receiverId: string (ref: User)
  conversationId: string (ref: Conversation)
  content: string
  read: boolean
  timestamp: Date
  createdAt: Date
  updatedAt: Date
}
```

### Conversation
```typescript
{
  _id: string
  participants: string[] (array of User IDs)
  lastMessage?: Message
  lastMessageAt: Date
  unreadCount: Map<string, number> // { userId: count }
  createdAt: Date
  updatedAt: Date
}
```

---

## Setup Instructions

### 1. Environment Variables
Create `.env` file:
```env
PORT=3000
MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/maxchat
JWT_SECRET=your_super_secret_key
JWT_EXPIRE=7d
NODE_ENV=development
CLIENT_URL=http://localhost:5173
```

### 2. Install Dependencies
```bash
npm install
```

### 3. Run Development Server
```bash
npm run dev
```

### 4. Seed Test Users (Optional)
```bash
node seedUsers.js
```

---

## Testing with Postman/Thunder Client

### 1. Register/Login
```
POST http://localhost:3000/api/auth/register
POST http://localhost:3000/api/auth/login
```

### 2. Copy Token
From login response, copy the `token` value.

### 3. Set Authorization Header
For all subsequent requests:
```
Authorization: Bearer <paste_token_here>
```

### 4. Test Workflow
1. Create conversation: `POST /api/conversations` with `participantId`
2. Send message: `POST /api/messages` with `conversationId` and `content`
3. Get messages: `GET /api/messages?conversationId=xxx`
4. Get conversations: `GET /api/conversations`
5. Mark as read: `PATCH /api/messages/read/:conversationId`

---

## Socket.io Integration (Phase 2)

Socket.io sudah setup di server untuk real-time features nanti:
- Real-time message delivery
- Typing indicators
- Online/offline status
- Read receipts

Documentation untuk Socket.io akan ditambahkan saat fase 2.
