import { z } from 'zod';

export const subscribeSchema = z.object({
  endpoint: z.string().url('Invalid endpoint URL'),
  keys: z.object({
    p256dh: z.string().min(1, 'p256dh key is required'),
    auth: z.string().min(1, 'auth key is required'),
  }),
});

export const updatePreferencesSchema = z.object({
  chatEnabled: z.boolean().optional(),
  auctionEnabled: z.boolean().optional(),
  orderEnabled: z.boolean().optional(),
});

export type SubscribeRequest = z.infer<typeof subscribeSchema>;
export type UpdatePreferencesRequest = z.infer<typeof updatePreferencesSchema>;

export interface PushSubscription {
  subscription_id: number;
  user_id: number;
  endpoint: string;
  p256dh_key: string;
  auth_key: string;
  created_at: Date;
}

export interface PushPreferences {
  preference_id: number;
  user_id: number;
  chat_enabled: boolean;
  auction_enabled: boolean;
  order_enabled: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface NotificationPayload {
  title: string;
  body: string;
  icon?: string;
  badge?: string;
  data?: any;
}
