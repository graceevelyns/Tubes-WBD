/**
 * Auction Types
 * Aligned with backend schema and API responses
 */

export type AuctionStatus = 'scheduled' | 'active' | 'ended' | 'cancelled';

export interface Auction {
  auction_id: number;
  product_id: number;
  starting_price: number;
  current_price: number;
  min_increment: number;
  quantity: number;
  start_time: string;
  end_time: string | null;
  status: AuctionStatus;
  winner_id: number | null;
  created_at: string;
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
  last_bid_time: string | null;
}

export interface Bid {
  bid_id: number;
  auction_id: number;
  bidder_id: number;
  bid_amount: number;
  bid_time: string;
  is_deleted: boolean;
}

export interface BidWithBidder extends Bid {
  bidder_name: string;
}

export interface AuctionDetail {
  auction: AuctionWithDetails;
  bidHistory: BidWithBidder[];
  userBid: Bid | null;
}

export interface PlaceBidRequest {
  auction_id: number;
  bid_amount: number;
}

export interface CreateAuctionRequest {
  product_id: number;
  starting_price: number;
  min_increment: number;
  quantity: number;
  start_time: string;
}

export interface AuctionFilters {
  page?: number;
  limit?: number;
  search?: string;
  status?: 'active' | 'scheduled';
}

export interface AuctionsResponse {
  auctions: AuctionWithDetails[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface BidHistoryResponse {
  bids: BidWithBidder[];
  total: number;
}

// WebSocket message types
export interface WebSocketMessage {
  type: string;
  timestamp: string;
  [key: string]: any;
}

export interface NewBidMessage extends WebSocketMessage {
  type: 'new_bid';
  auctionId: number;
  data: {
    bid_id: number;
    bidder_id: number;
    bidder_name: string;
    bid_amount: number;
    bid_time: string;
    current_price: number;
    countdown_seconds: number;
  };
}

export interface AuctionEndedMessage extends WebSocketMessage {
  type: 'auction_ended';
  auctionId: number;
  data: {
    winner_id: number | null;
    winner_name: string | null;
    final_price: number;
    total_bids: number;
  };
}

export interface AuctionActivatedMessage extends WebSocketMessage {
  type: 'auction_activated';
  auctionId: number;
  data: {
    status: string;
    message: string;
  };
}

export interface AuctionState {
  auctions: Auction[];
  currentAuction: AuctionDetail | null;
  isLoading: boolean;
  error: string | null;
}
