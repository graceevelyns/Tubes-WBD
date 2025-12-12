import { OpenAPIHono, createRoute, z } from '@hono/zod-openapi';
import { NotificationController } from './notification.controller';
import { authMiddleware } from '@/middlewares/auth.middleware';
import { subscribeSchema, updatePreferencesSchema } from './notification.type';

const successResponseSchema = z.object({
  success: z.boolean(),
  data: z.any().optional(),
  requestId: z.string(),
});

const errorResponseSchema = z.object({
  success: z.boolean().default(false),
  error: z.string(),
  requestId: z.string(),
});

const vapidKeyResponseSchema = z.object({
  success: z.boolean(),
  data: z.object({
    publicKey: z.string(),
  }),
  requestId: z.string(),
});

const preferencesResponseSchema = z.object({
  success: z.boolean(),
  data: z.object({
    chatEnabled: z.boolean(),
    auctionEnabled: z.boolean(),
    orderEnabled: z.boolean(),
  }),
  requestId: z.string(),
});

const featureAccessResponseSchema = z.object({
  success: z.boolean(),
  data: z.object({
    chatEnabled: z.boolean(),
    auctionEnabled: z.boolean(),
    checkoutEnabled: z.boolean(),
  }),
  requestId: z.string(),
});

export function createNotificationRouter() {
  const router = new OpenAPIHono();
  const controller = new NotificationController();

  const getVapidKeyRoute = createRoute({
    method: 'get',
    path: '/vapid-public-key',
    tags: ['Notifications'],
    summary: 'Get VAPID public key',
    description: 'Retrieve the VAPID public key needed for push notification subscription',
    responses: {
      200: {
        description: 'VAPID public key retrieved successfully',
        content: {
          'application/json': {
            schema: vapidKeyResponseSchema,
          },
        },
      },
      500: {
        description: 'Server error',
        content: {
          'application/json': {
            schema: errorResponseSchema,
          },
        },
      },
    },
  });

  // Internal notification trigger endpoints (no auth required, called from PHP backend)
  const triggerOrderNotificationRoute = createRoute({
    method: 'post',
    path: '/order',
    tags: ['Notifications'],
    summary: 'Trigger order notification (internal)',
    description: 'Internal endpoint to trigger order notifications from PHP backend',
    request: {
      body: {
        content: {
          'application/json': {
            schema: z.object({
              userId: z.number(),
              orderId: z.number(),
              message: z.string(),
            }),
          },
        },
      },
    },
    responses: {
      200: {
        description: 'Notification sent successfully',
        content: {
          'application/json': {
            schema: successResponseSchema,
          },
        },
      },
      400: {
        description: 'Bad request',
        content: {
          'application/json': {
            schema: errorResponseSchema,
          },
        },
      },
      500: {
        description: 'Server error',
        content: {
          'application/json': {
            schema: errorResponseSchema,
          },
        },
      },
    },
  });

  const triggerChatNotificationRoute = createRoute({
    method: 'post',
    path: '/chat',
    tags: ['Notifications'],
    summary: 'Trigger chat notification (internal)',
    description: 'Internal endpoint to trigger chat notifications from PHP backend',
    request: {
      body: {
        content: {
          'application/json': {
            schema: z.object({
              userId: z.number(),
              chatRoomId: z.string(),
              content: z.string(),
            }),
          },
        },
      },
    },
    responses: {
      200: {
        description: 'Notification sent successfully',
        content: {
          'application/json': {
            schema: successResponseSchema,
          },
        },
      },
      400: {
        description: 'Bad request',
        content: {
          'application/json': {
            schema: errorResponseSchema,
          },
        },
      },
      500: {
        description: 'Server error',
        content: {
          'application/json': {
            schema: errorResponseSchema,
          },
        },
      },
    },
  });

  const triggerAuctionNotificationRoute = createRoute({
    method: 'post',
    path: '/auction',
    tags: ['Notifications'],
    summary: 'Trigger auction notification (internal)',
    description: 'Internal endpoint to trigger auction notifications from PHP backend',
    request: {
      body: {
        content: {
          'application/json': {
            schema: z.object({
              userId: z.number(),
              auctionId: z.number(),
              message: z.string(),
            }),
          },
        },
      },
    },
    responses: {
      200: {
        description: 'Notification sent successfully',
        content: {
          'application/json': {
            schema: successResponseSchema,
          },
        },
      },
      400: {
        description: 'Bad request',
        content: {
          'application/json': {
            schema: errorResponseSchema,
          },
        },
      },
      500: {
        description: 'Server error',
        content: {
          'application/json': {
            schema: errorResponseSchema,
          },
        },
      },
    },
  });

  // Public endpoint for global feature flags (no auth)
  const getGlobalFeatureAccessRoute = createRoute({
    method: 'get',
    path: '/feature-access/public',
    tags: ['Notifications'],
    summary: 'Get global feature access flags (public)',
    description: 'Get global feature access flags set by admin - no authentication required',
    responses: {
      200: {
        description: 'Feature access retrieved successfully',
        content: {
          'application/json': {
            schema: featureAccessResponseSchema,
          },
        },
      },
      500: {
        description: 'Server error',
        content: {
          'application/json': {
            schema: errorResponseSchema,
          },
        },
      },
    },
  });

  // Register all public routes BEFORE authMiddleware
  router.openapi(getVapidKeyRoute, controller.getVapidPublicKey);
  router.openapi(triggerOrderNotificationRoute, controller.triggerOrderNotification);
  router.openapi(triggerChatNotificationRoute, controller.triggerChatNotification);
  router.openapi(triggerAuctionNotificationRoute, controller.triggerAuctionNotification);
  router.openapi(getGlobalFeatureAccessRoute, controller.getGlobalFeatureAccess);

  // ============================================
  // APPLY AUTH MIDDLEWARE
  // ============================================
  router.use('/*', authMiddleware());

  const subscribeRoute = createRoute({
    method: 'post',
    path: '/subscribe',
    tags: ['Notifications'],
    summary: 'Subscribe to push notifications',
    description: 'Register a push notification subscription for the authenticated user',
    security: [{ Bearer: [] }],
    request: {
      body: {
        content: {
          'application/json': {
            schema: subscribeSchema,
          },
        },
      },
    },
    responses: {
      200: {
        description: 'Subscription saved successfully',
        content: {
          'application/json': {
            schema: successResponseSchema,
          },
        },
      },
      401: {
        description: 'Unauthorized',
        content: {
          'application/json': {
            schema: errorResponseSchema,
          },
        },
      },
      500: {
        description: 'Server error',
        content: {
          'application/json': {
            schema: errorResponseSchema,
          },
        },
      },
    },
  });

  router.openapi(subscribeRoute, controller.subscribe);

  const unsubscribeRoute = createRoute({
    method: 'post',
    path: '/unsubscribe',
    tags: ['Notifications'],
    summary: 'Unsubscribe from push notifications',
    description: 'Remove a push notification subscription',
    security: [{ Bearer: [] }],
    request: {
      body: {
        content: {
          'application/json': {
            schema: z.object({
              endpoint: z.string().url(),
            }),
          },
        },
      },
    },
    responses: {
      200: {
        description: 'Unsubscribed successfully',
        content: {
          'application/json': {
            schema: successResponseSchema,
          },
        },
      },
      401: {
        description: 'Unauthorized',
        content: {
          'application/json': {
            schema: errorResponseSchema,
          },
        },
      },
      500: {
        description: 'Server error',
        content: {
          'application/json': {
            schema: errorResponseSchema,
          },
        },
      },
    },
  });

  router.openapi(unsubscribeRoute, controller.unsubscribe);

  const getPreferencesRoute = createRoute({
    method: 'get',
    path: '/preferences',
    tags: ['Notifications'],
    summary: 'Get notification preferences',
    description: 'Retrieve notification preferences for the authenticated user',
    security: [{ Bearer: [] }],
    responses: {
      200: {
        description: 'Preferences retrieved successfully',
        content: {
          'application/json': {
            schema: preferencesResponseSchema,
          },
        },
      },
      401: {
        description: 'Unauthorized',
        content: {
          'application/json': {
            schema: errorResponseSchema,
          },
        },
      },
      500: {
        description: 'Server error',
        content: {
          'application/json': {
            schema: errorResponseSchema,
          },
        },
      },
    },
  });

  router.openapi(getPreferencesRoute, controller.getPreferences);

  const updatePreferencesRoute = createRoute({
    method: 'put',
    path: '/preferences',
    tags: ['Notifications'],
    summary: 'Update notification preferences',
    description: 'Update notification preferences for chat, auction, and order notifications',
    security: [{ Bearer: [] }],
    request: {
      body: {
        content: {
          'application/json': {
            schema: updatePreferencesSchema,
          },
        },
      },
    },
    responses: {
      200: {
        description: 'Preferences updated successfully',
        content: {
          'application/json': {
            schema: successResponseSchema,
          },
        },
      },
      401: {
        description: 'Unauthorized',
        content: {
          'application/json': {
            schema: errorResponseSchema,
          },
        },
      },
      500: {
        description: 'Server error',
        content: {
          'application/json': {
            schema: errorResponseSchema,
          },
        },
      },
    },
  });

  router.openapi(updatePreferencesRoute, controller.updatePreferences);

  const getFeatureAccessRoute = createRoute({
    method: 'get',
    path: '/feature-access',
    tags: ['Notifications'],
    summary: 'Get user feature access flags',
    description: 'Get user feature access flags set by admin (separate from notification preferences)',
    security: [{ Bearer: [] }],
    responses: {
      200: {
        description: 'Feature access retrieved successfully',
        content: {
          'application/json': {
            schema: featureAccessResponseSchema,
          },
        },
      },
      401: {
        description: 'Unauthorized',
        content: {
          'application/json': {
            schema: errorResponseSchema,
          },
        },
      },
    },
  });

  router.openapi(getFeatureAccessRoute, controller.getFeatureAccess);

  return router;
}