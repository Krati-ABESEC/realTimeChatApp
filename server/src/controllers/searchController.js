import User from '../models/User.js';
import Message from '../models/Message.js';
import Conversation from '../models/Conversation.js';

// GET /api/search/users?q=keyword
export const searchUsersGlobal = async (req, res, next) => {
  try {
    const q = (req.query.q || '').trim();
    if (!q) {
      return res.status(200).json({ success: true, users: [] });
    }

    const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'i');

    const users = await User.find({
      _id: { $ne: req.user._id },
      $or: [{ fullName: regex }, { username: regex }],
    })
      .select('fullName username profilePicture bio isOnline lastSeen')
      .limit(20);

    return res.status(200).json({
      success: true,
      count: users.length,
      users,
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/search/messages?q=keyword&conversationId=optional
export const searchMessages = async (req, res, next) => {
  try {
    const q = (req.query.q || '').trim();
    const { conversationId } = req.query;

    if (!q) {
      return res.status(200).json({ success: true, messages: [] });
    }

    const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'i');

    // Only allow searching within conversations the user belongs to
    let allowedConversationIds = [];
    if (conversationId) {
      const exists = await Conversation.exists({
        _id: conversationId,
        participants: req.user._id,
      });
      if (!exists) {
        return res.status(403).json({
          success: false,
          message: 'Access denied to this conversation.',
        });
      }
      allowedConversationIds = [conversationId];
    } else {
      const convs = await Conversation.find({ participants: req.user._id }).select('_id');
      allowedConversationIds = convs.map((c) => c._id);
    }

    const messages = await Message.find({
      conversationId: { $in: allowedConversationIds },
      isDeleted: false,
      text: regex,
    })
      .populate('senderId', 'fullName username profilePicture')
      .sort({ createdAt: -1 })
      .limit(30);

    return res.status(200).json({
      success: true,
      count: messages.length,
      messages,
    });
  } catch (error) {
    next(error);
  }
};