import { OpenAPIHono, createRoute, z } from '@hono/zod-openapi';
import { authMiddleware } from '@/middlewares/auth.middleware';
import { PaymentController } from './payment.controller';
import { createOrderPaymentSchema, createTopupPaymentSchema, paymentStatusEnum } from './payment.types';

export function createPaymentRouter(): OpenAPIHono {
  const router = new OpenAPIHono();
  const controller = new PaymentController();

  router.use('/payment/*', authMiddleware());

  router.openapi(
    createRoute({
      method: 'post',
      path: '/payment/topup',
      summary: 'Create top-up payment',
      tags: ['Payment'],
      request: {
        body: {
          content: {
            'application/json': {
              schema: createTopupPaymentSchema,
            },
          },
          required: true,
        },
      },
      responses: {
        201: {
          description: 'Top-up payment created',
          content: {
            'application/json': {
              schema: z.object({
                success: z.literal(true),
                data: z.object({
                  paymentId: z.string(),
                  status: z.string(),
                  amount: z.number(),
                  paymentUrl: z.string(),
                  signature: z.string(),
                }),
                timestamp: z.string(),
                requestId: z.string().optional(),
              }),
            },
          },
        },
      },
    }),
    controller.createTopup
  );

  router.openapi(
    createRoute({
      method: 'post',
      path: '/payment/order',
      summary: 'Create payment for order',
      tags: ['Payment'],
      request: {
        body: {
          content: {
            'application/json': {
              schema: createOrderPaymentSchema,
            },
          },
          required: true,
        },
      },
      responses: {
        201: {
          description: 'Order payment created',
          content: {
            'application/json': {
              schema: z.object({
                success: z.literal(true),
                data: z.object({
                  paymentId: z.string(),
                  status: z.string(),
                  amount: z.number(),
                  paymentUrl: z.string(),
                  signature: z.string(),
                }),
                timestamp: z.string(),
                requestId: z.string().optional(),
              }),
            },
          },
        },
      },
    }),
    controller.createOrderPayment
  );

  router.openapi(
    createRoute({
      method: 'post',
      path: '/node/webhook/payment',
      summary: 'Receive payment webhook (mock gateway)',
      tags: ['Payment'],
      request: {
        headers: z.object({
          'x-signature': z.string().describe('HMAC SHA256 signature from mock gateway'),
        }),
        body: {
          content: {
            'application/json': {
              schema: z.object({
                externalId: z.string(),
                status: paymentStatusEnum,
                amount: z.number(),
                paymentType: z.enum(['TOPUP', 'ORDER']).optional(),
                eventTime: z.string(),
              }),
            },
          },
        },
      },
      responses: {
        200: {
          description: 'Webhook processed',
          content: {
            'application/json': {
              schema: z.object({
                success: z.literal(true),
                data: z.object({
                  status: paymentStatusEnum,
                  paymentId: z.string(),
                  balance: z.number().optional(),
                }),
                timestamp: z.string(),
                requestId: z.string().optional(),
              }),
            },
          },
        },
      },
    }),
    controller.handleWebhook
  );

  router.openapi(
    createRoute({
      method: 'post',
      path: '/mock/payment/complete',
      summary: 'Trigger mock payment gateway (dev only)',
      description: 'Simulate gateway callback without leaving the app.',
      tags: ['Payment'],
      request: {
        headers: z.object({
          'x-mock-gateway-secret': z.string().describe('Secret to authorize mock gateway action'),
        }),
        body: {
          content: {
            'application/json': {
              schema: z.object({
                externalId: z.string(),
                status: paymentStatusEnum,
              }),
            },
          },
        },
      },
      responses: {
        200: {
          description: 'Mock gateway triggered',
          content: {
            'application/json': {
              schema: z.object({
                success: z.literal(true),
                data: z.object({
                  status: paymentStatusEnum,
                  paymentId: z.string(),
                  balance: z.number().optional(),
                }),
                timestamp: z.string(),
                requestId: z.string().optional(),
              }),
            },
          },
        },
      },
    }),
    controller.triggerMockGateway
  );

  return router;
}
