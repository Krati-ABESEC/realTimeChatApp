import Message from '../models/Message.js';
import Conversation from '../models/Conversation.js';

const SENDER_FIELDS = 'fullName username profilePicture';

// GET /api/messages/:conversationId - Fetch messages for a conversation
export const getMessages = async (req, res, next) => {
  try {
    const { conversationId } = req.params;

    const conversation = await Conversation.findOne({
      _id: conversationId,
      participants: req.user._id,
    });

    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: 'Conversation not found or access denied.',
      });
    }

    const messages = await Message.find({ conversationId })
      .populate('senderId', SENDER_FIELDS)
      .sort({ createdAt: 1 });

    return res.status(200).json({
      success: true,
      count: messages.length,
      messages,
    });
  } catch (error) {
    next(error);
  }
};

// POST /api/messages/:conversationId - Send & save a message
export const sendMessage = async (req, res, next) => {
  try {
    const { conversationId } = req.params;
    const { text } = req.body;

    if (!text || !text.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Message text cannot be empty.',
      });
    }

    const conversation = await Conversation.findOne({
      _id: conversationId,
      participants: req.user._id,
    });

    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: 'Conversation not found or access denied.',
      });
    }

    let message = await Message.create({
      conversationId,
      senderId: req.user._id,
      messageType: 'text',
      text: text.trim(),
    });

    message = await Message.findById(message._id).populate('senderId', SENDER_FIELDS);

    conversation.lastMessage = message._id;
    await conversation.save();

    // Emit in real time via Socket.IO to everyone in the conversation room
    const io = req.app.get('io');
    if (io) {
      io.to(conversationId).emit('receive_message', message);
    }

    return res.status(201).json({
      success: true,
      message,
    });
  } catch (error) {
    next(error);
  }
};