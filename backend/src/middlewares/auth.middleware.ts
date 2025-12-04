import { MiddlewareHandler } from 'hono';
import jwt from 'jsonwebtoken';
import { env } from '@/config/env';
import { AuthenticationError } from '@/core/error';
import { createErrorResponse } from '@/core/responses';

export interface User {
  id: number;
  email: string;
  role: 'admin' | 'buyer' | 'seller';
  username?: string;
}

declare module 'hono' {
  interface ContextVariableMap {
    user?: User;
    requestId?: string;
  }
}

export function authMiddleware(): MiddlewareHandler {
  return async (c, next) => {
    try {
      const authHeader = c.req.header('Authorization');
      
      if (!authHeader) {
        return c.json(
          createErrorResponse('Authorization header required', 'AUTH_HEADER_MISSING'),
          401
        );
      }

      const token = authHeader.replace('Bearer ', '');
      
      if (!token) {
        return c.json(
          createErrorResponse('Token required', 'TOKEN_MISSING'),
          401
        );
      }

      try {
        const decoded = jwt.verify(token, env.JWT_SECRET) as any;
        
        // Validate token payload
        if (!decoded.id || !decoded.email || !decoded.role) {
          throw new AuthenticationError('Invalid token payload');
        }

        const user: User = {
          id: decoded.id,
          email: decoded.email,
          role: decoded.role,
          username: decoded.username,
        };

        c.set('user', user);
        await next();
      } catch (jwtError) {
        return c.json(
          createErrorResponse('Invalid or expired token', 'TOKEN_INVALID'),
          401
        );
      }
    } catch (error) {
      return c.json(
        createErrorResponse('Authentication failed', 'AUTH_FAILED'),
        401
      );
    }
  };
}