export type PaymentStatus = 'pending' | 'success' | 'failed' | 'expired';
export type PaymentType = 'TOPUP' | 'ORDER';

export interface PaymentIntent {
  paymentId: string;
  status: PaymentStatus;
  amount: number;
  paymentUrl: string;
  signature: string;
}

export interface PaymentResult {
  paymentId: string;
  status: PaymentStatus;
  balance?: number;
}

export interface MockGatewayRequest {
  externalId: string;
  status: PaymentStatus;
}
