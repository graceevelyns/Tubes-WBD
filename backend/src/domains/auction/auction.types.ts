import { z } from 'zod';

export const auctionSchema = z.object({
  id: z.string(),
  productId: z.string(),
  sellerId: z.string(),
  startPrice: z.number().positive(),
  currentPrice: z.number().positive(),
  startTime: z.string().datetime(),
  endTime: z.string().datetime(),
  status: z.enum(['pending', 'active', 'ended', 'cancelled']),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export const bidSchema = z.object({
  id: z.string(),
  auctionId: z.string(),
  bidderId: z.string(),
  amount: z.number().positive(),
  timestamp: z.string().datetime(),
});

export const createAuctionSchema = z.object({
  productId: z.string().min(1, 'Product ID is required'),
  startPrice: z.number().positive('Start price must be positive'),
  duration: z.number().positive('Duration must be positive (in hours)'),
});

export const placeBidSchema = z.object({
  amount: z.number().positive('Bid amount must be positive'),
});

export type Auction = z.infer<typeof auctionSchema>;
export type Bid = z.infer<typeof bidSchema>;
export type CreateAuctionRequest = z.infer<typeof createAuctionSchema>;
export type PlaceBidRequest = z.infer<typeof placeBidSchema>;