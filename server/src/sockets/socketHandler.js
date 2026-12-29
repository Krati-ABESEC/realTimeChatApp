import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import Conversation from '../models/Conversation.js';

const parseCookie = (cookieHeader = '') => {
  const cookies = {};
  cookieHeader.split(';').forEach((pair) => {
    const idx = pair.indexOf('=');
    if (idx > -1) {
      const key = pair.slice(0, idx).trim();
      const val = pair.slice(idx + 1).trim();
      cookies[key] = decodeURIComponent(val);
    }
  });
  return cookies;
};

const userSockets = new Map(); // userId -> Set of socketIds

export const setupSocket = (io) => {
  // Authenticate every socket handshake via JWT cookie
  io.use(async (socket, next) => {
    try {
      const cookies = parseCookie(socket.handshake.headers.cookie);
      const token = cookies.token;

      if (!token) {
        return next(new Error('Authentication error: No token'));
      }

      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(decoded.id).select('_id fullName username');

      if (!user) {
        return next(new Error('Authentication error: User not found'));
      }

      socket.user = user;
      next();
    } catch {
      next(new Error('Authentication error: Invalid token'));
    }
  });

  io.on('connection', async (socket) => {
    const userId = socket.user._id.toString();

    if (!userSockets.has(userId)) {
      userSockets.set(userId, new Set());
    }
    userSockets.get(userId).add(socket.id);

    // Mark user online and notify others
    await User.findByIdAndUpdate(userId, { isOnline: true, lastSeen: new Date() });
    socket.broadcast.emit('user_online', { userId });

    // Join a conversation room (only if member)
    socket.on('join_conversation', async (conversationId) => {
      try {
        const isMember = await Conversation.exists({
          _id: conversationId,
          participants: userId,
        });
        if (isMember) {
          socket.join(conversationId);
        }
      } catch {
        // Ignore invalid ObjectId
      }
    });

    socket.on('leave_conversation', (conversationId) => {
      socket.leave(conversationId);
    });

    // Typing indicators
    socket.on('typing_start', (conversationId) => {
      socket.to(conversationId).emit('user_typing', {
        conversationId,
        userId,
        fullName: socket.user.fullName,
      });
    });

    socket.on('typing_stop', (conversationId) => {
      socket.to(conversationId).emit('user_stopped_typing', {
        conversationId,
        userId,
      });
    });

    // Handle disconnect (supports multiple tabs per user)
    socket.on('disconnect', async () => {
      const sockets = userSockets.get(userId);
      if (sockets) {
        sockets.delete(socket.id);
        if (sockets.size === 0) {
          userSockets.delete(userId);
          const lastSeen = new Date();
          await User.findByIdAndUpdate(userId, { isOnline: false, lastSeen });
          socket.broadcast.emit('user_offline', { userId, lastSeen });
        }
      }
    });
  });
};