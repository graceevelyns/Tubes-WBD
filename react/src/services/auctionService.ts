import { nodeApiClient } from './apiClient';

/**
 * Auction Service
 * Handles all auction-related API calls and WebSocket connections
 */

// WebSocket message types
interface WebSocketMessage {
  type: string;
  [key: string]: unknown;
}

type EventHandler = (data: unknown) => void;


// API Calls
export const auctionService = {
  /**
   * Get list of auctions
   */
  getAuctions: async (params?: {
    page?: number;
    limit?: number;
    search?: string;
    status?: 'active' | 'scheduled';
  }) => {
    const queryParams = new URLSearchParams();
    if (params?.page) queryParams.append('page', params.page.toString());
    if (params?.limit) queryParams.append('limit', params.limit.toString());
    if (params?.search) queryParams.append('search', params.search);
    if (params?.status) queryParams.append('status', params.status);

    const response = await nodeApiClient.get(`/auction?${queryParams.toString()}`);
    return response.data;
  },

  /**
   * Get auction detail by ID
   */
  getAuctionDetail: async (auctionId: number) => {
    const response = await nodeApiClient.get(`/auction/${auctionId}`);
    return response.data;
  },

  /**
   * Get bid history for an auction
   */
  getBidHistory: async (auctionId: number, params?: { limit?: number; offset?: number }) => {
    const queryParams = new URLSearchParams();
    if (params?.limit) queryParams.append('limit', params.limit.toString());
    if (params?.offset) queryParams.append('offset', params.offset.toString());

    const response = await nodeApiClient.get(`/auction/${auctionId}/bids?${queryParams.toString()}`);
    return response.data;
  },

  /**
   * Create a new auction (seller only)
   */
  createAuction: async (data: {
    product_id: number;
    starting_price: number;
    min_increment: number;
    quantity: number;
    start_time: string;
  }) => {
    const response = await nodeApiClient.post('/auction', data);
    return response.data;
  },

  /**
   * Place a bid on an auction (buyer only)
   */
  placeBid: async (auctionId: number, bidAmount: number) => {
    const response = await nodeApiClient.post(`/auction/${auctionId}/bids`, {
      bid_amount: bidAmount,
    });
    return response.data;
  },

  /**
   * Cancel an auction (seller only, no bids)
   */
  cancelAuction: async (auctionId: number, reason?: string) => {
    const response = await nodeApiClient.post(`/auction/${auctionId}/cancel`, { reason });
    return response.data;
  },

  /**
   * Stop an auction manually (seller only)
   */
  stopAuction: async (auctionId: number) => {
    const response = await nodeApiClient.post(`/auction/${auctionId}/stop`, {});
    return response.data;
  },
};

/**
 * WebSocket Service for Real-time Auction Updates
 * Uses native WebSocket API
 */
export class AuctionWebSocketService {
  private ws: WebSocket | null = null;
  private isConnected = false;
  private reconnectTimeout: number | null = null;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;
  private eventHandlers = new Map<string, Set<EventHandler>>();

  /**
   * Connect to auction WebSocket server
   */
  connect(): Promise<void> {
    return new Promise((resolve, reject) => {
      try {
        const wsUrl = import.meta.env.VITE_WS_URL || 'ws://localhost:8000/ws/auction';
        this.ws = new WebSocket(wsUrl);

        this.ws.onopen = () => {
          this.isConnected = true;
          this.reconnectAttempts = 0;
          resolve();
        };

        this.ws.onmessage = (event) => {
          try {
            const message = JSON.parse(event.data) as WebSocketMessage;
            this.handleMessage(message);
          } catch {
            // Silently handle parse errors
          }
        };

        this.ws.onerror = () => {
          this.isConnected = false;
          reject(new Error('WebSocket connection failed'));
        };

        this.ws.onclose = () => {
          this.isConnected = false;
          this.attemptReconnect();
        };
      } catch (error) {
        reject(error);
      }
    });
  }

  /**
   * Attempt to reconnect with exponential backoff
   */
  private attemptReconnect() {
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      return;
    }

    const delay = Math.min(1000 * Math.pow(2, this.reconnectAttempts), 30000);
    this.reconnectAttempts++;

    this.reconnectTimeout = window.setTimeout(() => {
      this.connect().catch(() => {
        // Silently handle reconnection failures
      });
    }, delay);
  }

  /**
   * Disconnect from WebSocket
   */
  disconnect() {
    if (this.reconnectTimeout) {
      clearTimeout(this.reconnectTimeout);
      this.reconnectTimeout = null;
    }

    if (this.ws) {
      this.ws.close();
      this.ws = null;
      this.isConnected = false;
    }

    this.eventHandlers.clear();
  }

  /**
   * Check if connected
   */
  isSocketConnected(): boolean {
    return this.isConnected && this.ws?.readyState === WebSocket.OPEN;
  }

  /**
   * Subscribe to an auction room
   */
  subscribeToAuction(auctionId: number) {
    if (this.ws && this.isConnected) {
      this.ws.send(JSON.stringify({
        type: 'subscribe',
        auctionId,
      }));
    }
  }

  /**
   * Unsubscribe from an auction room
   */
  unsubscribeFromAuction(auctionId: number) {
    if (this.ws && this.isConnected) {
      this.ws.send(JSON.stringify({
        type: 'unsubscribe',
        auctionId,
      }));
    }
  }

  /**
   * Send ping to keep connection alive
   */
  ping() {
    if (this.ws && this.isConnected) {
      this.ws.send(JSON.stringify({ type: 'ping' }));
    }
  }

  /**
   * Handle incoming WebSocket messages
   */
  private handleMessage(message: WebSocketMessage) {
    const { type, ...data } = message;

    // Emit event to all registered handlers
    const handlers = this.eventHandlers.get(type);
    if (handlers) {
      handlers.forEach((handler) => handler(data));
    }
  }

  /**
   * Register event handler
   */
  on(event: string, handler: EventHandler) {
    if (!this.eventHandlers.has(event)) {
      this.eventHandlers.set(event, new Set());
    }
    this.eventHandlers.get(event)!.add(handler);
  }

  /**
   * Unregister event handler
   */
  off(event: string, handler: EventHandler) {
    const handlers = this.eventHandlers.get(event);
    if (handlers) {
      handlers.delete(handler);
    }
  }

  /**
   * Unregister all handlers for an event
   */
  offAll(event: string) {
    this.eventHandlers.delete(event);
  }
}

// Singleton instance
export const auctionWebSocket = new AuctionWebSocketService();