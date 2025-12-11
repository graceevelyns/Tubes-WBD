import React, { createContext, useContext, useReducer, useEffect, ReactNode } from 'react'
import { AuctionState, Auction, AuctionDetail, Bid, AuctionFilters, BidWithBidder } from '@/types/auction'
import { auctionWebSocket } from '@/services/auctionService'
import { nodeApi } from '@/services/nodeApi'

type AuctionAction =
  | { type: 'SET_LOADING'; payload: boolean }
  | { type: 'SET_ERROR'; payload: string | null }
  | { type: 'SET_AUCTIONS'; payload: Auction[] }
  | { type: 'SET_CURRENT_AUCTION'; payload: AuctionDetail | null }
  | { type: 'UPDATE_AUCTION'; payload: { auctionId: string; updates: Partial<Auction> } }
  | { type: 'ADD_BID'; payload: { auctionId: string; bid: Bid; newCurrentPrice: number } }
  | { type: 'END_AUCTION'; payload: { auctionId: string; winningBid?: Bid } }
  | { type: 'UPDATE_COUNTDOWN'; payload: { auctionId: string; timeRemaining: number } }

const initialState: AuctionState = {
  auctions: [],
  currentAuction: null,
  isLoading: false,
  error: null
}

function auctionReducer(state: AuctionState, action: AuctionAction): AuctionState {
  switch (action.type) {
    case 'SET_LOADING':
      return { ...state, isLoading: action.payload }
    case 'SET_ERROR':
      return { ...state, error: action.payload, isLoading: false }
    case 'SET_AUCTIONS':
      return { ...state, auctions: action.payload }
    case 'SET_CURRENT_AUCTION':
      return { ...state, currentAuction: action.payload }
    case 'UPDATE_AUCTION':
      return {
        ...state,
        auctions: state.auctions.map(auction =>
          auction.auction_id.toString() === action.payload.auctionId
            ? { ...auction, ...action.payload.updates }
            : auction
        ),
        currentAuction: state.currentAuction?.auction.auction_id.toString() === action.payload.auctionId
          ? { ...state.currentAuction, auction: { ...state.currentAuction.auction, ...action.payload.updates } }
          : state.currentAuction
      }
    case 'ADD_BID':
      const { auctionId, bid, newCurrentPrice } = action.payload
      return {
        ...state,
        auctions: state.auctions.map(auction =>
          auction.auction_id.toString() === auctionId
            ? { ...auction, current_price: newCurrentPrice }
            : auction
        ),
        currentAuction: state.currentAuction?.auction.auction_id.toString() === auctionId
          ? {
              ...state.currentAuction,
              auction: { ...state.currentAuction.auction, current_price: newCurrentPrice },
              bidHistory: [...state.currentAuction.bidHistory, bid as BidWithBidder]
            }
          : state.currentAuction
      }
    case 'END_AUCTION':
      return {
        ...state,
        auctions: state.auctions.map(auction =>
          auction.auction_id.toString() === action.payload.auctionId
            ? { ...auction, status: 'ended' }
            : auction
        ),
        currentAuction: state.currentAuction?.auction.auction_id.toString() === action.payload.auctionId
          ? { ...state.currentAuction, auction: { ...state.currentAuction.auction, status: 'ended' } }
          : state.currentAuction
      }
    case 'UPDATE_COUNTDOWN':
      return state
    default:
      return state
  }
}

// Context
interface AuctionContextValue {
  state: AuctionState
  loadAuctions: (filters?: AuctionFilters) => Promise<void>
  loadAuction: (auctionId: string) => Promise<void>
  placeBid: (auctionId: string, amount: number) => Promise<void>
  cancelAuction: (auctionId: string) => Promise<void>
  joinAuction: (auctionId: string) => void
  leaveAuction: (auctionId: string) => void
  connect: () => Promise<void>
  disconnect: () => void
}

const AuctionContext = createContext<AuctionContextValue | undefined>(undefined)

// Export the context for direct usage if needed
export { AuctionContext }

// Provider
interface AuctionProviderProps {
  children: ReactNode
}

export function AuctionProvider({ children }: AuctionProviderProps) {
  const [state, dispatch] = useReducer(auctionReducer, initialState)

  // WebSocket event handlers
  useEffect(() => {
    const handleBidPlaced = (data: unknown) => {
      const typedData = data as { auctionId: string; data: { current_price: number } & Bid }
      dispatch({
        type: 'ADD_BID',
        payload: {
          auctionId: typedData.auctionId,
          bid: typedData.data,
          newCurrentPrice: typedData.data.current_price
        }
      })
    }

    const handleAuctionUpdated = (data: unknown) => {
      const typedData = data as { auctionId: string; data: Partial<Auction> }
      dispatch({
        type: 'UPDATE_AUCTION',
        payload: {
          auctionId: typedData.auctionId,
          updates: typedData.data
        }
      })
    }

    const handleAuctionEnded = (data: unknown) => {
      const typedData = data as { auctionId: string; data?: { winningBid?: Bid } }
      dispatch({
        type: 'END_AUCTION',
        payload: {
          auctionId: typedData.auctionId,
          winningBid: typedData.data?.winningBid
        }
      })
    }

    const handleAuctionCancelled = (data: unknown) => {
      const typedData = data as { auctionId: string; data?: { message?: string } }
      dispatch({
        type: 'UPDATE_AUCTION',
        payload: {
          auctionId: typedData.auctionId,
          updates: { status: 'cancelled' }
        }
      })
      
      if (typedData.data?.message) {
        alert(typedData.data.message)
      }
    }

    auctionWebSocket.on('new_bid', handleBidPlaced)
    auctionWebSocket.on('auction_updated', handleAuctionUpdated)
    auctionWebSocket.on('auction_ended', handleAuctionEnded)
    auctionWebSocket.on('auction_activated', handleAuctionUpdated)
    auctionWebSocket.on('auction_cancelled', handleAuctionCancelled)

    return () => {
      auctionWebSocket.off('new_bid', handleBidPlaced)
      auctionWebSocket.off('auction_updated', handleAuctionUpdated)
      auctionWebSocket.off('auction_ended', handleAuctionEnded)
      auctionWebSocket.off('auction_activated', handleAuctionUpdated)
      auctionWebSocket.off('auction_cancelled', handleAuctionCancelled)
    }
  }, [])

  const connect = async () => {
    try {
      await auctionWebSocket.connect()
    } catch {
      dispatch({ type: 'SET_ERROR', payload: 'Failed to connect to auction service' })
    }
  }

  const disconnect = () => {
    auctionWebSocket.disconnect()
  }

  const loadAuctions = async (filters?: AuctionFilters) => {
    try {
      dispatch({ type: 'SET_LOADING', payload: true })
      const response = await nodeApi.getAuctions(filters)
      dispatch({ type: 'SET_AUCTIONS', payload: response.auctions })
      dispatch({ type: 'SET_ERROR', payload: null })
    } catch {
      dispatch({ type: 'SET_ERROR', payload: 'Failed to load auctions' })
    } finally {
      dispatch({ type: 'SET_LOADING', payload: false })
    }
  }

  const loadAuction = async (auctionId: string) => {
    try {
      dispatch({ type: 'SET_LOADING', payload: true })
      const auction = await nodeApi.getAuction(auctionId)
      dispatch({ type: 'SET_CURRENT_AUCTION', payload: auction })
      dispatch({ type: 'SET_ERROR', payload: null })
    } catch {
      dispatch({ type: 'SET_ERROR', payload: 'Failed to load auction details' })
    } finally {
      dispatch({ type: 'SET_LOADING', payload: false })
    }
  }

  const placeBid = async (auctionId: string, amount: number) => {
    try {
      await nodeApi.placeBid({ auction_id: parseInt(auctionId), bid_amount: amount })
    } catch (error) {
      dispatch({ type: 'SET_ERROR', payload: 'Failed to place bid' })
      throw error
    }
  }

  const cancelAuction = async (auctionId: string) => {
    try {
      await nodeApi.cancelAuction(parseInt(auctionId))
      dispatch({
        type: 'UPDATE_AUCTION',
        payload: {
          auctionId,
          updates: { status: 'cancelled' }
        }
      })
    } catch (error) {
      dispatch({ type: 'SET_ERROR', payload: 'Failed to cancel auction' })
      throw error
    }
  }

  const joinAuction = (auctionId: string) => {
    auctionWebSocket.subscribeToAuction(parseInt(auctionId))
  }

  const leaveAuction = (auctionId: string) => {
    auctionWebSocket.unsubscribeFromAuction(parseInt(auctionId))
  }

  const value: AuctionContextValue = {
    state,
    loadAuctions,
    loadAuction,
    placeBid,
    cancelAuction,
    joinAuction,
    leaveAuction,
    connect,
    disconnect
  }

  return (
    <AuctionContext.Provider value={value}>
      {children}
    </AuctionContext.Provider>
  )
}

export function useAuction(): AuctionContextValue {
  const context = useContext(AuctionContext)
  if (context === undefined) {
    throw new Error('useAuction must be used within an AuctionProvider')
  }
  return context
}