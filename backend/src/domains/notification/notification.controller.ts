import { NotificationService } from './notification.service';
import { NotificationRepository } from './notification.repository';
import { createSuccessResponse, createErrorResponse } from '@/core/responses';
import { env } from '@/config/env';
import type { SubscribeRequest, UpdatePreferencesRequest } from './notification.type';

export class NotificationController {
  private notificationService: NotificationService;
  private notificationRepository: NotificationRepository;

  constructor() {
    this.notificationRepository = new NotificationRepository();
    this.notificationService = new NotificationService(this.notificationRepository);
  }

  subscribe = async (c: any) => {
    try {
      const user = c.get('user');
      if (!user) {
        return c.json(createErrorResponse('Unauthorized', c.get('requestId')), 401);
      }

      const { endpoint, keys }: SubscribeRequest = await c.req.json();

      await this.notificationRepository.saveSubscription({
        userId: user.id,
        endpoint,
        p256dhKey: keys.p256dh,
        authKey: keys.auth,
      });

      return c.json(createSuccessResponse({
        message: 'Subscription saved successfully',
      }, c.get('requestId')));

    } catch (error) {
      console.error('Subscribe error:', error);
      return c.json(createErrorResponse('Failed to save subscription', c.get('requestId')), 500);
    }
  };

  unsubscribe = async (c: any) => {
    try {
      const user = c.get('user');
      if (!user) {
        return c.json(createErrorResponse('Unauthorized', c.get('requestId')), 401);
      }

      const { endpoint } = await c.req.json();

      const subscriptions = await this.notificationRepository.getSubscriptionsByUserId(user.id);
      const subscription = subscriptions.find((sub: any) => sub.endpoint === endpoint);

      if (subscription) {
        await this.notificationRepository.removeSubscription(subscription.subscription_id);
      }

      return c.json(createSuccessResponse({
        message: 'Unsubscribed successfully',
      }, c.get('requestId')));

    } catch (error) {
      console.error('Unsubscribe error:', error);
      return c.json(createErrorResponse('Failed to unsubscribe', c.get('requestId')), 500);
    }
  };

  getPreferences = async (c: any) => {
    try {
      const user = c.get('user');
      if (!user) {
        return c.json(createErrorResponse('Unauthorized', c.get('requestId')), 401);
      }

      const preferences = await this.notificationRepository.getUserPreferences(user.id);

      if (!preferences) {
        return c.json(createSuccessResponse({
          chatEnabled: true,
          auctionEnabled: true,
          orderEnabled: true,
        }, c.get('requestId')));
      }

      return c.json(createSuccessResponse({
        chatEnabled: preferences.chat_enabled,
        auctionEnabled: preferences.auction_enabled,
        orderEnabled: preferences.order_enabled,
      }, c.get('requestId')));

    } catch (error) {
      console.error('Get preferences error:', error);
      return c.json(createErrorResponse('Failed to get preferences', c.get('requestId')), 500);
    }
  };

  updatePreferences = async (c: any) => {
    try {
      const user = c.get('user');
      if (!user) {
        return c.json(createErrorResponse('Unauthorized', c.get('requestId')), 401);
      }

      const preferences: UpdatePreferencesRequest = await c.req.json();

      const currentPreferences = await this.notificationRepository.getUserPreferences(user.id);

      const updatedPreferences = await this.notificationRepository.updatePreferences(user.id, {
        chatEnabled: preferences.chatEnabled ?? currentPreferences?.chat_enabled ?? true,
        auctionEnabled: preferences.auctionEnabled ?? currentPreferences?.auction_enabled ?? true,
        orderEnabled: preferences.orderEnabled ?? currentPreferences?.order_enabled ?? true,
      });

      return c.json(createSuccessResponse({
        message: 'Preferences updated successfully',
        preferences: {
          chatEnabled: updatedPreferences.chat_enabled,
          auctionEnabled: updatedPreferences.auction_enabled,
          orderEnabled: updatedPreferences.order_enabled,
        },
      }, c.get('requestId')));

    } catch (error) {
      console.error('Update preferences error:', error);
      return c.json(createErrorResponse('Failed to update preferences', c.get('requestId')), 500);
    }
  };

  getVapidPublicKey = async (c: any) => {
    try {
      return c.json(createSuccessResponse({
        publicKey: env.VAPID_PUBLIC_KEY,
      }, c.get('requestId')));

    } catch (error) {
      console.error('Get VAPID public key error:', error);
      return c.json(createErrorResponse('Failed to get VAPID public key', c.get('requestId')), 500);
    }
  };
}
