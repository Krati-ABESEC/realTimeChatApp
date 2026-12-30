import Message from '../models/Message.js';
import Conversation from '../models/Conversation.js';

const SENDER_FIELDS = 'fullName username profilePicture';

const populateMessage = (query) =>
  query
    .populate('senderId', SENDER_FIELDS)
    .populate({
      path: 'replyTo',
      select: 'text senderId isDeleted messageType',
      populate: { path: 'senderId', select: 'fullName username' },
    });

// GET /api/messages/:conversationId?limit=30&before=<ISO_DATE>
export const getMessages = async (req, res, next) => {
  try {
    const { conversationId } = req.params;
    const limit = Math.min(parseInt(req.query.limit, 10) || 30, 100);
    const before = req.query.before;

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

    const filter = { conversationId };
    if (before) {
      filter.createdAt = { $lt: new Date(before) };
    }

    const messagesDesc = await populateMessage(
      Message.find(filter).sort({ createdAt: -1 }).limit(limit)
    );

    const messages = messagesDesc.reverse();
    const hasMore = messagesDesc.length === limit;

    return res.status(200).json({
      success: true,
      count: messages.length,
      hasMore,
      messages,
    });
  } catch (error) {
    next(error);
  }
};

// POST /api/messages/:conversationId - Send & save a message (supports replyTo)
// POST /api/messages/:conversationId - Send text and/or file/image message
export const sendMessage = async (req, res, next) => {
  try {
    const { conversationId } = req.params;
    const { text = '', replyTo } = req.body;
    const file = req.file;

    if (!text.trim() && !file) {
      return res.status(400).json({
        success: false,
        message: 'Message text or an attachment is required.',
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

    let validReplyTo = null;
    if (replyTo) {
      const target = await Message.findOne({ _id: replyTo, conversationId });
      if (target) validReplyTo = target._id;
    }

    let messageType = 'text';
    let attachment = { url: '', filename: '', mimeType: '', size: 0 };

    if (file) {
      const baseUrl = `${req.protocol}://${req.get('host')}`;
      messageType = file.mimetype.startsWith('image/') ? 'image' : 'file';
      attachment = {
        url: `${baseUrl}/uploads/${file.filename}`,
        filename: file.originalname,
        mimeType: file.mimetype,
        size: file.size,
      };
    }

    let message = await Message.create({
      conversationId,
      senderId: req.user._id,
      messageType,
      text: text.trim(),
      attachment,
      replyTo: validReplyTo,
      deliveredTo: [req.user._id],
      readBy: [req.user._id],
    });

    message = await populateMessage(Message.findById(message._id));

    conversation.lastMessage = message._id;
    await conversation.save();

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

// PUT /api/messages/:messageId - Edit your own message
export const editMessage = async (req, res, next) => {
  try {
    const { messageId } = req.params;
    const { text } = req.body;

    if (!text || !text.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Message text cannot be empty.',
      });
    }

    const message = await Message.findById(messageId);
    if (!message) {
      return res.status(404).json({ success: false, message: 'Message not found.' });
    }

    if (message.senderId.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'You can only edit your own messages.',
      });
    }

    if (message.isDeleted) {
      return res.status(400).json({
        success: false,
        message: 'Cannot edit a deleted message.',
      });
    }

    message.text = text.trim();
    message.isEdited = true;
    await message.save();

    const updated = await populateMessage(Message.findById(message._id));

    const io = req.app.get('io');
    if (io) {
      io.to(message.conversationId.toString()).emit('message_updated', updated);
    }

    return res.status(200).json({
      success: true,
      message: updated,
    });
  } catch (error) {
    next(error);
  }
};

// DELETE /api/messages/:messageId - Soft delete your own message
export const deleteMessage = async (req, res, next) => {
  try {
    const { messageId } = req.params;

    const message = await Message.findById(messageId);
    if (!message) {
      return res.status(404).json({ success: false, message: 'Message not found.' });
    }

    if (message.senderId.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'You can only delete your own messages.',
      });
    }

    message.text = '';
    message.isDeleted = true;
    await message.save();

    const updated = await populateMessage(Message.findById(message._id));

    const io = req.app.get('io');
    if (io) {
      io.to(message.conversationId.toString()).emit('message_updated', updated);
    }

    return res.status(200).json({
      success: true,
      message: updated,
    });
  } catch (error) {
    next(error);
  }
};

// PUT /api/messages/:messageId/read - Mark a message as read
export const markMessageRead = async (req, res, next) => {
  try {
    const { messageId } = req.params;

    const message = await Message.findById(messageId);
    if (!message) {
      return res.status(404).json({ success: false, message: 'Message not found.' });
    }

    const conversation = await Conversation.findOne({
      _id: message.conversationId,
      participants: req.user._id,
    });

    if (!conversation) {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }

    const alreadyRead = message.readBy.some(
      (id) => id.toString() === req.user._id.toString()
    );

    if (!alreadyRead) {
      message.readBy.push(req.user._id);
      if (!message.deliveredTo.some((id) => id.toString() === req.user._id.toString())) {
        message.deliveredTo.push(req.user._id);
      }
      await message.save();

      const io = req.app.get('io');
      if (io) {
        io.to(message.conversationId.toString()).emit('message_read', {
          conversationId: message.conversationId.toString(),
          messageId: message._id.toString(),
          userId: req.user._id.toString(),
        });
      }
    }

    return res.status(200).json({
      success: true,
      messageId: message._id,
    });
  } catch (error) {
    next(error);
  }
};