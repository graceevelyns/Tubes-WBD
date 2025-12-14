import { nodeApiClient } from './apiClient';
import { MockGatewayRequest, PaymentIntent, PaymentResult, PaymentStatus } from '@/types/payment';

const mockGatewaySecret = import.meta.env.VITE_MOCK_GATEWAY_SECRET || 'mock-gateway-secret';

export const paymentService = {
  createTopup: async (amount: number, description?: string): Promise<PaymentIntent> => {
    const response = await nodeApiClient.post('/payment/topup', { amount, description });
    return response.data;
  },

  createOrderPayment: async (orderId: number): Promise<PaymentIntent> => {
    const response = await nodeApiClient.post('/payment/order', { orderId });
    return response.data;
  },

  triggerMockGateway: async (payload: MockGatewayRequest): Promise<PaymentResult> => {
    const response = await nodeApiClient.post('/mock/payment/complete', payload, {
      headers: {
        'x-mock-gateway-secret': mockGatewaySecret,
      },
    });
    return response.data;
  },
};
