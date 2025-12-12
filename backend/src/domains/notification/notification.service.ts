import webpush from 'web-push';
import { env } from '@/config/env';
import { NotificationRepository } from './notification.repository';
import type { NotificationPayload } from './notification.type';

webpush.setVapidDetails(
  env.VAPID_SUBJECT as string,
  env.VAPID_PUBLIC_KEY as string,
  env.VAPID_PRIVATE_KEY as string
);

export class NotificationService {
  private notificationRepository: NotificationRepository;

  constructor(notificationRepository: NotificationRepository) {
    this.notificationRepository = notificationRepository;
  }

  async sendToUser(userId: number, payload: NotificationPayload) {
    try {
      const subscriptions = await this.notificationRepository.getSubscriptionsByUserId(userId);

      if (!subscriptions || subscriptions.length === 0) {
        console.log(`No subscriptions found for user ${userId}`);
        return;
      }

      const notificationPayload = JSON.stringify(payload);
      const sendPromises = subscriptions.map(async (sub: any) => {
        try {
          await webpush.sendNotification(
            {
              endpoint: sub.endpoint,
              keys: {
                p256dh: sub.p256dh_key,
                auth: sub.auth_key,
              },
            },
            notificationPayload
          );
        } catch (error: any) {
          if (error.statusCode === 410) {
            await this.notificationRepository.removeSubscription(sub.subscription_id);
          }
          console.error('Push notification error:', error);
        }
      });

      await Promise.allSettled(sendPromises);
    } catch (error) {
      console.error('Error sending notification to user:', error);
      throw error;
    }
  }

  async sendChatNotification(userId: number, message: any) {
    try {
      // Check both user preferences AND admin feature access
      const preferences = await this.notificationRepository.getEffectivePreferences(userId);

      if (!preferences.chat_enabled) {
        console.log(`Chat notifications disabled for user ${userId} (user preference or admin restriction)`);
        return;
      }

      await this.sendToUser(userId, {
        title: 'Pesan Baru',
        body: message.content,
        icon: '/icons/chat-icon.png',
        data: {
          type: 'chat',
          chatRoomId: message.chatRoomId,
        },
      });
    } catch (error) {
      console.error('Error sending chat notification:', error);
    }
  }

  async sendAuctionNotification(userId: number, auctionData: any) {
    try {
      // Check both user preferences AND admin feature access
      const preferences = await this.notificationRepository.getEffectivePreferences(userId);

      if (!preferences.auction_enabled) {
        console.log(`Auction notifications disabled for user ${userId} (user preference or admin restriction)`);
        return;
      }

      await this.sendToUser(userId, {
        title: 'Update Lelang',
        body: auctionData.message,
        icon: '/icons/auction-icon.png',
        data: {
          type: 'auction',
          auctionId: auctionData.auctionId,
        },
      });
    } catch (error) {
      console.error('Error sending auction notification:', error);
    }
  }

  async sendOrderNotification(userId: number, orderData: any) {
    try {
      console.log(`[NotificationService] Sending order notification to user ${userId}:`, orderData);

      const preferences = await this.notificationRepository.getEffectivePreferences(userId);
      console.log(`[NotificationService] User ${userId} preferences:`, preferences);

      if (!preferences.order_enabled) {
        console.log(`Order notifications disabled for user ${userId} (user preference or admin restriction)`);
        return;
      }

      console.log(`[NotificationService] Sending push notification to user ${userId}`);
      await this.sendToUser(userId, {
        title: 'Update Pesanan',
        body: orderData.message,
        icon: '/icons/order-icon.png',
        data: {
          type: 'order',
          orderId: orderData.orderId,
        },
      });
      console.log(`[NotificationService] Order notification sent successfully to user ${userId}`);
    } catch (error) {
      console.error('Error sending order notification:', error);
    }
  }
}
