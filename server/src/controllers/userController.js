import User from '../models/User.js';

// GET /api/users - Get all users except current user (for starting chats)
export const getUsers = async (req, res, next) => {
  try {
    const users = await User.find({ _id: { $ne: req.user._id } })
      .select('fullName username email profilePicture bio isOnline lastSeen createdAt')
      .sort({ fullName: 1 })
      .limit(50);

    return res.status(200).json({
      success: true,
      count: users.length,
      users,
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/users/search?q=keyword - Search users by name or username
export const searchUsers = async (req, res, next) => {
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

// GET /api/users/:id - Get a single user's public profile
export const getUserById = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id).select(
      'fullName username email profilePicture bio isOnline lastSeen createdAt'
    );

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found.',
      });
    }

    return res.status(200).json({
      success: true,
      user,
    });
  } catch (error) {
    next(error);
  }
};

// PUT /api/users/profile - Update fullName and bio
export const updateProfile = async (req, res, next) => {
  try {
    const { fullName, bio } = req.body;
    const updates = {};

    if (fullName !== undefined) {
      const trimmedName = fullName.trim();
      if (trimmedName.length < 2 || trimmedName.length > 60) {
        return res.status(400).json({
          success: false,
          message: 'Full name must be between 2 and 60 characters.',
        });
      }
      updates.fullName = trimmedName;
    }

    if (bio !== undefined) {
      const trimmedBio = bio.trim();
      if (trimmedBio.length > 160) {
        return res.status(400).json({
          success: false,
          message: 'Bio cannot exceed 160 characters.',
        });
      }
      updates.bio = trimmedBio;
    }

    const updatedUser = await User.findByIdAndUpdate(req.user._id, updates, {
      new: true,
      runValidators: true,
    });

    return res.status(200).json({
      success: true,
      message: 'Profile updated successfully.',
      user: updatedUser.toSafeObject(),
    });
  } catch (error) {
    next(error);
  }
};

// PUT /api/users/password - Change password
export const updatePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword, confirmNewPassword } = req.body;

    if (!currentPassword || !newPassword || !confirmNewPassword) {
      return res.status(400).json({
        success: false,
        message: 'All password fields are required.',
      });
    }

    if (newPassword !== confirmNewPassword) {
      return res.status(400).json({
        success: false,
        message: 'New passwords do not match.',
      });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'New password must be at least 6 characters.',
      });
    }

    const user = await User.findById(req.user._id).select('+password');
    const isMatch = await user.comparePassword(currentPassword);

    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Current password is incorrect.',
      });
    }

    user.password = newPassword;
    await user.save();

    return res.status(200).json({
      success: true,
      message: 'Password updated successfully.',
    });
  } catch (error) {
    next(error);
  }
};

// PUT /api/users/profile-picture - Upload/update profile picture
export const updateProfilePicture = async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'Please select an image file.',
      });
    }

    const baseUrl = `${req.protocol}://${req.get('host')}`;
    const imageUrl = `${baseUrl}/uploads/${req.file.filename}`;

    const updatedUser = await User.findByIdAndUpdate(
      req.user._id,
      { profilePicture: imageUrl },
      { new: true }
    );

    return res.status(200).json({
      success: true,
      message: 'Profile picture updated.',
      user: updatedUser.toSafeObject(),
    });
  } catch (error) {
    next(error);
  }
};