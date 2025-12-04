export interface Auction {
  id: string
  productId: string
  sellerId: string
  title: string
  description: string
  startingPrice: number
  currentPrice: number
  bidIncrement: number
  startTime: string
  endTime: string
  status: 'upcoming' | 'active' | 'ended'
  images: string[]
  category: string
  totalBids: number
  createdAt: string
  updatedAt: string
}

export interface Bid {
  id: string
  auctionId: string
  bidderId: string
  bidderName: string
  amount: number
  timestamp: string
  isWinning: boolean
}

export interface AuctionDetail extends Auction {
  seller: {
    id: string
    storeName: string
    username: string
  }
  bids: Bid[]
  highestBid?: Bid
  canBid: boolean
  timeRemaining: number
}

export interface PlaceBidRequest {
  auctionId: string
  amount: number
}

export interface AuctionFilters {
  status?: Auction['status']
  category?: string
  minPrice?: number
  maxPrice?: number
  search?: string
  page: number
  limit: number
}

export interface AuctionsResponse {
  auctions: Auction[]
  total: number
  page: number
  limit: number
  totalPages: number
}

export interface AuctionState {
  auctions: Auction[]
  currentAuction: AuctionDetail | null
  isLoading: boolean
  error: string | null
}

// WebSocket Events
export interface AuctionWebSocketEvents {
  bidPlaced: {
    auctionId: string
    bid: Bid
    newCurrentPrice: number
  }
  auctionUpdated: {
    auctionId: string
    updates: Partial<Auction>
  }
  auctionEnded: {
    auctionId: string
    winningBid?: Bid
  }
  countdownTick: {
    auctionId: string
    timeRemaining: number
  }
}