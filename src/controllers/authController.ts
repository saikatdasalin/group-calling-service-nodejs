import { Request, Response } from 'express';
import authService from '../services/authService';
import User from '../models/User';

const authController = {
  register: async (req: Request, res: Response): Promise<void> => {
    try {
      const { username, password, company_id, role } = req.body;

      const existingUser = await User.findOne({ username });
      if (existingUser) {
        res.status(400).json({ message: 'User already exists' });
        return;
      }

      const password_hash = await authService.hashPassword(password);

      const newUser = await User.create({
        username,
        password_hash,
        company_id: company_id || null,
        role: role || 'user',
      });

      const token = authService.generateToken(newUser);

      res.status(201).json({
        message: 'User registered successfully',
        token,
        user: {
          id: newUser._id,
          username: newUser.username,
          role: newUser.role,
        },
      });
    } catch (error) {
      console.error('Error during registration:', error);
      res.status(500).json({ message: 'Internal server error' });
    }
  },

  login: async (req: Request, res: Response): Promise<void> => {
    try {
      const { username, password } = req.body;

      const user = await User.findOne({ username });
      if (!user) {
        res.status(400).json({ message: 'Invalid credentials' });
        return;
      }

      const isMatch = await authService.comparePassword(
        password,
        user.password_hash
      );
      if (!isMatch) {
        res.status(400).json({ message: 'Invalid credentials' });
        return;
      }

      const token = authService.generateToken(user);

      res.status(200).json({
        message: 'Logged in successfully',
        token,
        user: {
          id: user._id,
          username: user.username,
          role: user.role,
          company_id: user.company_id,
        },
      });
    } catch (error) {
      console.error('Error during login:', error);
      res.status(500).json({ message: 'Internal server error' });
    }
  },

  getMe: async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      res.status(401).json({ message: 'User not authenticated.' });
      return;
    }
    try {
      const user = await User.findById(req.user._id);
      if (!user) {
        res.status(404).json({ message: 'User not found.' });
        return;
      }
      res.status(200).json({
        user: {
          id: user._id,
          username: user.username,
          role: user.role,
          company_id: user.company_id,
        },
      });
    } catch (error) {
      console.error('Error fetching user data in getMe:', error);
      res.status(500).json({ message: 'Internal server error.' });
    }
  },
};

export default authController;
