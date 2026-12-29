import Conversation from '../models/Conversation.js';
import User from '../models/User.js';
import '../models/Message.js'; // <-- add this line

const USER_FIELDS = 'fullName username profilePicture bio isOnline lastSeen';

// POST /api/conversations - Get or create a 1-on-1 conversation
export const createOrGetConversation = async (req, res, next) => {
  try {
    const { recipientId } = req.body;

    if (!recipientId) {
      return res.status(400).json({
        success: false,
        message: 'recipientId is required.',
      });
    }

    if (recipientId === req.user._id.toString()) {
      return res.status(400).json({
        success: false,
        message: 'You cannot start a conversation with yourself.',
      });
    }

    const recipient = await User.findById(recipientId).select(USER_FIELDS);
    if (!recipient) {
      return res.status(404).json({
        success: false,
        message: 'Recipient user not found.',
      });
    }

    // Check if 1-on-1 conversation already exists
    let conversation = await Conversation.findOne({
      isGroup: false,
      participants: { $all: [req.user._id, recipientId], $size: 2 },
    })
      .populate('participants', USER_FIELDS)
      .populate({
        path: 'lastMessage',
        populate: { path: 'senderId', select: 'fullName username' },
      });

    if (!conversation) {
      conversation = await Conversation.create({
        participants: [req.user._id, recipientId],
        isGroup: false,
      });

      conversation = await Conversation.findById(conversation._id)
        .populate('participants', USER_FIELDS)
        .populate({
          path: 'lastMessage',
          populate: { path: 'senderId', select: 'fullName username' },
        });
    }

    return res.status(200).json({
      success: true,
      conversation,
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/conversations - List all conversations for the logged-in user
export const getConversations = async (req, res, next) => {
  try {
    const conversations = await Conversation.find({
      participants: req.user._id,
    })
      .populate('participants', USER_FIELDS)
      .populate({
        path: 'lastMessage',
        populate: { path: 'senderId', select: 'fullName username' },
      })
      .sort({ updatedAt: -1 });

    return res.status(200).json({
      success: true,
      count: conversations.length,
      conversations,
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/conversations/:id - Get a single conversation (members only)
export const getConversationById = async (req, res, next) => {
  try {
    const conversation = await Conversation.findOne({
      _id: req.params.id,
      participants: req.user._id,
    })
      .populate('participants', USER_FIELDS)
      .populate({
        path: 'lastMessage',
        populate: { path: 'senderId', select: 'fullName username' },
      });

    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: 'Conversation not found.',
      });
    }

    return res.status(200).json({
      success: true,
      conversation,
    });
  } catch (error) {
    next(error);
  }
};

// DELETE /api/conversations/:id - Delete a conversation (members/admin)
export const deleteConversation = async (req, res, next) => {
  try {
    const conversation = await Conversation.findOne({
      _id: req.params.id,
      participants: req.user._id,
    });

    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: 'Conversation not found.',
      });
    }

    if (
      conversation.isGroup &&
      conversation.groupAdmin?.toString() !== req.user._id.toString()
    ) {
      return res.status(403).json({
        success: false,
        message: 'Only the group admin can delete this group.',
      });
    }

    await conversation.deleteOne();

    return res.status(200).json({
      success: true,
      message: 'Conversation deleted.',
    });
  } catch (error) {
    next(error);
  }
};