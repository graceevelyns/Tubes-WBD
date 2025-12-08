import { z } from 'zod';


export const messageTypeEnum = z.enum(['text', 'image', 'item_preview']);

export type MessageType = z.infer<typeof messageTypeEnum>;

export interface ChatRoom {
  store_id: number;
  buyer_id: number;
  last_message_at: Date | null;
  created_at: Date;
  updated_at: Date;
  is_deleted: boolean;
}

export interface ChatMessage {
  message_id: number;
  store_id: number;
  buyer_id: number;
  sender_id: number;
  message_type: MessageType;
  content: string;
  product_id: number | null;
  is_read: boolean;
  created_at: Date;
  is_deleted: boolean;
}

export interface ChatRoomWithDetails extends ChatRoom {
  partner_name: string;
  partner_image_path?: string;
  last_message_content: string | null;
  unread_count: number;
}

export interface ChatMessageWithProduct extends ChatMessage {
  product_name?: string;
  product_image?: string;
  product_price?: number;
}


export const createChatRoomSchema = z.object({
  store_id: z.number().int().positive().optional(),
  buyer_id: z.number().int().positive().optional(),
}).refine((data) => data.store_id || data.buyer_id, {
  message: "Either store_id (if buyer) or buyer_id (if seller) must be provided"
});

export const sendMessageSchema = z.object({
  content: z.string().min(1, 'Message content cannot be empty'),
  message_type: messageTypeEnum.default('text'),
  product_id: z.number().int().positive().optional(),
}).refine((data) => {
  if (data.message_type === 'item_preview' && !data.product_id) {
    return false;
  }
  return true;
}, {
  message: "Product ID is required for item_preview message type",
  path: ["product_id"],
});

export const markReadSchema = z.object({
  store_id: z.number().int().positive(),
  buyer_id: z.number().int().positive(),
});

export const chatResponseSchema = z.object({
  id: z.string(),
  store_id: z.number(),
  buyer_id: z.number(),
  last_message_at: z.string().nullable(),
  created_at: z.string(),
  updated_at: z.string(),
  is_deleted: z.boolean(),
  partner_name: z.string(),
  partner_image_path: z.string().optional(),
  last_message_content: z.string().nullable(),
  unread_count: z.number(),
});

export const messageResponseSchema = z.object({
  message_id: z.number(),
  room_id: z.string(),
  store_id: z.number(),
  buyer_id: z.number(),
  sender_id: z.number(),
  message_type: messageTypeEnum,
  content: z.string(),
  product_id: z.number().nullable(),
  is_read: z.boolean(),
  created_at: z.string(),
  is_deleted: z.boolean(),
});


export type CreateChatRoomInput = z.infer<typeof createChatRoomSchema>;
export type SendMessageInput = z.infer<typeof sendMessageSchema>;
export type MarkReadInput = z.infer<typeof markReadSchema>;