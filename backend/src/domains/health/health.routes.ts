import { OpenAPIHono } from '@hono/zod-openapi';
import { healthController } from './health.controller';

export function createHealthRouter(): OpenAPIHono {
  const router = new OpenAPIHono();

  router.openapi(
    {
      method: 'get',
      path: '/health',
      summary: 'Health check',
      description: 'Check the health status of the API and its dependencies',
      tags: ['Health'],
      responses: {
        200: {
          description: 'Health status',
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  success: { type: 'boolean' },
                  data: {
                    type: 'object',
                    properties: {
                      status: { type: 'string' },
                      timestamp: { type: 'string' },
                      database: {
                        type: 'object',
                        properties: {
                          connected: { type: 'boolean' },
                          latency: { type: 'number' },
                        },
                      },
                      uptime: { type: 'number' },
                      version: { type: 'string' },
                      environment: { type: 'string' },
                    },
                  },
                  requestId: { type: 'string' },
                },
              },
            },
          },
        },
      },
    },
    healthController.getHealth.bind(healthController)
  );

  return router;
}