import React, { createContext, useContext, useReducer, useEffect, ReactNode } from 'react'
import { AuctionState, Auction, AuctionDetail, Bid, AuctionFilters } from '@/types/auction'
import { auctionWebSocket } from '@/services/auctionService'
import { nodeApi } from '@/services/nodeApi'

// Auction reducer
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
          auction.id === action.payload.auctionId
            ? { ...auction, ...action.payload.updates }
            : auction
        ),
        currentAuction: state.currentAuction?.id === action.payload.auctionId
          ? { ...state.currentAuction, ...action.payload.updates }
          : state.currentAuction
      }
    case 'ADD_BID':
      const { auctionId, bid, newCurrentPrice } = action.payload
      return {
        ...state,
        auctions: state.auctions.map(auction =>
          auction.id === auctionId
            ? { ...auction, currentPrice: newCurrentPrice, totalBids: auction.totalBids + 1 }
            : auction
        ),
        currentAuction: state.currentAuction?.id === auctionId
          ? {
              ...state.currentAuction,
              currentPrice: newCurrentPrice,
              totalBids: state.currentAuction.totalBids + 1,
              bids: [...state.currentAuction.bids, bid],
              highestBid: bid
            }
          : state.currentAuction
      }
    case 'END_AUCTION':
      return {
        ...state,
        auctions: state.auctions.map(auction =>
          auction.id === action.payload.auctionId
            ? { ...auction, status: 'ended' }
            : auction
        ),
        currentAuction: state.currentAuction?.id === action.payload.auctionId
          ? { ...state.currentAuction, status: 'ended' }
          : state.currentAuction
      }
    case 'UPDATE_COUNTDOWN':
      return {
        ...state,
        currentAuction: state.currentAuction?.id === action.payload.auctionId
          ? { ...state.currentAuction, timeRemaining: action.payload.timeRemaining }
          : state.currentAuction
      }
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
    const handleBidPlaced = (data: { auctionId: string; bid: Bid; newCurrentPrice: number }) => {
      dispatch({ type: 'ADD_BID', payload: data })
    }

    const handleAuctionUpdated = (data: { auctionId: string; updates: Partial<Auction> }) => {
      dispatch({ type: 'UPDATE_AUCTION', payload: data })
    }

    const handleAuctionEnded = (data: { auctionId: string; winningBid?: Bid }) => {
      dispatch({ type: 'END_AUCTION', payload: data })
    }

    const handleCountdownTick = (data: { auctionId: string; timeRemaining: number }) => {
      dispatch({ type: 'UPDATE_COUNTDOWN', payload: data })
    }

    auctionWebSocket.onBidPlaced(handleBidPlaced)
    auctionWebSocket.onAuctionUpdated(handleAuctionUpdated)
    auctionWebSocket.onAuctionEnded(handleAuctionEnded)
    auctionWebSocket.onCountdownTick(handleCountdownTick)

    return () => {
      auctionWebSocket.offBidPlaced(handleBidPlaced)
      auctionWebSocket.offAuctionUpdated(handleAuctionUpdated)
      auctionWebSocket.offAuctionEnded(handleAuctionEnded)
      auctionWebSocket.offCountdownTick(handleCountdownTick)
    }
  }, [])

  const connect = async () => {
    try {
      await auctionWebSocket.connect()
    } catch (error) {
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
    } catch (error) {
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
    } catch (error) {
      dispatch({ type: 'SET_ERROR', payload: 'Failed to load auction details' })
    } finally {
      dispatch({ type: 'SET_LOADING', payload: false })
    }
  }

  const placeBid = async (auctionId: string, amount: number) => {
    try {
      await nodeApi.placeBid({ auctionId, amount })
      // The WebSocket will handle the real-time update
    } catch (error) {
      dispatch({ type: 'SET_ERROR', payload: 'Failed to place bid' })
      throw error
    }
  }

  const joinAuction = (auctionId: string) => {
    auctionWebSocket.joinAuction(auctionId)
  }

  const leaveAuction = (auctionId: string) => {
    auctionWebSocket.leaveAuction(auctionId)
  }

  const value: AuctionContextValue = {
    state,
    loadAuctions,
    loadAuction,
    placeBid,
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