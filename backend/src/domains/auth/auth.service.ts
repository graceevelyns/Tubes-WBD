import jwt from 'jsonwebtoken';
import { env } from '@/config/env';

interface PhpSessionData {
  user_id: number;
  email: string;
  role: 'admin' | 'buyer' | 'seller';
  name: string;
}

export const authService = {
  async exchangePhpSession(data: PhpSessionData) {
    const { user_id, email, role, name } = data;

    const token = jwt.sign(
      {
        id: user_id,
        email,
        role,
        username: name,
      },
      env.JWT_SECRET,
      { expiresIn: '7d' }
    );

    return {
      token,
      user: {
        id: user_id,
        email,
        role,
        username: name,
      },
    };
  },
};
