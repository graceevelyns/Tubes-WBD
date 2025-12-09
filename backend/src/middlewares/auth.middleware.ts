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

      if (authHeader) {
        const token = authHeader.replace('Bearer ', '');

        if (token) {
          try {
            const decoded = jwt.verify(token, env.JWT_SECRET) as any;

            if (decoded.id && decoded.email && decoded.role) {
              const user: User = {
                id: decoded.id,
                email: decoded.email,
                role: decoded.role,
                username: decoded.username,
              };

              c.set('user', user);
              await next();
              return;
            }
          } catch (jwtError) {
            console.log('[Auth] JWT verification failed, trying PHP session...');
          }
        }
      }

      console.log('[Auth] Checking PHP session...');
      const response = await fetch('http://localhost:8080/api/auth.php?action=session', {
        headers: {
          'Cookie': c.req.header('Cookie') || '',
        },
        credentials: 'include',
      });

      if (response.ok) {
        const sessionData = await response.json();
        console.log('[Auth] PHP session data:', sessionData);

        if (sessionData.authenticated && sessionData.user) {
          const user: User = {
            id: sessionData.user.id,
            email: sessionData.user.email,
            role: sessionData.user.role,
            username: sessionData.user.name,
          };

          c.set('user', user);
          await next();
          return;
        }
      }

      return c.json(
        createErrorResponse('Authentication required', 'AUTH_REQUIRED'),
        401
      );
    } catch (error) {
      console.error('[Auth] Authentication error:', error);
      return c.json(
        createErrorResponse('Authentication failed', 'AUTH_FAILED'),
        401
      );
    }
  };
}