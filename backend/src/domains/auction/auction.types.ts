import { z } from 'zod';

export const auctionStatusEnum = z.enum(['scheduled', 'active', 'ended', 'cancelled']);

export type AuctionStatus = z.infer<typeof auctionStatusEnum>;

export interface Auction {
  auction_id: number;
  product_id: number;
  starting_price: number;
  current_price: number;
  min_increment: number;
  quantity: number;
  start_time: Date;
  end_time: Date | null;
  status: AuctionStatus;
  winner_id: number | null;
  created_at: Date;
  is_deleted: boolean;
}

export interface AuctionWithDetails extends Auction {
  product_name: string;
  product_description: string;
  main_image_path: string;
  store_id: number;
  store_name: string;
  total_bids: number;
  unique_bidders: number;
  last_bid_time: Date | null;
}

export interface AuctionBid {
  bid_id: number;
  auction_id: number;
  bidder_id: number;
  bid_amount: number;
  bid_time: Date;
  is_deleted: boolean;
}

export interface AuctionBidWithBidder extends AuctionBid {
  bidder_name: string;
}

export const createAuctionSchema = z.object({
  product_id: z.number().int().positive('Product ID must be a positive integer'),
  starting_price: z.number().int().positive('Starting price must be a positive integer'),
  min_increment: z.number().int().positive('Min increment must be a positive integer'),
  quantity: z.number().int().positive('Quantity must be a positive integer'),
  start_time: z.string().datetime('Invalid datetime format'),
});

export const placeBidSchema = z.object({
  auction_id: z.number().int().positive('Auction ID must be a positive integer'),
  bid_amount: z.number().int().positive('Bid amount must be a positive integer'),
});

export const cancelAuctionSchema = z.object({
  auction_id: z.number().int().positive('Auction ID must be a positive integer'),
  reason: z.string().optional(),
});

export const stopAuctionSchema = z.object({
  auction_id: z.number().int().positive('Auction ID must be a positive integer'),
});

export type CreateAuctionInput = z.infer<typeof createAuctionSchema>;
export type PlaceBidInput = z.infer<typeof placeBidSchema>;
export type CancelAuctionInput = z.infer<typeof cancelAuctionSchema>;
export type StopAuctionInput = z.infer<typeof stopAuctionSchema>;