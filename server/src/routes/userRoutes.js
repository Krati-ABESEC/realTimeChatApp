import express from 'express';
import {
  getUsers,
  searchUsers,
  getUserById,
  updateProfile,
  updatePassword,
  updateProfilePicture,
} from '../controllers/userController.js';
import { protect } from '../middleware/authMiddleware.js';
import { uploadAvatar } from '../middleware/uploadMiddleware.js';

const router = express.Router();

// All user routes require authentication
router.use(protect);

router.get('/', getUsers);
router.get('/search', searchUsers);
router.put('/profile', updateProfile);
router.put('/password', updatePassword);
router.put('/profile-picture', uploadAvatar.single('avatar'), updateProfilePicture);
router.get('/:id', getUserById);

export default router;