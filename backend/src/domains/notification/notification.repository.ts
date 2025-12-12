import { query, queryOne } from '@/config/db';

export class NotificationRepository {
  async saveSubscription(data: {
    userId: number;
    endpoint: string;
    p256dhKey: string;
    authKey: string;
  }) {
    const existing = await queryOne(
      `SELECT * FROM push_subscriptions WHERE user_id = $1 AND endpoint = $2`,
      [data.userId, data.endpoint]
    );

    if (existing) {
      const result = await queryOne(
        `UPDATE push_subscriptions 
         SET p256dh_key = $1, auth_key = $2 
         WHERE user_id = $3 AND endpoint = $4
         RETURNING *`,
        [data.p256dhKey, data.authKey, data.userId, data.endpoint]
      );
      return result;
    } else {
      // Insert new subscription
      const result = await queryOne(
        `INSERT INTO push_subscriptions (user_id, endpoint, p256dh_key, auth_key)
         VALUES ($1, $2, $3, $4)
         RETURNING *`,
        [data.userId, data.endpoint, data.p256dhKey, data.authKey]
      );
      return result;
    }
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

  /**
   * Get user's notification preferences (user settings only)
   * Returns what notifications the user wants to receive
   * Does NOT include admin feature flags
   */
  async getUserPreferences(userId: number) {
    const result = await queryOne(
      'SELECT * FROM push_preferences WHERE user_id = $1',
      [userId]
    );
    return result;
  }

  /**
   * Get admin feature flags for a user
   * Returns what features are enabled/disabled globally by admin
   * Does NOT include user notification preferences
   */
  async getUserFeatureAccess(userId: number) {
    const result = await query(
      'SELECT feature_name, is_enabled, reason FROM user_feature_access WHERE user_id = $1',
      [userId]
    );
    return result;
  }

  async getGlobalFeatureAccess() {
    console.log('[NotificationRepo] getGlobalFeatureAccess - Querying database...');
    const result = await query(
      'SELECT feature_name, is_enabled, reason FROM user_feature_access WHERE user_id IS NULL',
      []
    );
    console.log('[NotificationRepo] getGlobalFeatureAccess - Query result:', JSON.stringify(result));
    return result;
  }


  async getCombinedFeatureAccess(userId: number) {
    const result = await query(
      `SELECT feature_name, is_enabled, reason
       FROM user_feature_access
       WHERE user_id IS NULL OR user_id = $1
       ORDER BY user_id NULLS FIRST`,
      [userId]
    );
    return result;
  }

  async getEffectivePreferences(userId: number) {
    // Get user preferences
    const prefs = await this.getUserPreferences(userId);

    // Get admin feature access flags
    const featureAccess = await this.getUserFeatureAccess(userId);

    // Create a map of feature access
    const featureMap: { [key: string]: boolean } = {};
    featureAccess.forEach((row: any) => {
      featureMap[row.feature_name] = row.is_enabled;
    });

    // Default to user preferences
    const effective = {
      chat_enabled: prefs?.chat_enabled ?? true,
      auction_enabled: prefs?.auction_enabled ?? true,
      order_enabled: prefs?.order_enabled ?? true,
      checkout_enabled: true // Default for checkout feature
    };

    // Admin overrides: if admin disabled a feature, override user preference
    if (featureMap.chat_enabled !== undefined) {
      effective.chat_enabled = featureMap.chat_enabled && effective.chat_enabled;
    }
    if (featureMap.auction_enabled !== undefined) {
      effective.auction_enabled = featureMap.auction_enabled && effective.auction_enabled;
    }
    // checkout_enabled affects order notifications (no orders if checkout disabled)
    if (featureMap.checkout_enabled !== undefined) {
      effective.checkout_enabled = featureMap.checkout_enabled;
      // If checkout is disabled by admin, disable order notifications too
      if (!featureMap.checkout_enabled) {
        effective.order_enabled = false;
      }
    }

    return effective;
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