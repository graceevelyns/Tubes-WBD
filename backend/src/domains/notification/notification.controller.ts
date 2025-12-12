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

      return c.json(createSuccessResponse({
        chatEnabled: preferences?.chat_enabled ?? true,
        auctionEnabled: preferences?.auction_enabled ?? true,
        orderEnabled: preferences?.order_enabled ?? true,
      }, c.get('requestId')));

    } catch (error) {
      console.error('Get preferences error:', error);
      return c.json(createErrorResponse('Failed to get preferences', c.get('requestId')), 500);
    }
  };


  getFeatureAccess = async (c: any) => {
    try {
      const user = c.get('user');
      if (!user) {
        return c.json(createErrorResponse('Unauthorized', c.get('requestId')), 401);
      }

      const featureAccess = await this.notificationRepository.getCombinedFeatureAccess(user.id);

      const features: { [key: string]: boolean | string | null } = {
        chatEnabled: true,
        chatReason: null,
        auctionEnabled: true,
        auctionReason: null,
        checkoutEnabled: true,
        checkoutReason: null,
      };

      const featureMap = new Map<string, { enabled: boolean; reason: string | null }>();

      featureAccess.forEach((row: any) => {
        featureMap.set(row.feature_name, {
          enabled: row.is_enabled,
          reason: row.reason
        });
      });

      if (featureMap.has('chat_enabled')) {
        const chatFlag = featureMap.get('chat_enabled')!;
        features.chatEnabled = chatFlag.enabled;
        features.chatReason = chatFlag.reason;
      }
      if (featureMap.has('auction_enabled')) {
        const auctionFlag = featureMap.get('auction_enabled')!;
        features.auctionEnabled = auctionFlag.enabled;
        features.auctionReason = auctionFlag.reason;
      }
      if (featureMap.has('checkout_enabled')) {
        const checkoutFlag = featureMap.get('checkout_enabled')!;
        features.checkoutEnabled = checkoutFlag.enabled;
        features.checkoutReason = checkoutFlag.reason;
      }

      return c.json(createSuccessResponse(features, c.get('requestId')));

    } catch (error) {
      console.error('Get feature access error:', error);
      return c.json(createErrorResponse('Failed to get feature access', c.get('requestId')), 500);
    }
  };

  getGlobalFeatureAccess = async (c: any) => {
    try {
      console.log('[NotificationController] getGlobalFeatureAccess - START');
      
      const userIdParam = c.req.query('userId');
      const userId = userIdParam ? parseInt(userIdParam, 10) : null;
      
      console.log('[NotificationController] getGlobalFeatureAccess - userId from query:', userId);
      
      let featureAccess;
      if (userId && !isNaN(userId)) {
        console.log('[NotificationController] getGlobalFeatureAccess - Fetching combined access for user:', userId);
        featureAccess = await this.notificationRepository.getCombinedFeatureAccess(userId);
      } else {
        console.log('[NotificationController] getGlobalFeatureAccess - Fetching global access only');
        featureAccess = await this.notificationRepository.getGlobalFeatureAccess();
      }
      
      console.log('[NotificationController] getGlobalFeatureAccess - DB result:', JSON.stringify(featureAccess));

      const features: { [key: string]: boolean | string | null } = {
        chatEnabled: true,
        chatReason: null,
        auctionEnabled: true,
        auctionReason: null,
        checkoutEnabled: true,
        checkoutReason: null,
      };

      console.log('[NotificationController] getGlobalFeatureAccess - Default features:', JSON.stringify(features));

      // Process results - user-specific overrides global (ORDER BY ensures this)
      const featureMap = new Map<string, { enabled: boolean; reason: string | null }>();
      
      featureAccess.forEach((row: any) => {
        console.log('[NotificationController] getGlobalFeatureAccess - Processing row:', JSON.stringify(row));
        featureMap.set(row.feature_name, {
          enabled: row.is_enabled,
          reason: row.reason
        });
      });

      // Apply the flags from map
      if (featureMap.has('chat_enabled')) {
        const chatFlag = featureMap.get('chat_enabled')!;
        features.chatEnabled = chatFlag.enabled;
        features.chatReason = chatFlag.reason;
      }
      if (featureMap.has('auction_enabled')) {
        const auctionFlag = featureMap.get('auction_enabled')!;
        features.auctionEnabled = auctionFlag.enabled;
        features.auctionReason = auctionFlag.reason;
      }
      if (featureMap.has('checkout_enabled')) {
        const checkoutFlag = featureMap.get('checkout_enabled')!;
        features.checkoutEnabled = checkoutFlag.enabled;
        features.checkoutReason = checkoutFlag.reason;
      }

      console.log('[NotificationController] getGlobalFeatureAccess - Final features:', JSON.stringify(features));
      const response = createSuccessResponse(features, c.get('requestId'));
      console.log('[NotificationController] getGlobalFeatureAccess - Response:', JSON.stringify(response));
      return c.json(response);

    } catch (error) {
      console.error('[NotificationController] Get global feature access error:', error);
      return c.json(createErrorResponse('Failed to get feature access', c.get('requestId')), 500);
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

  // Internal endpoints for triggering notifications from PHP
  triggerOrderNotification = async (c: any) => {
    try {
      const { userId, orderId, message } = await c.req.json();

      if (!userId || !orderId || !message) {
        return c.json(createErrorResponse('Missing required fields', c.get('requestId')), 400);
      }

      await this.notificationService.sendOrderNotification(userId, {
        orderId,
        message,
      });

      return c.json(createSuccessResponse({
        message: 'Order notification sent',
      }, c.get('requestId')));

    } catch (error) {
      console.error('Trigger order notification error:', error);
      return c.json(createErrorResponse('Failed to send notification', c.get('requestId')), 500);
    }
  };

  triggerChatNotification = async (c: any) => {
    try {
      const { userId, chatRoomId, content } = await c.req.json();

      if (!userId || !chatRoomId || !content) {
        return c.json(createErrorResponse('Missing required fields', c.get('requestId')), 400);
      }

      await this.notificationService.sendChatNotification(userId, {
        chatRoomId,
        content,
      });

      return c.json(createSuccessResponse({
        message: 'Chat notification sent',
      }, c.get('requestId')));

    } catch (error) {
      console.error('Trigger chat notification error:', error);
      return c.json(createErrorResponse('Failed to send notification', c.get('requestId')), 500);
    }
  };

  triggerAuctionNotification = async (c: any) => {
    try {
      const { userId, auctionId, message } = await c.req.json();

      if (!userId || !auctionId || !message) {
        return c.json(createErrorResponse('Missing required fields', c.get('requestId')), 400);
      }

      await this.notificationService.sendAuctionNotification(userId, {
        auctionId,
        message,
      });

      return c.json(createSuccessResponse({
        message: 'Auction notification sent',
      }, c.get('requestId')));

    } catch (error) {
      console.error('Trigger auction notification error:', error);
      return c.json(createErrorResponse('Failed to send notification', c.get('requestId')), 500);
    }
  };
}
