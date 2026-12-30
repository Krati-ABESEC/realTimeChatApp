# PulseChat — Full-Stack Real-Time Chat Application

PulseChat is a real-time MERN chat application supporting 1-on-1 and group conversations, live presence tracking, typing indicators, message replies/edits/deletes, read receipts, file & image sharing, message search, and dark mode.

## Tech Stack
- **Frontend:** React (Vite), Tailwind CSS, React Router, Axios, Socket.IO Client, Lucide React, React Hot Toast
- **Backend:** Node.js, Express, MongoDB (Mongoose), Socket.IO, JWT (HTTP-only cookies), Bcrypt.js, Multer, Helmet, Express Rate Limit

## Features
- **Authentication:** Register, login (email or username), logout, persistent sessions via HTTP-only JWT cookies, rate-limited auth routes
- **User Profiles & Search:** Update full name, bio, password, and profile picture; debounced user search
- **Real-Time Messaging:** Instant 1-on-1 and group messaging with Socket.IO, typing indicators, online/offline status, and last-seen timestamps
- **Message Management:** Cursor-based pagination, reply to messages, edit/soft-delete own messages, and live read receipts (single/double ticks)
- **Group Chats:** Create groups, update details, add/remove members (admin-only), and leave groups
- **File & Image Sharing:** Upload images (`JPG`, `PNG`, `WEBP`) and documents (`PDF`, `TXT`, `DOC`, `DOCX`, `ZIP`) with preview and validation
- **Search & Settings:** In-chat message search, browser notifications, sound toggle, and persistent Dark/Light mode

## Environment Variables

### Server (`server/.env`)
```env
PORT=5000
NODE_ENV=development
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=your_long_random_secret
JWT_EXPIRES_IN=7d
CLIENT_URL=http://localhost:5173