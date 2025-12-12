
import { nodeApiClient } from './apiClient';

export interface SubscriptionKeys {
  p256dh: string;
  auth: string;
}

export interface SubscribeRequest {
  endpoint: string;
  keys: SubscriptionKeys;
}

export interface UnsubscribeRequest {
  endpoint: string;
}

export interface NotificationPreferences {
  auctionEnabled: boolean;
  chatEnabled: boolean;
  orderEnabled: boolean;
  checkoutEnabled?: boolean;
}

export interface FeatureAccess {
  chatEnabled: boolean;
  chatReason: string | null;
  auctionEnabled: boolean;
  auctionReason: string | null;
  checkoutEnabled: boolean;
  checkoutReason: string | null;
}

export interface UpdatePreferencesRequest {
  chatEnabled?: boolean;
  auctionEnabled?: boolean;
  orderEnabled?: boolean;
}

export interface VapidKeyResponse {
  publicKey: string;
}

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  requestId: string;
}

export interface ApiErrorResponse {
  success: boolean;
  error: string;
  requestId: string;
}

export class NotificationService {

  async getVapidPublicKey(): Promise<string> {
    const response = await nodeApiClient.get<VapidKeyResponse>(
      '/notifications/vapid-public-key'
    );
    console.log('[NotificationService] VAPID response:', response);
    console.log('[NotificationService] VAPID response.data:', response.data);
    
    if (!response.data?.publicKey) {
      throw new Error('Invalid VAPID key response format');
    }
    
    return response.data.publicKey;
  }

  async subscribe(subscription: SubscribeRequest): Promise<void> {
    await nodeApiClient.post<ApiResponse<{ message: string }>>(
      '/notifications/subscribe',
      subscription
    );
  }

  async unsubscribe(request: UnsubscribeRequest): Promise<void> {
    await nodeApiClient.post<ApiResponse<{ message: string }>>(
      '/notifications/unsubscribe',
      request
    );
  }

  async getPreferences(): Promise<NotificationPreferences> {
    const response = await nodeApiClient.get<NotificationPreferences>(
      '/notifications/preferences'
    );
    console.log('Fetched notification preferences:', response.data);
    return response.data;
  }

  async updatePreferences(preferences: UpdatePreferencesRequest): Promise<NotificationPreferences> {
    const response = await nodeApiClient.put<ApiResponse<{
      message: string;
      preferences: NotificationPreferences;
    }>>(
      '/notifications/preferences',
      preferences
    );
    return response.data.data.preferences;
  }
  async getFeatureAccess(): Promise<FeatureAccess> {
    const response = await nodeApiClient.get<FeatureAccess>(
      '/notifications/feature-access'
    );
    console.log('Fetched feature access:', response);
    return response.data;
  }

  async getGlobalFeatureAccess(): Promise<FeatureAccess> {
    const response = await nodeApiClient.get<FeatureAccess>(
      '/notifications/feature-access/public'
    );
    console.log('Fetched global feature access:', response);
    return response.data;
  }

  async getPublicFeatureAccess(userId?: number): Promise<FeatureAccess> {
    const response = await nodeApiClient.get<FeatureAccess>(
      '/notifications/feature-access/public',
      {
        params: userId ? { userId } : undefined
      }
    );
    console.log('Fetched public feature access:', response);
    return response.data;
  }

  static isSupported(): boolean {
    return (
      'serviceWorker' in navigator &&
      'PushManager' in window &&
      'Notification' in window
    );
  }

  static getPermission(): NotificationPermission {
    return Notification.permission;
  }

  static async requestPermission(): Promise<NotificationPermission> {
    if (!this.isSupported()) {
      throw new Error('Push notifications not supported in this browser');
    }
    return await Notification.requestPermission();
  }
}

export const notificationService = new NotificationService();
export default NotificationService;
