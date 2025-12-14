import { Pool, PoolClient } from 'pg';
import { PaymentStatus, PaymentTransaction, PaymentType } from './payment.types';

export class PaymentRepository {
  constructor(private db: Pool) {}

  async createTransaction(params: {
    externalId: string;
    userId: number;
    amount: number;
    paymentType: PaymentType;
    orderId?: number | null;
    signature: string;
    paymentUrl: string;
  }): Promise<PaymentTransaction> {
    const result = await this.db.query<PaymentTransaction>(
      `INSERT INTO payment_transactions (
        external_id, user_id, amount, payment_type, order_id, status, provider, signature, payment_url, created_at, updated_at
      ) VALUES ($1, $2, $3, $4, $5, 'pending', 'MOCKPAY', $6, $7, NOW(), NOW())
      RETURNING *`,
      [
        params.externalId,
        params.userId,
        params.amount,
        params.paymentType,
        params.orderId || null,
        params.signature,
        params.paymentUrl,
      ]
    );

    return result.rows[0];
  }

  async findByExternalId(
    externalId: string,
    opts?: { forUpdate?: boolean; client?: Pool | PoolClient }
  ): Promise<PaymentTransaction | null> {
    const lockClause = opts?.forUpdate ? 'FOR UPDATE' : '';
    const executor = opts?.client || this.db;

    const result = await executor.query<PaymentTransaction>(
      `SELECT * FROM payment_transactions WHERE external_id = $1 ${lockClause}`,
      [externalId]
    );
    return result.rows[0] || null;
  }

  async findActiveOrderPayment(orderId: number): Promise<PaymentTransaction | null> {
    const result = await this.db.query<PaymentTransaction>(
      `SELECT * FROM payment_transactions 
       WHERE order_id = $1 
       AND payment_type = 'ORDER' 
       AND status = 'pending'
       ORDER BY created_at DESC
       LIMIT 1`,
      [orderId]
    );
    return result.rows[0] || null;
  }

  async updateStatus(client: PoolClient, externalId: string, status: PaymentStatus, rawPayload: any) {
    const result = await client.query<PaymentTransaction>(
      `UPDATE payment_transactions
       SET status = $2::varchar,
           raw_payload = $3,
           paid_at = CASE WHEN $2::varchar = 'success' THEN NOW() ELSE paid_at END,
           updated_at = NOW()
       WHERE external_id = $1
       RETURNING *`,
      [externalId, status as string, rawPayload]
    );
    return result.rows[0];
  }

  async incrementBalance(client: PoolClient, userId: number, amount: number): Promise<number> {
    const result = await client.query<{ balance: number }>(
      `UPDATE users
       SET balance = balance + $2,
           updated_at = NOW()
       WHERE user_id = $1
       RETURNING balance`,
      [userId, amount]
    );
    return result.rows[0]?.balance ?? 0;
  }

  async updateOrderStatus(client: PoolClient, orderId: number, status: 'approved' | 'rejected', reason?: string) {
    await client.query(
      `UPDATE "order"
       SET status = $2,
           reject_reason = CASE WHEN $2 = 'rejected' THEN COALESCE($3, reject_reason) ELSE reject_reason END,
           confirmed_at = CASE WHEN $2 = 'approved' THEN COALESCE(confirmed_at, NOW()) ELSE confirmed_at END
       WHERE order_id = $1`,
      [orderId, status, reason || null]
    );
  }

  async getOrderInfo(orderId: number) {
    const result = await this.db.query<{
      order_id: number;
      buyer_id: number;
      total_price: number;
      status: string;
      store_id: number;
      is_deleted: boolean;
    }>(
      `SELECT order_id, buyer_id, total_price, status, store_id, is_deleted
       FROM "order"
       WHERE order_id = $1`,
      [orderId]
    );
    return result.rows[0] || null;
  }
}
