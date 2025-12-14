import { Pool } from 'pg';
import crypto from 'crypto';
import { env } from '@/config/env';
import { AppError } from '@/core/error';
import { PaymentRepository } from './payment.repository';
import {
  MockWebhookPayload,
  PaymentStatus,
  PaymentTransaction,
  PaymentType,
} from './payment.types';
import { NotificationService } from '../notification/notification.service';
import { NotificationRepository } from '../notification/notification.repository';

export class PaymentService {
  private repo: PaymentRepository;
  private notificationService: NotificationService;

  constructor(private db: Pool) {
    this.repo = new PaymentRepository(db);
    this.notificationService = new NotificationService(new NotificationRepository());
  }

  private formatCurrency(amount: number) {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0,
    }).format(amount);
  }

  private generateExternalId(prefix: PaymentType) {
    const random = Math.floor(Math.random() * 10000);
    return `PAY-${prefix}-${Date.now()}-${random}`;
  }

  private signPayload(payload: unknown) {
    const secret = env.PAYMENT_WEBHOOK_SECRET || 'mock-secret';
    return crypto.createHmac('sha256', secret).update(JSON.stringify(payload)).digest('hex');
  }

  verifySignature(payload: unknown, signature: string) {
    const expected = this.signPayload(payload);
    const expectedBuffer = Buffer.from(expected);
    const providedBuffer = Buffer.from(signature || '', 'utf8');

    if (expectedBuffer.length !== providedBuffer.length) {
      return false;
    }

    return crypto.timingSafeEqual(expectedBuffer, providedBuffer);
  }

  async createTopupPayment(userId: number, amount: number, description?: string) {
    if (amount < 1000) {
      throw new AppError('Minimum top-up is 1000', 400);
    }

    const externalId = this.generateExternalId('TOPUP');
    const paymentUrl = `${env.MOCK_PAYMENT_BASE_URL || 'https://mock-gateway.local/pay'}/${externalId}`;
    const signature = this.signPayload({
      externalId,
      amount,
      paymentType: 'TOPUP' as PaymentType,
    });

    const transaction = await this.repo.createTransaction({
      externalId,
      userId,
      amount,
      paymentType: 'TOPUP',
      orderId: null,
      signature,
      paymentUrl,
    });

    return {
      transaction,
      paymentUrl,
      description,
      signature,
    };
  }

  async createOrderPayment(userId: number, orderId: number) {
    const order = await this.repo.getOrderInfo(orderId);

    if (!order || order.is_deleted) {
      throw new AppError('Order not found', 404);
    }

    if (order.buyer_id !== userId) {
      throw new AppError('You do not own this order', 403);
    }

    if (order.status !== 'waiting_approval') {
      throw new AppError('Order is not payable in current status', 400);
    }

    const existingPayment = await this.repo.findActiveOrderPayment(orderId);
    if (existingPayment) {
      return {
        transaction: existingPayment,
        paymentUrl: existingPayment.payment_url,
        signature: existingPayment.signature,
      };
    }

    const externalId = this.generateExternalId('ORDER');
    const paymentUrl = `${env.MOCK_PAYMENT_BASE_URL || 'https://mock-gateway.local/pay'}/${externalId}`;
    const signature = this.signPayload({
      externalId,
      amount: order.total_price,
      paymentType: 'ORDER' as PaymentType,
      orderId,
    });

    const transaction = await this.repo.createTransaction({
      externalId,
      userId,
      amount: order.total_price,
      paymentType: 'ORDER',
      orderId,
      signature,
      paymentUrl,
    });

    return {
      transaction,
      paymentUrl,
      signature,
    };
  }

  async handleWebhook(payload: MockWebhookPayload, signature: string) {
    if (!signature) {
      throw new AppError('Missing signature header', 400);
    }

    if (!this.verifySignature(payload, signature)) {
      throw new AppError('Invalid webhook signature', 401);
    }

    const client = await this.db.connect();

    try {
      await client.query('BEGIN');

      const payment = await this.repo.findByExternalId(payload.externalId, {
        forUpdate: true,
        client,
      });

      if (!payment) {
        throw new AppError('Payment not found', 404);
      }

      if (payload.amount !== payment.amount) {
        throw new AppError('Amount mismatch', 400);
      }

      if (payload.paymentType && payload.paymentType !== payment.payment_type) {
        throw new AppError('Payment type mismatch', 400);
      }

      if (['success', 'failed', 'expired'].includes(payment.status)) {
        await client.query('ROLLBACK');
        return { payment };
      }

      const updatedPayment = await this.repo.updateStatus(
        client,
        payload.externalId,
        payload.status,
        payload
      );

      let newBalance: number | null = null;

      if (payload.status === 'success') {
        if (payment.payment_type === 'TOPUP') {
          newBalance = await this.repo.incrementBalance(client, payment.user_id, payment.amount);
        } else if (payment.payment_type === 'ORDER' && payment.order_id) {
          await this.repo.updateOrderStatus(client, payment.order_id, 'approved');
        }
      } else if ((payload.status === 'failed' || payload.status === 'expired') && payment.order_id) {
        await this.repo.updateOrderStatus(
          client,
          payment.order_id,
          'rejected',
          payload.status === 'expired' ? 'Payment expired' : 'Payment failed'
        );
      }

      await client.query('COMMIT');

      await this.notifyUser(updatedPayment, payload.status, newBalance || undefined);

      return { payment: updatedPayment, balance: newBalance ?? undefined };
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async triggerMockGateway(externalId: string, status: PaymentStatus) {
    const payment = await this.repo.findByExternalId(externalId);
    if (!payment) {
      throw new AppError('Payment not found', 404);
    }

    const payload: MockWebhookPayload = {
      externalId,
      status,
      amount: payment.amount,
      paymentType: payment.payment_type,
      eventTime: new Date().toISOString(),
    };

    const signature = this.signPayload(payload);
    return this.handleWebhook(payload, signature);
  }

  private async notifyUser(
    payment: PaymentTransaction,
    status: PaymentStatus,
    balance?: number
  ) {
    try {
      const typeLabel = payment.payment_type === 'TOPUP' ? 'Top-up Saldo' : 'Pembayaran Pesanan';
      const title = status === 'success'
        ? `${typeLabel} Berhasil`
        : status === 'pending'
          ? `${typeLabel} Tertunda`
          : `${typeLabel} Gagal`;

      const messages: Record<PaymentStatus, string> = {
        success: payment.payment_type === 'TOPUP'
          ? `Top-up sebesar ${this.formatCurrency(payment.amount)} berhasil${balance !== undefined ? `. Saldo: ${this.formatCurrency(balance)}` : ''}`
          : `Pembayaran pesanan #${payment.order_id ?? ''} berhasil.`,
        pending: 'Pembayaran sedang diproses.',
        failed: 'Pembayaran gagal. Silakan coba lagi.',
        expired: 'Pembayaran kedaluwarsa. Silakan buat permintaan baru.',
      };

      await this.notificationService.sendToUser(payment.user_id, {
        title,
        body: messages[status],
        icon: '/icons/order-icon.png',
        data: {
          type: 'payment',
          paymentId: payment.external_id,
          status,
          orderId: payment.order_id,
        },
      });
    } catch (error) {
      console.error('Payment notification error:', error);
    }
  }
}
