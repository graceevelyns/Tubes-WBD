import { ServerWebSocket } from 'bun';

export interface AuctionWebSocketData {
  userId?: number;
  role?: string;
  auctionRooms: Set<number>;
}

interface WebSocketMessage {
  type: 'subscribe' | 'unsubscribe' | 'ping';
  auctionId?: number;
}

interface BroadcastMessage {
  type: 'new_bid' | 'auction_ended' | 'auction_activated' | 'auction_cancelled' | 'countdown_update';
  auctionId: number;
  data: any;
}

const clients = new Map<ServerWebSocket<AuctionWebSocketData>, AuctionWebSocketData>();

const auctionRooms = new Map<number, Set<ServerWebSocket<AuctionWebSocketData>>>();

export function handleAuctionWebSocketOpen(ws: ServerWebSocket<AuctionWebSocketData>) {
  console.log('[AuctionWS] New WebSocket connection');

  const clientData: AuctionWebSocketData = {
    auctionRooms: new Set(),
  };

  clients.set(ws, clientData);

  ws.send(JSON.stringify({
    type: 'connected',
    message: 'Connected to auction WebSocket server',
    timestamp: new Date().toISOString(),
  }));
}

export function handleAuctionWebSocketMessage(
  ws: ServerWebSocket<AuctionWebSocketData>,
  message: string | Buffer
) {
  try {
    const data: WebSocketMessage = JSON.parse(message.toString());

    switch (data.type) {
      case 'subscribe':
        if (data.auctionId) {
          subscribeToAuction(ws, data.auctionId);
        }
        break;

      case 'unsubscribe':
        if (data.auctionId) {
          unsubscribeFromAuction(ws, data.auctionId);
        }
        break;

      case 'ping':
        ws.send(JSON.stringify({ type: 'pong', timestamp: new Date().toISOString() }));
        break;

      default:
        console.log('[AuctionWS] Unknown message type:', data.type);
    }
  } catch (error) {
    console.error('[AuctionWS] Error parsing message:', error);
  }
}

export function handleAuctionWebSocketClose(ws: ServerWebSocket<AuctionWebSocketData>) {
  console.log('[AuctionWS] WebSocket connection closed');

  const clientData = clients.get(ws);
  if (clientData) {
    clientData.auctionRooms.forEach(auctionId => {
      unsubscribeFromAuction(ws, auctionId);
    });

    clients.delete(ws);
  }
}

function subscribeToAuction(ws: ServerWebSocket<AuctionWebSocketData>, auctionId: number) {
  const clientData = clients.get(ws);
  if (!clientData) return;

  clientData.auctionRooms.add(auctionId);
  if (!auctionRooms.has(auctionId)) {
    auctionRooms.set(auctionId, new Set());
  }
  auctionRooms.get(auctionId)!.add(ws);

  console.log(`[AuctionWS] Client subscribed to auction ${auctionId}`);

  ws.send(JSON.stringify({
    type: 'subscribed',
    auctionId,
    timestamp: new Date().toISOString(),
  }));
}

function unsubscribeFromAuction(ws: ServerWebSocket<AuctionWebSocketData>, auctionId: number) {
  const clientData = clients.get(ws);
  if (!clientData) return;

  clientData.auctionRooms.delete(auctionId);
  const room = auctionRooms.get(auctionId);
  if (room) {
    room.delete(ws);

    if (room.size === 0) {
      auctionRooms.delete(auctionId);
    }
  }

  console.log(`[AuctionWS] Client unsubscribed from auction ${auctionId}`);

  ws.send(JSON.stringify({
    type: 'unsubscribed',
    auctionId,
    timestamp: new Date().toISOString(),
  }));
}

export function broadcastToAuction(message: BroadcastMessage) {
  const room = auctionRooms.get(message.auctionId);
  if (!room || room.size === 0) {
    return;
  }

  const payload = JSON.stringify({
    ...message,
    timestamp: new Date().toISOString(),
  });

  let successCount = 0;
  room.forEach(ws => {
    try {
      ws.send(payload);
      successCount++;
    } catch (error) {
      console.error('[AuctionWS] Error broadcasting to client:', error);
    }
  });

  console.log(`[AuctionWS] Broadcasted ${message.type} to ${successCount}/${room.size} clients in auction ${message.auctionId}`);
}

export function broadcastNewBid(auctionId: number, bidData: any) {
  broadcastToAuction({
    type: 'new_bid',
    auctionId,
    data: bidData,
  });
}

export function broadcastAuctionEnded(auctionId: number, winnerData: any) {
  broadcastToAuction({
    type: 'auction_ended',
    auctionId,
    data: winnerData,
  });
}

export function broadcastAuctionActivated(auctionId: number) {
  broadcastToAuction({
    type: 'auction_activated',
    auctionId,
    data: {
      status: 'active',
      message: 'Auction is now active! Start bidding.',
    },
  });
}

export function broadcastAuctionCancelled(auctionId: number, reason?: string) {
  broadcastToAuction({
    type: 'auction_cancelled',
    auctionId,
    data: {
      status: 'cancelled',
      message: reason || 'Auction has been cancelled by the seller. All bids have been refunded.',
    },
  });
}

export function getAuctionRoomStats() {
  const stats = {
    totalClients: clients.size,
    totalRooms: auctionRooms.size,
    rooms: Array.from(auctionRooms.entries()).map(([auctionId, clients]) => ({
      auctionId,
      clientCount: clients.size,
    })),
  };

  return stats;
}
