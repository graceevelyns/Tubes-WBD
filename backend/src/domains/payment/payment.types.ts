import { z } from '@hono/zod-openapi';

export const paymentStatusEnum = z.enum(['pending', 'success', 'failed', 'expired']);
export type PaymentStatus = z.infer<typeof paymentStatusEnum>;

export const paymentTypeEnum = z.enum(['TOPUP', 'ORDER']);
export type PaymentType = z.infer<typeof paymentTypeEnum>;

export type PaymentTransaction = {
  payment_id: number;
  external_id: string;
  user_id: number;
  order_id: number | null;
  payment_type: PaymentType;
  amount: number;
  status: PaymentStatus;
  provider: string;
  signature: string;
  payment_url: string | null;
  raw_payload: any;
  paid_at: string | null;
  created_at: string;
  updated_at: string;
};

export const createTopupPaymentSchema = z.object({
  amount: z.number().int().positive().min(1000).openapi({ example: 50000 }),
  description: z.string().max(255).optional(),
});

export const createOrderPaymentSchema = z.object({
  orderId: z.number().int().positive().openapi({ example: 123 }),
});

export const mockGatewayUpdateSchema = z.object({
  externalId: z.string().min(8),
  status: paymentStatusEnum,
});

export type MockWebhookPayload = {
  externalId: string;
  status: PaymentStatus;
  amount: number;
  paymentType?: PaymentType;
  eventTime: string;
};
