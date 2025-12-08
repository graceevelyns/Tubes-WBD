import { OpenAPIHono } from '@hono/zod-openapi';
import { z } from 'zod';
import { authMiddleware } from '@/middlewares/auth.middleware';
import { AdminController } from './admin.controller';
import {
  adminProfileResponseSchema,
  loginRequestSchema,
  loginResponseSchema,
  userFlagsUpdateSchema,
  globalFlagsUpdateSchema,
} from './admin.types';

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
  router.use('/users', authMiddleware(), requireAdmin);
  router.use('/users/*', authMiddleware(), requireAdmin);
  router.use('/global-feature-flags', authMiddleware(), requireAdmin);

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

  router.get('/users', (c) => controller.getUsers(c));
  router.openapi(
    {
      method: 'get',
      path: '/users',
      tags: ['Admin'],
      summary: 'Daftar user',
      request: {
        query: z.object({
          search: z.string().optional(),
          role: z.enum(['BUYER', 'SELLER', 'ADMIN']).optional(),
          page: z.string().optional(),
        }),
      },
      responses: {
        200: {
          description: 'Berhasil mengambil daftar user',
          content: {
            'application/json': {
              schema: z.object({
                data: z.array(
                  z.object({
                    id: z.number(),
                    name: z.string(),
                    email: z.string(),
                    role: z.enum(['BUYER', 'SELLER', 'ADMIN']),
                    balance: z.number(),
                    created_at: z.string(),
                  })
                ),
                page: z.number(),
                total_pages: z.number(),
                total_items: z.number(),
                limit: z.number(),
              }),
            },
          },
        },
      },
    },
    (c) => controller.getUsers(c)
  );

  const flagSchema = z.object({
    feature_name: z.enum(['checkout_enabled', 'chat_enabled', 'auction_enabled']),
    is_enabled: z.boolean(),
    reason: z.string().nullish(),
  });

  router.openapi(
    {
      method: 'get',
      path: '/users/{id}/feature-flags',
      tags: ['Admin'],
      summary: 'Ambil feature flags user',
      request: {
        params: z.object({ id: z.string() }),
      },
      responses: {
        200: {
          description: 'Flags user',
          content: {
            'application/json': {
              schema: z.object({
                flags: z.array(flagSchema),
              }),
            },
          },
        },
      },
    },
    (c) => controller.getUserFlags(c)
  );

  router.openapi(
    {
      method: 'patch',
      path: '/users/{id}/feature-flags',
      tags: ['Admin'],
      summary: 'Update feature flags user',
      request: {
        params: z.object({ id: z.string() }),
        body: {
          content: {
            'application/json': {
              schema: userFlagsUpdateSchema,
            },
          },
        },
      },
      responses: {
        200: {
          description: 'Berhasil memperbarui flags',
          content: {
            'application/json': {
              schema: z.object({
                flags: z.array(flagSchema),
                message: z.string().optional(),
              }),
            },
          },
        },
        400: { description: 'Invalid input' },
      },
    },
    (c) => controller.updateUserFlags(c)
  );

  router.openapi(
    {
      method: 'get',
      path: '/global-feature-flags',
      tags: ['Admin'],
      summary: 'Ambil global feature flags',
      responses: {
        200: {
          description: 'Flags global',
          content: {
            'application/json': {
              schema: z.object({
                flags: z.array(flagSchema),
              }),
            },
          },
        },
      },
    },
    (c) => controller.getGlobalFlags(c)
  );

  router.openapi(
    {
      method: 'patch',
      path: '/global-feature-flags',
      tags: ['Admin'],
      summary: 'Update global feature flags',
      request: {
        body: {
          content: {
            'application/json': {
              schema: globalFlagsUpdateSchema,
            },
          },
        },
      },
      responses: {
        200: {
          description: 'Berhasil memperbarui global flags',
          content: {
            'application/json': {
              schema: z.object({
                flags: z.array(flagSchema),
                message: z.string().optional(),
              }),
            },
          },
        },
        400: { description: 'Invalid input' },
      },
    },
    (c) => controller.updateGlobalFlags(c)
  );

  return router;
}