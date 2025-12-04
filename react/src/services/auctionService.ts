import { io, Socket } from 'socket.io-client'
import { 
  AuctionWebSocketEvents, 
  Bid 
} from '@/types/auction'

export class AuctionWebSocketService {
  private socket: Socket | null = null
  private isConnected = false

  connect(): Promise<void> {
    return new Promise((resolve, reject) => {
      try {
        this.socket = io('/ws/auction', {
          transports: ['websocket'],
          withCredentials: true, // For PHP session cookies
          timeout: 10000
        })

        this.socket.on('connect', () => {
          console.log('Connected to auction WebSocket')
          this.isConnected = true
          resolve()
        })

        this.socket.on('connect_error', (error) => {
          console.error('Auction WebSocket connection error:', error)
          this.isConnected = false
          reject(error)
        })

        this.socket.on('disconnect', () => {
          console.log('Disconnected from auction WebSocket')
          this.isConnected = false
        })

      } catch (error) {
        reject(error)
      }
    })
  }

  disconnect() {
    if (this.socket) {
      this.socket.disconnect()
      this.socket = null
      this.isConnected = false
    }
  }

  isSocketConnected(): boolean {
    return this.isConnected && this.socket?.connected === true
  }

  // Auction room management
  joinAuction(auctionId: string) {
    if (this.socket) {
      this.socket.emit('joinAuction', auctionId)
    }
  }

  leaveAuction(auctionId: string) {
    if (this.socket) {
      this.socket.emit('leaveAuction', auctionId)
    }
  }

  // Bid handling
  placeBid(auctionId: string, amount: number) {
    if (this.socket) {
      this.socket.emit('placeBid', {
        auctionId,
        amount,
        timestamp: new Date().toISOString()
      })
    }
  }

  // Event listeners
  onBidPlaced(callback: (data: AuctionWebSocketEvents['bidPlaced']) => void) {
    if (this.socket) {
      this.socket.on('bidPlaced', callback)
    }
  }

  onAuctionUpdated(callback: (data: AuctionWebSocketEvents['auctionUpdated']) => void) {
    if (this.socket) {
      this.socket.on('auctionUpdated', callback)
    }
  }

  onAuctionEnded(callback: (data: AuctionWebSocketEvents['auctionEnded']) => void) {
    if (this.socket) {
      this.socket.on('auctionEnded', callback)
    }
  }

  onCountdownTick(callback: (data: AuctionWebSocketEvents['countdownTick']) => void) {
    if (this.socket) {
      this.socket.on('countdownTick', callback)
    }
  }

  // Remove event listeners
  offBidPlaced(callback?: (data: AuctionWebSocketEvents['bidPlaced']) => void) {
    if (this.socket) {
      this.socket.off('bidPlaced', callback)
    }
  }

  offAuctionUpdated(callback?: (data: AuctionWebSocketEvents['auctionUpdated']) => void) {
    if (this.socket) {
      this.socket.off('auctionUpdated', callback)
    }
  }

  offAuctionEnded(callback?: (data: AuctionWebSocketEvents['auctionEnded']) => void) {
    if (this.socket) {
      this.socket.off('auctionEnded', callback)
    }
  }

  offCountdownTick(callback?: (data: AuctionWebSocketEvents['countdownTick']) => void) {
    if (this.socket) {
      this.socket.off('countdownTick', callback)
    }
  }

  offAllListeners() {
    if (this.socket) {
      this.socket.removeAllListeners()
    }
  }
}

export const auctionWebSocket = new AuctionWebSocketService()