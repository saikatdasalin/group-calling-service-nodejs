import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import User from '../models/User';
import Group from '../models/Group';

const userController = {
  getProfile: async (req: Request, res: Response): Promise<void> => {
    try {
      const user = await User.findById(req.user!._id)
        .populate('company_id', 'name')
        .select('-password_hash');

      if (!user) {
        res.status(404).json({ message: 'User not found.' });
        return;
      }

      res.status(200).json({ user });
    } catch (error) {
      console.error('Error fetching user profile:', error);
      res.status(500).json({ message: 'Internal server error' });
    }
  },

  getUsers: async (req: Request, res: Response): Promise<void> => {
    try {
      const queryOptions: { select: string; company_id?: any } = {
        select: '-password_hash',
      };

      if (req.user!.role === 'manager') {
        if (!req.user!.company_id) {
          res.status(403).json({ message: 'Manager not associated with a company.' });
          return;
        }
        queryOptions.company_id = req.user!.company_id;
      } else if (req.user!.role !== 'admin') {
        res.status(403).json({ message: 'Access denied.' });
        return;
      }

      const users = await User.find(
        queryOptions.company_id ? { company_id: queryOptions.company_id } : {}
      )
        .select(queryOptions.select)
        .populate('groups.group_id', 'name');

      res.status(200).json({ users });
    } catch (error) {
      console.error('Error fetching users:', error);
      res.status(500).json({ message: 'Internal server error' });
    }
  },

  createUser: async (req: Request, res: Response): Promise<void> => {
    try {
      const { username, password, company_id, role } = req.body;

      if (req.user!.role === 'manager') {
        if (
          !req.user!.company_id ||
          company_id !== req.user!.company_id.toString()
        ) {
          res.status(403).json({
            message: 'Managers can only create users within their own company.',
          });
          return;
        }
      } else if (req.user!.role !== 'admin') {
        res.status(403).json({ message: 'Access denied.' });
        return;
      }

      const existingUser = await User.findOne({ username });
      if (existingUser) {
        res.status(400).json({
          message: 'User with this username already exists.',
        });
        return;
      }

      const password_hash = await bcrypt.hash(password, 10);

      const newUser = await User.create({
        username,
        password_hash,
        company_id:
          req.user!.role === 'admin' ? company_id : req.user!.company_id,
        role: role || 'user',
      });

      res.status(201).json({ message: 'User created successfully', user: newUser });
    } catch (error) {
      console.error('Error creating user:', error);
      res.status(500).json({ message: 'Internal server error' });
    }
  },

  updateUser: async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;
      const { username, password, company_id, role, status, groups } = req.body;

      const user = await User.findById(id);
      if (!user) {
        res.status(404).json({ message: 'User not found.' });
        return;
      }

      if (req.user!.role === 'manager') {
        if (
          !req.user!.company_id ||
          user.company_id?.toString() !== req.user!.company_id.toString()
        ) {
          res.status(403).json({
            message: 'Managers can only update users within their own company.',
          });
          return;
        }
        if (
          role === 'admin' ||
          (company_id && company_id !== user.company_id?.toString())
        ) {
          res.status(403).json({
            message: 'Managers cannot assign admin role or change company.',
          });
          return;
        }
      } else if (req.user!.role !== 'admin') {
        res.status(403).json({ message: 'Access denied.' });
        return;
      }

      user.username = username || user.username;
      if (password) {
        user.password_hash = await bcrypt.hash(password, 10);
      }
      user.company_id =
        req.user!.role === 'admin'
          ? company_id || user.company_id
          : user.company_id;
      user.role = role || user.role;
      user.status = status || user.status;

      if (groups !== undefined) {
        const validGroups = await Group.find({
          _id: { $in: groups },
          company_id: user.company_id,
        });
        user.groups = validGroups.map((group: any) => ({
          group_id: group._id,
          role: 'member',
        }));
      }

      await user.save();

      res.status(200).json({ message: 'User updated successfully', user });
    } catch (error) {
      console.error('Error updating user:', error);
      res.status(500).json({ message: 'Internal server error' });
    }
  },

  deleteUser: async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;

      const user = await User.findById(id);
      if (!user) {
        res.status(404).json({ message: 'User not found.' });
        return;
      }

      if (req.user!.role === 'manager') {
        if (
          !req.user!.company_id ||
          user.company_id?.toString() !== req.user!.company_id.toString()
        ) {
          res.status(403).json({
            message: 'Managers can only delete users within their own company.',
          });
          return;
        }
      } else if (req.user!.role !== 'admin') {
        res.status(403).json({ message: 'Access denied.' });
        return;
      }

      await User.findByIdAndDelete(id);
      res.status(200).json({ message: 'User deleted successfully' });
    } catch (error) {
      console.error('Error deleting user:', error);
      res.status(500).json({ message: 'Internal server error' });
    }
  },
};

export default userController;
