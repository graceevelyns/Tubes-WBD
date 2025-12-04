import { z } from 'zod';

export const messageSchema = z.object({
  id: z.string(),
  chatId: z.string(),
  senderId: z.string(),
  content: z.string().min(1, 'Message content is required'),
  timestamp: z.string().datetime(),
  type: z.enum(['text', 'image', 'file']).default('text'),
});

export const chatSchema = z.object({
  id: z.string(),
  participantIds: z.array(z.string()).min(2, 'Chat must have at least 2 participants'),
  type: z.enum(['direct', 'group']).default('direct'),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export const sendMessageSchema = z.object({
  content: z.string().min(1, 'Message content is required'),
  type: z.enum(['text', 'image', 'file']).default('text').optional(),
});

export const createChatSchema = z.object({
  participantIds: z.array(z.string()).min(1, 'At least one participant is required'),
  type: z.enum(['direct', 'group']).default('direct').optional(),
});

export type Message = z.infer<typeof messageSchema>;
export type Chat = z.infer<typeof chatSchema>;
export type SendMessageRequest = z.infer<typeof sendMessageSchema>;
export type CreateChatRequest = z.infer<typeof createChatSchema>;