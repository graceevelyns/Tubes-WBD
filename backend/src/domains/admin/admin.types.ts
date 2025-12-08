import { z } from 'zod';

export const loginRequestSchema = z.object({
  email: z.email().openapi({ example: 'admin@mail.com' }),
  password: z.string().min(1).openapi({ example: 'password' }),
});

export const loginResponseSchema = z.object({
  token: z.string().openapi({ description: 'JWT token' }),
  admin: z.object({
    id: z.string(),
    email: z.email(),
    name: z.string().optional(),
  }),
  expiresIn: z.number().openapi({ example: 86400 }),
});

export const adminProfileResponseSchema = z.object({
  admin: z.object({
    id: z.string(),
    email: z.email(),
    role: z.literal('admin'),
  }),
});

export const userFlagsUpdateSchema = z.object({
  checkout_enabled: z.boolean().optional(),
  chat_enabled: z.boolean().optional(),
  auction_enabled: z.boolean().optional(),
  reason_checkout: z.string().optional(),
  reason_chat: z.string().optional(),
  reason_auction: z.string().optional(),
});

export const globalFlagsUpdateSchema = z.object({
  auction_enabled: z.boolean().optional(),
  auction_reason: z.string().optional(),
  chat_enabled: z.boolean().optional(),
  chat_reason: z.string().optional(),
  checkout_enabled: z.boolean().optional(),
  checkout_reason: z.string().optional(),
});

export type LoginRequest = z.infer<typeof loginRequestSchema>;
export type LoginResponse = z.infer<typeof loginResponseSchema>;
export type AdminProfileResponse = z.infer<typeof adminProfileResponseSchema>;
export type UserFlagsUpdate = z.infer<typeof userFlagsUpdateSchema>;
export type GlobalFlagsUpdate = z.infer<typeof globalFlagsUpdateSchema>;