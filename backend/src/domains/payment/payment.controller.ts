import { AppError } from '@/core/error';
import { createErrorResponse, createSuccessResponse } from '@/core/responses';
import { createDatabasePool } from '@/config/db';
import {
  createOrderPaymentSchema,
  createTopupPaymentSchema,
  mockGatewayUpdateSchema,
} from './payment.types';
import { PaymentService } from './payment.service';
import { env } from '@/config/env';

export class PaymentController {
  private paymentService: PaymentService;

  constructor() {
    this.paymentService = new PaymentService(createDatabasePool());
  }

  createTopup = async (c: any) => {
    try {
      const user = c.get('user');
      if (!user) {
        return c.json(createErrorResponse('Unauthorized', 'AUTH_REQUIRED'), 401);
      }

      const body = await c.req.json();
      const payload = createTopupPaymentSchema.parse(body);

      const result = await this.paymentService.createTopupPayment(
        user.id,
        payload.amount,
        payload.description
      );

      return c.json(createSuccessResponse({
        paymentId: result.transaction.external_id,
        status: result.transaction.status,
        amount: result.transaction.amount,
        paymentUrl: result.paymentUrl,
        signature: result.signature,
      }, c.get('requestId')), 201);
    } catch (error: any) {
      console.error('Create topup error:', error);
      if (error.name === 'ZodError') {
        return c.json(createErrorResponse('Invalid payload', 'VALIDATION_ERROR', error.issues, c.get('requestId')), 400);
      }
      if (error instanceof AppError) {
        return c.json(createErrorResponse(error.message, error.code, null, c.get('requestId')), error.statusCode);
      }
      return c.json(createErrorResponse('Failed to create top-up payment', 'PAYMENT_CREATE_ERROR', error.message, c.get('requestId')), 500);
    }
  };

  createOrderPayment = async (c: any) => {
    try {
      const user = c.get('user');
      if (!user) {
        return c.json(createErrorResponse('Unauthorized', 'AUTH_REQUIRED'), 401);
      }

      const body = await c.req.json();
      const payload = createOrderPaymentSchema.parse(body);

      const result = await this.paymentService.createOrderPayment(user.id, payload.orderId);

      return c.json(createSuccessResponse({
        paymentId: result.transaction.external_id,
        status: result.transaction.status,
        amount: result.transaction.amount,
        paymentUrl: result.paymentUrl,
        signature: result.signature,
      }, c.get('requestId')), 201);
    } catch (error: any) {
      console.error('Create order payment error:', error);
      if (error.name === 'ZodError') {
        return c.json(createErrorResponse('Invalid payload', 'VALIDATION_ERROR', error.issues, c.get('requestId')), 400);
      }
      if (error instanceof AppError) {
        return c.json(createErrorResponse(error.message, error.code, null, c.get('requestId')), error.statusCode);
      }
      return c.json(createErrorResponse('Failed to create order payment', 'PAYMENT_CREATE_ERROR', error.message, c.get('requestId')), 500);
    }
  };

  handleWebhook = async (c: any) => {
    try {
      const payload = await c.req.json();
      const signature = c.req.header('x-signature') || '';
      const result = await this.paymentService.handleWebhook(payload, signature);

      return c.json(createSuccessResponse({
        status: result.payment.status,
        paymentId: result.payment.external_id,
        balance: result.balance,
      }, c.get('requestId')));
    } catch (error: any) {
      console.error('Webhook handling error:', error);
      if (error instanceof AppError) {
        return c.json(createErrorResponse(error.message, error.code, null, c.get('requestId')), error.statusCode);
      }
      return c.json(createErrorResponse('Invalid webhook payload', 'WEBHOOK_ERROR', error.message, c.get('requestId')), 400);
    }
  };

  triggerMockGateway = async (c: any) => {
    try {
      const secretHeader = c.req.header('x-mock-gateway-secret');
      if (!secretHeader || secretHeader !== (env.MOCK_PAYMENT_GATEWAY_SECRET || env.PAYMENT_WEBHOOK_SECRET)) {
        return c.json(createErrorResponse('Forbidden', 'FORBIDDEN', null, c.get('requestId')), 403);
      }

      const body = await c.req.json();
      const payload = mockGatewayUpdateSchema.parse(body);

      const result = await this.paymentService.triggerMockGateway(payload.externalId, payload.status);

      return c.json(createSuccessResponse({
        paymentId: result.payment.external_id,
        status: result.payment.status,
        balance: result.balance,
      }, c.get('requestId')));
    } catch (error: any) {
      console.error('Mock gateway trigger error:', error);
      if (error.name === 'ZodError') {
        return c.json(createErrorResponse('Invalid payload', 'VALIDATION_ERROR', error.issues, c.get('requestId')), 400);
      }
      if (error instanceof AppError) {
        return c.json(createErrorResponse(error.message, error.code, null, c.get('requestId')), error.statusCode);
      }
      return c.json(createErrorResponse('Failed to trigger mock gateway', 'MOCK_GATEWAY_ERROR', error.message, c.get('requestId')), 400);
    }
  };
}
