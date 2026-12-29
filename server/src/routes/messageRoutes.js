import express from 'express';
import {
  getMessages,
  sendMessage,
  editMessage,
  deleteMessage,
  markMessageRead,
} from '../controllers/messageController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.use(protect);

router.get('/:conversationId', getMessages);
router.post('/:conversationId', sendMessage);
router.put('/:messageId', editMessage);
router.delete('/:messageId', deleteMessage);
router.put('/:messageId/read', markMessageRead);

export default router;