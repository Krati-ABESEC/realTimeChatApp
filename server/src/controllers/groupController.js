import Conversation from '../models/Conversation.js';
import User from '../models/User.js';

const USER_FIELDS = 'fullName username profilePicture bio isOnline lastSeen';

// POST /api/groups - Create a new group conversation
export const createGroup = async (req, res, next) => {
  try {
    const { groupName, groupDescription, memberIds } = req.body;

    if (!groupName || !groupName.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Group name is required.',
      });
    }

    if (!Array.isArray(memberIds) || memberIds.length < 1) {
      return res.status(400).json({
        success: false,
        message: 'Select at least 1 other user to create a group.',
      });
    }

    const uniqueIds = [...new Set([req.user._id.toString(), ...memberIds])];
    const validUsers = await User.find({ _id: { $in: uniqueIds } }).select('_id');

    if (validUsers.length < 2) {
      return res.status(400).json({
        success: false,
        message: 'A group must have at least 2 valid members.',
      });
    }

    const group = await Conversation.create({
      participants: validUsers.map((u) => u._id),
      isGroup: true,
      groupName: groupName.trim(),
      groupDescription: (groupDescription || '').trim(),
      groupAdmin: req.user._id,
    });

    const populated = await Conversation.findById(group._id)
      .populate('participants', USER_FIELDS)
      .populate('groupAdmin', 'fullName username');

    const io = req.app.get('io');
    if (io) {
      io.emit('conversation_updated', populated);
    }

    return res.status(201).json({
      success: true,
      conversation: populated,
    });
  } catch (error) {
    next(error);
  }
};

// PUT /api/groups/:id - Update group name/description (admin only)
export const updateGroup = async (req, res, next) => {
  try {
    const { groupName, groupDescription } = req.body;
    const group = await Conversation.findOne({ _id: req.params.id, isGroup: true });

    if (!group) {
      return res.status(404).json({ success: false, message: 'Group not found.' });
    }

    if (group.groupAdmin?.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Only the group admin can edit group details.',
      });
    }

    if (groupName?.trim()) group.groupName = groupName.trim();
    if (groupDescription !== undefined) group.groupDescription = groupDescription.trim();
    await group.save();

    const populated = await Conversation.findById(group._id)
      .populate('participants', USER_FIELDS)
      .populate('groupAdmin', 'fullName username');

    const io = req.app.get('io');
    if (io) io.to(group._id.toString()).emit('conversation_updated', populated);

    return res.status(200).json({ success: true, conversation: populated });
  } catch (error) {
    next(error);
  }
};

// PUT /api/groups/:id/members - Add members (admin only)
export const addGroupMembers = async (req, res, next) => {
  try {
    const { memberIds } = req.body;
    if (!Array.isArray(memberIds) || memberIds.length === 0) {
      return res.status(400).json({ success: false, message: 'memberIds array is required.' });
    }

    const group = await Conversation.findOne({ _id: req.params.id, isGroup: true });
    if (!group) {
      return res.status(404).json({ success: false, message: 'Group not found.' });
    }

    if (group.groupAdmin?.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Only the group admin can add members.',
      });
    }

    const existing = new Set(group.participants.map((id) => id.toString()));
    memberIds.forEach((id) => existing.add(id.toString()));
    group.participants = [...existing];
    await group.save();

    const populated = await Conversation.findById(group._id)
      .populate('participants', USER_FIELDS)
      .populate('groupAdmin', 'fullName username');

    const io = req.app.get('io');
    if (io) io.to(group._id.toString()).emit('conversation_updated', populated);

    return res.status(200).json({ success: true, conversation: populated });
  } catch (error) {
    next(error);
  }
};

// DELETE /api/groups/:id/members/:userId - Remove a member (admin only)
export const removeGroupMember = async (req, res, next) => {
  try {
    const { id, userId } = req.params;
    const group = await Conversation.findOne({ _id: id, isGroup: true });

    if (!group) {
      return res.status(404).json({ success: false, message: 'Group not found.' });
    }

    if (group.groupAdmin?.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Only the group admin can remove members.',
      });
    }

    group.participants = group.participants.filter((p) => p.toString() !== userId);
    await group.save();

    const populated = await Conversation.findById(group._id)
      .populate('participants', USER_FIELDS)
      .populate('groupAdmin', 'fullName username');

    const io = req.app.get('io');
    if (io) io.to(group._id.toString()).emit('conversation_updated', populated);

    return res.status(200).json({ success: true, conversation: populated });
  } catch (error) {
    next(error);
  }
};

// POST /api/groups/:id/leave - Leave a group
export const leaveGroup = async (req, res, next) => {
  try {
    const group = await Conversation.findOne({
      _id: req.params.id,
      isGroup: true,
      participants: req.user._id,
    });

    if (!group) {
      return res.status(404).json({ success: false, message: 'Group not found.' });
    }

    group.participants = group.participants.filter(
      (p) => p.toString() !== req.user._id.toString()
    );

    if (group.participants.length === 0) {
      await group.deleteOne();
      return res.status(200).json({ success: true, message: 'Group deleted as last member left.' });
    }

    if (group.groupAdmin?.toString() === req.user._id.toString()) {
      group.groupAdmin = group.participants[0];
    }

    await group.save();

    return res.status(200).json({
      success: true,
      message: 'You left the group.',
    });
  } catch (error) {
    next(error);
  }
};