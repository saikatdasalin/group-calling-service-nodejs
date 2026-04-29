import { Request, Response } from 'express';
import Group from '../models/Group';
import User from '../models/User';

const groupController = {
  createGroup: async (req: Request, res: Response): Promise<void> => {
    try {
      const { name, company_id } = req.body;
      const created_by = req.user!._id;

      if (req.user!.role === 'user') {
        res.status(403).json({ message: 'Users cannot create groups.' });
        return;
      }

      if (
        req.user!.role === 'manager' &&
        req.user!.company_id?.toString() !== company_id
      ) {
        res.status(403).json({
          message: 'Managers can only create groups for their own company.',
        });
        return;
      }

      const existingGroup = await Group.findOne({ name, company_id });
      if (existingGroup) {
        res.status(400).json({
          message: 'Group with this name already exists in this company.',
        });
        return;
      }

      const newGroup = await Group.create({
        name,
        company_id,
        created_by,
      });

      res
        .status(201)
        .json({ message: 'Group created successfully', group: newGroup });
    } catch (error) {
      console.error('Error creating group:', error);
      res.status(500).json({ message: 'Internal server error' });
    }
  },

  getGroups: async (req: Request, res: Response): Promise<void> => {
    try {
      let groups;
      if (req.user!.role === 'admin') {
        groups = await Group.find().populate('company_id', 'name');
      } else if (req.user!.role === 'manager' && req.user!.company_id) {
        groups = await Group.find({ company_id: req.user!.company_id }).populate(
          'company_id',
          'name'
        );
      } else if (req.user!.role === 'user') {
        const userWithGroups = await User.findById(req.user!._id).populate({
          path: 'groups.group_id',
          populate: {
            path: 'company_id',
            select: 'name',
          },
        });
        if (!userWithGroups) {
          res.status(404).json({ message: 'User not found.' });
          return;
        }
        groups = userWithGroups.groups.map((g: any) => g.group_id);
      } else {
        res.status(403).json({
          message:
            'Access denied. User not associated with a company or invalid role.',
        });
        return;
      }

      res.status(200).json({ groups });
    } catch (error) {
      console.error('Error fetching groups:', error);
      res.status(500).json({ message: 'Internal server error' });
    }
  },

  getGroupById: async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;
      const group = await Group.findById(id).populate('company_id', 'name');

      if (!group) {
        res.status(404).json({ message: 'Group not found.' });
        return;
      }

      const groupCompanyId = (group.company_id as any)?._id ?? group.company_id;
      if (
        req.user!.role !== 'admin' &&
        req.user!.company_id?.toString() !== groupCompanyId.toString()
      ) {
        res.status(403).json({ message: 'Access denied.' });
        return;
      }

      res.status(200).json({ group });
    } catch (error) {
      console.error('Error fetching group by ID:', error);
      res.status(500).json({ message: 'Internal server error' });
    }
  },

  updateGroup: async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;
      const { name } = req.body;

      const group = await Group.findById(id);
      if (!group) {
        res.status(404).json({ message: 'Group not found.' });
        return;
      }

      if (req.user!.role === 'user') {
        res.status(403).json({ message: 'Users cannot update groups.' });
        return;
      }

      if (
        req.user!.role === 'manager' &&
        req.user!.company_id?.toString() !== group.company_id.toString()
      ) {
        res.status(403).json({
          message: 'Managers can only update groups for their own company.',
        });
        return;
      }

      group.name = name || group.name;
      await group.save();

      res.status(200).json({ message: 'Group updated successfully', group });
    } catch (error) {
      console.error('Error updating group:', error);
      res.status(500).json({ message: 'Internal server error' });
    }
  },

  deleteGroup: async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;

      const group = await Group.findById(id);
      if (!group) {
        res.status(404).json({ message: 'Group not found.' });
        return;
      }

      if (req.user!.role === 'user') {
        res.status(403).json({ message: 'Users cannot delete groups.' });
        return;
      }

      if (
        req.user!.role === 'manager' &&
        req.user!.company_id?.toString() !== group.company_id.toString()
      ) {
        res.status(403).json({
          message: 'Managers can only delete groups for their own company.',
        });
        return;
      }

      await Group.findByIdAndDelete(id);
      res.status(200).json({ message: 'Group deleted successfully' });
    } catch (error) {
      console.error('Error deleting group:', error);
      res.status(500).json({ message: 'Internal server error' });
    }
  },

  addUserToGroup: async (req: Request, res: Response): Promise<void> => {
    try {
      const { groupId, userId } = req.body;

      if (req.user!.role === 'user') {
        res.status(403).json({ message: 'Users cannot add other users to groups.' });
        return;
      }

      const group = await Group.findById(groupId);
      if (!group) {
        res.status(404).json({ message: 'Group not found.' });
        return;
      }

      const userToAdd = await User.findById(userId);
      if (!userToAdd) {
        res.status(404).json({ message: 'User to add not found.' });
        return;
      }

      if (
        req.user!.role === 'manager' &&
        (req.user!.company_id?.toString() !== group.company_id.toString() ||
          req.user!.company_id?.toString() !== userToAdd.company_id?.toString())
      ) {
        res.status(403).json({
          message:
            'Managers can only add users within their own company to groups within their own company.',
        });
        return;
      }

      const existingGroupMembership = userToAdd.groups.find(
        (g: any) => g.group_id.toString() === groupId
      );
      if (existingGroupMembership) {
        res.status(400).json({ message: 'User is already a member of this group.' });
        return;
      }

      userToAdd.groups.push({ group_id: groupId, role: 'member' });
      await userToAdd.save();

      res.status(200).json({ message: 'User added to group successfully.' });
    } catch (error) {
      console.error('Error adding user to group:', error);
      res.status(500).json({ message: 'Internal server error' });
    }
  },

  removeUserFromGroup: async (req: Request, res: Response): Promise<void> => {
    try {
      const { groupId, userId } = req.body;

      if (req.user!.role === 'user') {
        res.status(403).json({ message: 'Users cannot remove other users from groups.' });
        return;
      }

      const group = await Group.findById(groupId);
      if (!group) {
        res.status(404).json({ message: 'Group not found.' });
        return;
      }

      const userToRemove = await User.findById(userId);
      if (!userToRemove) {
        res.status(404).json({ message: 'User to remove not found.' });
        return;
      }

      if (
        req.user!.role === 'manager' &&
        (req.user!.company_id?.toString() !== group.company_id.toString() ||
          req.user!.company_id?.toString() !== userToRemove.company_id?.toString())
      ) {
        res.status(403).json({
          message:
            'Managers can only remove users within their own company from groups within their own company.',
        });
        return;
      }

      const groupIndex = userToRemove.groups.findIndex(
        (g: any) => g.group_id.toString() === groupId
      );
      if (groupIndex === -1) {
        res.status(404).json({ message: 'User not found in this group.' });
        return;
      }

      userToRemove.groups.splice(groupIndex, 1);
      await userToRemove.save();

      res.status(200).json({ message: 'User removed from group successfully.' });
    } catch (error) {
      console.error('Error removing user from group:', error);
      res.status(500).json({ message: 'Internal server error' });
    }
  },
};

export default groupController;
