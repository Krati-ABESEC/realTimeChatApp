import express from 'express';
import {
  createGroup,
  updateGroup,
  addGroupMembers,
  removeGroupMember,
  leaveGroup,
} from '../controllers/groupController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.use(protect);

router.post('/', createGroup);
router.put('/:id', updateGroup);
router.put('/:id/members', addGroupMembers);
router.delete('/:id/members/:userId', removeGroupMember);
router.post('/:id/leave', leaveGroup);

export default router;