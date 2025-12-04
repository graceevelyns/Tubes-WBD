import { useContext } from 'react'
import { AuctionContext } from '@/contexts/AuctionContext'
import { Auction, AuctionDetail, Bid } from '@/types/auction'

export function useAuction() {
  const context = useContext(AuctionContext)
  
  if (!context) {
    throw new Error('useAuction must be used within an AuctionProvider')
  }

  const {
    state,
    loadAuctions,
    loadAuction,
    placeBid,
    joinAuction,
    leaveAuction,
    connect,
    disconnect
  } = context

  // Helper functions
  const getAuctionById = (auctionId: string): Auction | undefined => {
    return state.auctions.find(auction => auction.id === auctionId)
  }

  const getActiveAuctions = (): Auction[] => {
    return state.auctions.filter(auction => auction.status === 'active')
  }

  const getUpcomingAuctions = (): Auction[] => {
    return state.auctions.filter(auction => auction.status === 'upcoming')
  }

  const getEndedAuctions = (): Auction[] => {
    return state.auctions.filter(auction => auction.status === 'ended')
  }

  const isAuctionActive = (auction: Auction): boolean => {
    return auction.status === 'active'
  }

  const canBidOnAuction = (auction: Auction | AuctionDetail): boolean => {
    if ('canBid' in auction) {
      return auction.canBid && auction.status === 'active'
    }
    return auction.status === 'active'
  }

  const getTimeRemaining = (endTime: string): number => {
    const now = new Date().getTime()
    const end = new Date(endTime).getTime()
    return Math.max(0, end - now)
  }

  const formatTimeRemaining = (endTime: string): string => {
    const remaining = getTimeRemaining(endTime)
    
    if (remaining <= 0) {
      return 'Auction ended'
    }

    const days = Math.floor(remaining / (1000 * 60 * 60 * 24))
    const hours = Math.floor((remaining % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60))
    const minutes = Math.floor((remaining % (1000 * 60 * 60)) / (1000 * 60))
    const seconds = Math.floor((remaining % (1000 * 60)) / 1000)

    if (days > 0) {
      return `${days}d ${hours}h ${minutes}m`
    } else if (hours > 0) {
      return `${hours}h ${minutes}m ${seconds}s`
    } else if (minutes > 0) {
      return `${minutes}m ${seconds}s`
    } else {
      return `${seconds}s`
    }
  }

  const getNextBidAmount = (auction: Auction | AuctionDetail): number => {
    return auction.currentPrice + auction.bidIncrement
  }

  const getHighestBid = (auction: AuctionDetail): Bid | undefined => {
    if (auction.bids.length === 0) return undefined
    return auction.bids.reduce((highest, current) => 
      current.amount > highest.amount ? current : highest
    )
  }

  const formatCurrency = (amount: number): string => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0
    }).format(amount)
  }

  return {
    // State
    auctions: state.auctions,
    currentAuction: state.currentAuction,
    isLoading: state.isLoading,
    error: state.error,
    
    // Actions
    loadAuctions,
    loadAuction,
    placeBid,
    joinAuction,
    leaveAuction,
    connect,
    disconnect,
    
    // Helpers
    getAuctionById,
    getActiveAuctions,
    getUpcomingAuctions,
    getEndedAuctions,
    isAuctionActive,
    canBidOnAuction,
    getTimeRemaining,
    formatTimeRemaining,
    getNextBidAmount,
    getHighestBid,
    formatCurrency
  }
}