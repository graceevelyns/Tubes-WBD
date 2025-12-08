import { AuthRepository } from './auth.repository';
import { createSuccessResponse, createErrorResponse } from '@/core/responses';
import { generateJWT, generateRefreshToken, verifyRefreshToken } from '@/utils/jwt';
import { generateId } from '@/utils/id';
import { hash, compare } from '@/utils/crypto';
import type { LoginRequest, RegisterRequest, User } from './auth.types';

class AuthController {
  private authRepository: AuthRepository;

  constructor() {
    this.authRepository = new AuthRepository();
  }

  async login(c: any) {
    try {
      const { email, password }: LoginRequest = await c.req.json();

      const user = await this.authRepository.findByEmail(email);
      if (!user) {
        return c.json(createErrorResponse('Invalid credentials', c.get('requestId')), 400);
      }

      const isValidPassword = await compare(password, user.password);
      if (!isValidPassword) {
        return c.json(createErrorResponse('Invalid credentials', c.get('requestId')), 400);
      }

      const token = generateJWT({
        id: user.id,
        email: user.email,
        role: user.role,
      });

      const refreshToken = generateRefreshToken({
        id: user.id,
        email: user.email,
      });

      const { password: _, ...userWithoutPassword } = user;

      return c.json(createSuccessResponse({
        user: userWithoutPassword,
        token,
        refreshToken,
      }, c.get('requestId')));

    } catch (error) {
      return c.json(createErrorResponse('Internal server error', c.get('requestId')), 500);
    }
  }

  async register(c: any) {
    try {
      const { email, password, username, role }: RegisterRequest = await c.req.json();

      const existingUser = await this.authRepository.findByEmail(email);
      if (existingUser) {
        return c.json(createErrorResponse('Email already exists', c.get('requestId')), 400);
      }

      const hashedPassword = await hash(password);
      const userId = generateId();

      const newUser: Omit<User, 'createdAt' | 'updatedAt'> & { password: string } = {
        id: userId,
        email,
        username,
        role,
        password: hashedPassword,
      };

      await this.authRepository.create(newUser);

      const { password: _, ...userWithoutPassword } = newUser;

      return c.json(createSuccessResponse({
        user: userWithoutPassword,
        message: 'Registration successful',
      }, c.get('requestId')), 201);

    } catch (error) {
      return c.json(createErrorResponse('Internal server error', c.get('requestId')), 500);
    }
  }

  async getProfile(c: any) {
    try {
      const user = c.get('user');
      
      const userProfile = await this.authRepository.findById(user.id);
      if (!userProfile) {
        return c.json(createErrorResponse('User not found', c.get('requestId')), 404);
      }

      const { password: _, ...userWithoutPassword } = userProfile;

      return c.json(createSuccessResponse({
        user: userWithoutPassword,
      }, c.get('requestId')));

    } catch (error) {
      return c.json(createErrorResponse('Internal server error', c.get('requestId')), 500);
    }
  }

  async refreshToken(c: any) {
    try {
      const { refreshToken } = await c.req.json();

      const payload = verifyRefreshToken(refreshToken);
      if (!payload) {
        return c.json(createErrorResponse('Invalid refresh token', c.get('requestId')), 401);
      }

      const user = await this.authRepository.findById(payload.id);
      if (!user) {
        return c.json(createErrorResponse('User not found', c.get('requestId')), 404);
      }

      const newToken = generateJWT({
        id: user.id,
        email: user.email,
        role: user.role,
      });

      return c.json(createSuccessResponse({
        token: newToken,
      }, c.get('requestId')));

    } catch (error) {
      return c.json(createErrorResponse('Internal server error', c.get('requestId')), 500);
    }
  }

  async logout(c: any) {
    try {
      return c.json(createSuccessResponse({
        message: 'Logout successful',
      }, c.get('requestId')));

    } catch (error) {
      return c.json(createErrorResponse('Internal server error', c.get('requestId')), 500);
    }
  }

  async exchangePhpSession(c: any) {
    try {
      const { user_id, email, role, name } = await c.req.json();

      if (!user_id || !email || !role) {
        return c.json(createErrorResponse('Missing required fields', c.get('requestId')), 400);
      }

      const normalizedRole = role.toLowerCase();
      if (!['buyer', 'seller', 'admin'].includes(normalizedRole)) {
        return c.json(createErrorResponse('Invalid role', c.get('requestId')), 400);
      }

      const token = generateJWT({
        id: user_id,
        email: email,
        role: normalizedRole as 'buyer' | 'seller' | 'admin',
        username: name,
      });

      return c.json(createSuccessResponse({
        token,
        user: {
          id: user_id,
          email,
          role: normalizedRole,
          username: name,
        }
      }, c.get('requestId')));

    } catch (error) {
      console.error('Exchange PHP session error:', error);
      return c.json(createErrorResponse('Internal server error', c.get('requestId')), 500);
    }
  }
}

export const authController = new AuthController();