import express from 'express';
import { searchUsersGlobal, searchMessages } from '../controllers/searchController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.use(protect);

router.get('/users', searchUsersGlobal);
router.get('/messages', searchMessages);

export default router;