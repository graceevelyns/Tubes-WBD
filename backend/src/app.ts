import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { logger } from 'hono/logger';
import { swaggerUI } from '@hono/swagger-ui';
import { OpenAPIHono } from '@hono/zod-openapi';

import { errorHandler } from '@/core/error';
import { requestIdMiddleware } from '@/middlewares/request-id.middleware';

// Import domain routes
import { createHealthRouter } from '@/domains/health/health.routes';
// import { createAuthRouter } from '@/domains/auth/auth.routes';
import { createAuctionRouter } from '@/domains/auction/auction.routes';
import { createChatRouter } from '@/domains/chat/chat.routes';

const app = new OpenAPIHono();

// Global middleware
app.use(logger());
app.use(cors({
  origin: process.env.NODE_ENV === 'production' ? 
    (process.env.CORS_ORIGIN?.split(',') || ['*']) : 
    ['http://localhost:3000', 'http://localhost:5173'],
  credentials: true,
}));
app.use(requestIdMiddleware);

// OpenAPI documentation
app.doc('/openapi.json', {
  openapi: '3.0.0',
  info: {
    version: '1.0.0',
    title: 'Nimonspedia Backend API',
    description: 'Backend API for Nimonspedia',
  },
  servers: [
    {
      url: 'http://localhost:8000',
      description: 'Development server',
    },
  ],
});

app.get('/docs', swaggerUI({ url: '/openapi.json' }));

// Domain routes
app.route('/api', createHealthRouter());
// app.route('/api/auth', createAuthRouter());
app.route('/api/auction', createAuctionRouter());
app.route('/api/chat', createChatRouter());

// Root route
app.get('/', (c: any) => {
  return c.json({
    message: 'Nimonspedia Backend API',
    version: '1.0.0',
    timestamp: new Date().toISOString(),
    documentation: '/docs',
  });
});

// Global error handler
app.onError(errorHandler);

// 404 handler
app.notFound((c: any) => {
  return c.json({
    success: false,
    error: 'Route not found',
    requestId: c.get('requestId'),
  }, 404);
});

export default app;
