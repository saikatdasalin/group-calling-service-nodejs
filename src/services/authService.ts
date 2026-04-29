import bcrypt from 'bcryptjs';
import jwt, { JwtPayload } from 'jsonwebtoken';
import { HydratedDocument } from 'mongoose';
import { IUser } from '../models/User';

const JWT_SECRET: string = process.env.JWT_SECRET || 'supersecretjwtkey';

export interface AuthTokenPayload extends JwtPayload {
  id: string;
  role: string;
  company_id?: string | null;
}

const authService = {
  hashPassword: async (password: string): Promise<string> => {
    const salt = await bcrypt.genSalt(10);
    return bcrypt.hash(password, salt);
  },

  comparePassword: async (
    password: string,
    hashedPassword: string
  ): Promise<boolean> => {
    return bcrypt.compare(password, hashedPassword);
  },

  generateToken: (user: HydratedDocument<IUser>): string => {
    return jwt.sign(
      {
        id: user._id,
        role: user.role,
        company_id: user.company_id,
      },
      JWT_SECRET,
      { expiresIn: '24h' }
    );
  },

  verifyToken: (token: string): AuthTokenPayload | null => {
    try {
      return jwt.verify(token, JWT_SECRET) as AuthTokenPayload;
    } catch (error) {
      return null;
    }
  },
};

export default authService;
