import { query, queryOne } from '@/config/db';

export class NotificationRepository {
  async saveSubscription(data: {
    userId: number;
    endpoint: string;
    p256dhKey: string;
    authKey: string;
  }) {
    const result = await queryOne(
      `INSERT INTO push_subscriptions (user_id, endpoint, p256dh_key, auth_key)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (user_id, endpoint) DO UPDATE
       SET p256dh_key = $3, auth_key = $4
       RETURNING *`,
      [data.userId, data.endpoint, data.p256dhKey, data.authKey]
    );
    return result;
  }

  async getSubscriptionsByUserId(userId: number) {
    const result = await query(
      'SELECT * FROM push_subscriptions WHERE user_id = $1',
      [userId]
    );
    return result;
  }

  async removeSubscription(subscriptionId: number) {
    await query(
      'DELETE FROM push_subscriptions WHERE subscription_id = $1',
      [subscriptionId]
    );
  }

  async getUserPreferences(userId: number) {
    const result = await queryOne(
      'SELECT * FROM push_preferences WHERE user_id = $1',
      [userId]
    );
    return result;
  }

  async updatePreferences(userId: number, preferences: any) {
    const result = await queryOne(
      `UPDATE push_preferences
       SET chat_enabled = $2, auction_enabled = $3, order_enabled = $4
       WHERE user_id = $1
       RETURNING *`,
      [userId, preferences.chatEnabled, preferences.auctionEnabled, preferences.orderEnabled]
    );
    return result;
  }
}