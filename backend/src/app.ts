import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { logger } from 'hono/logger';
import { swaggerUI } from '@hono/swagger-ui';
import { OpenAPIHono } from '@hono/zod-openapi';
import { serveStatic } from 'hono/bun';

import { errorHandler } from '@/core/error';
import { requestIdMiddleware } from '@/middlewares/request-id.middleware';

import { createHealthRouter } from '@/domains/health/health.routes';
import { createAdminRouter } from '@/domains/admin/admin.routes';
import { createAuctionRouter } from '@/domains/auction/auction.routes';
import { createChatRouter } from '@/domains/chat/chat.routes';
import { createNotificationRouter } from '@/domains/notification/notification.routes';
import { authRoutes } from '@/domains/auth';
import { createPaymentRouter } from '@/domains/payment/payment.routes';

const app = new OpenAPIHono();

// Global middleware
app.use(logger());
app.use(cors({
  origin: process.env.NODE_ENV === 'production' ?
    (process.env.CORS_ORIGIN?.split(',') || ['*']) :
    ['http://localhost:5173', 'http://localhost:8080'],
  credentials: true,
}));
app.use(requestIdMiddleware);

app.use('/uploads/*', serveStatic({ root: './public' }));

app.get('/test-image', (c) => {
  return c.json({
    message: 'Static file serving is configured',
    example: '/uploads/chat/chat_1_5_1765267319747.png'
  });
});

const openApiSpec: any = {
  openapi: '3.0.0',
  info: {
    version: '1.0.0',
    title: 'Nimonspedia Backend API',
    description: 'Backend API for Nimonspedia with JWT authentication',
  },
  servers: [
    {
      url: 'http://localhost:8000',
      description: 'Development server',
    },
  ],
  components: {
    securitySchemes: {
      Bearer: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'JWT Authorization header using the Bearer scheme. Example: "Authorization: Bearer {token}"',
      },
    },
  },
};

app.doc('/openapi.json', openApiSpec);

app.get('/docs', swaggerUI({ url: '/openapi.json' }));

// Domain routes
app.route('/api', createHealthRouter());
app.route('/api/auth', authRoutes);
app.route('/api/admin', createAdminRouter());
app.route('/api/auction', createAuctionRouter());
app.route('/api/chat', createChatRouter());
app.route('/api/notifications', createNotificationRouter());
app.route('/api', createPaymentRouter());

// Root route
app.get('/', (c: any) => {
  return c.json({
    message: 'Nimonspedia Backend API',
    version: '1.0.0',
    timestamp: new Date().toISOString(),
    documentation: '/docs',
  });
});

app.onError(errorHandler);

app.notFound((c: any) => {
  return c.json({
    success: false,
    error: 'Route not found',
    requestId: c.get('requestId'),
  }, 404);
});

export default app;
