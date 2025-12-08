import { OpenAPIHono } from '@hono/zod-openapi';
import { authController } from './auth.controller';
import { authMiddleware } from '@/middlewares/auth.middleware';
import { loginSchema, registerSchema } from './auth.types';

export function createAuthRouter(): OpenAPIHono {
  const router = new OpenAPIHono();

  router.openapi(
    {
      method: 'post',
      path: '/login',
      summary: 'User login',
      description: 'Authenticate user with email and password',
      tags: ['Authentication'],
      request: {
        body: {
          content: {
            'application/json': {
              schema: loginSchema,
            },
          },
        },
      },
      responses: {
        200: {
          description: 'Login successful',
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  success: { type: 'boolean' },
                  data: {
                    type: 'object',
                    properties: {
                      user: {
                        type: 'object',
                        properties: {
                          id: { type: 'string' },
                          email: { type: 'string' },
                          username: { type: 'string' },
                          role: { type: 'string' },
                        },
                      },
                      token: { type: 'string' },
                    },
                  },
                  requestId: { type: 'string' },
                },
              },
            },
          },
        },
        400: {
          description: 'Invalid credentials',
        },
      },
    },
    authController.login.bind(authController)
  );

  router.openapi(
    {
      method: 'post',
      path: '/register',
      summary: 'User registration',
      description: 'Register a new user account',
      tags: ['Authentication'],
      request: {
        body: {
          content: {
            'application/json': {
              schema: registerSchema,
            },
          },
        },
      },
      responses: {
        201: {
          description: 'Registration successful',
        },
        400: {
          description: 'Invalid input or email already exists',
        },
      },
    },
    authController.register.bind(authController)
  );

  router.get('/me', authMiddleware, authController.getProfile.bind(authController));

  router.post('/refresh', authController.refreshToken.bind(authController));

  router.post('/logout', authMiddleware, authController.logout.bind(authController));

  router.post('/exchange-php-session', authController.exchangePhpSession.bind(authController));

  return router;
}