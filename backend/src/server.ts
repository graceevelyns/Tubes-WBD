import { serve } from 'bun';
import app from './app';
import { env } from '@/config/env';
import { initAuctionScheduler } from '@/domains/auction/auction.scheduler';
import {
  handleAuctionWebSocketOpen,
  handleAuctionWebSocketMessage,
  handleAuctionWebSocketClose,
} from '@/domains/auction/auction.websocket';
import {
  handleChatWebSocketOpen,
  handleChatWebSocketMessage,
  handleChatWebSocketClose,
  type ChatWebSocketData,
} from '@/domains/chat/chat.websocket';

console.log(`Starting Nimonspedia Backend API...`);
console.log(`Environment: ${env.NODE_ENV}`);
console.log(`Port: ${env.PORT}`);

const server = serve({
  fetch(req, server) {
    const url = new URL(req.url);

    if (url.pathname === '/ws/auction') {
      const upgraded = server.upgrade(req, {
        data: {
          auctionRooms: new Set<number>(),
        } as any,
      });
      if (upgraded) {
        return undefined;
      }
      return new Response('WebSocket upgrade failed', { status: 400 });
    }

    if (url.pathname === '/ws/chat') {

      const token = url.searchParams.get('token');
      const cookieHeader = req.headers.get('Cookie') || '';
      const upgraded = server.upgrade(req, {
        data: {
          userId: 0,
          role: 'buyer' as 'buyer' | 'seller',
          connectionKey: 'pending',
          token,
          cookieHeader,
        } as any,
      });

      if (upgraded) {
        return undefined;
      }

      return new Response('WebSocket upgrade failed', { status: 400 });
    }

    return app.fetch(req, server);
  },
  websocket: {
    open(ws) {
      if (ws.data && 'auctionRooms' in ws.data) {
        handleAuctionWebSocketOpen(ws as any);
      } else if (ws.data && 'connectionKey' in ws.data) {
        handleChatWebSocketOpen(ws as any);
      }
    },
    message(ws, message) {
      if (ws.data && 'auctionRooms' in ws.data) {
        handleAuctionWebSocketMessage(ws as any, message);
      } else if (ws.data && 'connectionKey' in ws.data) {
        handleChatWebSocketMessage(ws as any, message);
      }
    },
    close(ws) {
      if (ws.data && 'auctionRooms' in ws.data) {
        handleAuctionWebSocketClose(ws as any);
      } else if (ws.data && 'connectionKey' in ws.data) {
        handleChatWebSocketClose(ws as any);
      }
    },
  },
  port: env.PORT,
  hostname: '0.0.0.0',
});

console.log(`Server running on http://localhost:${env.PORT}`);
console.log(`WebSocket Auction: ws://localhost:${env.PORT}/ws/auction`);
console.log(`WebSocket Chat: ws://localhost:${env.PORT}/ws/chat`);
console.log(`API Documentation: http://localhost:${env.PORT}/docs`);
console.log(`OpenAPI Spec: http://localhost:${env.PORT}/openapi.json`);

initAuctionScheduler();

process.on('SIGTERM', () => {
  console.log('SIGTERM received, shutting down gracefully...');
  server.stop();
  process.exit(0);
});

process.on('SIGINT', () => {
  console.log('SIGINT received, shutting down gracefully...');
  server.stop();
  process.exit(0);
});

export default server;