import { OpenAPIHono } from '@hono/zod-openapi';
import { authMiddleware } from '@/middlewares/auth.middleware';
import { AdminController } from './admin.controller';
import { adminProfileResponseSchema, loginRequestSchema, loginResponseSchema } from './admin.types';

export function createAdminRouter(): OpenAPIHono {
  const router = new OpenAPIHono();
  const controller = new AdminController();

  const requireAdmin = async (c: any, next: any) => {
    const user = c.get('user');
    if (!user || user.role !== 'admin') {
      return c.json({ message: 'Unauthorized' }, 401);
    }
    await next();
  };

  router.openapi(
    {
      method: 'post',
      path: '/login',
      tags: ['Admin'],
      summary: 'Admin login',
      request: {
        body: {
          content: {
            'application/json': {
              schema: loginRequestSchema,
            },
          },
        },
      },
      responses: {
        200: {
          description: 'Login sukses',
          content: {
            'application/json': {
              schema: loginResponseSchema,
            },
          },
        },
        401: {
          description: 'Email atau password salah',
        },
      },
    },
    controller.login
  );

  // Protect admin routes
  router.use('/me', authMiddleware());

  router.openapi(
    {
      method: 'get',
      path: '/me',
      tags: ['Admin'],
      summary: 'Admin profile',
      security: [{ Bearer: [] }],
      responses: {
        200: {
          description: 'Profil admin',
          content: {
            'application/json': {
              schema: adminProfileResponseSchema,
            },
          },
        },
        401: { description: 'Unauthorized' },
      },
    },
    async (c) => {
      return controller.me(c);
    }
  );
  return router;
}
