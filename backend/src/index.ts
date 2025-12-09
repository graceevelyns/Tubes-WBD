import app from './app';
import { env } from '@/config/env';
import { createDatabasePool } from '@/config/db';
import { initAuctionScheduler } from '@/domains/auction/auction.scheduler';
import {
  handleAuctionWebSocketOpen,
  handleAuctionWebSocketMessage,
  handleAuctionWebSocketClose,
  type AuctionWebSocketData
} from '@/domains/auction/auction.websocket';
import {
  handleChatWebSocketOpen,
  handleChatWebSocketMessage,
  handleChatWebSocketClose,
  type ChatWebSocketData 
} from '@/domains/chat/chat.websocket';
createDatabasePool();
initAuctionScheduler();

console.log(`Starting Nimonspedia Backend API...`);
console.log(`Environment: ${env.NODE_ENV}`);
console.log(`Port: ${env.PORT}`);
console.log(`Database: ${env.DB_HOST}:${env.DB_PORT}/${env.DB_NAME}`);

type CombinedWebSocketData = 
  | ({ type: 'auction' } & AuctionWebSocketData)
  | ({ type: 'chat' } & ChatWebSocketData);

const server = Bun.serve<CombinedWebSocketData>({
  port: env.PORT,
  hostname: '0.0.0.0',
  fetch(req, server) {
    const url = new URL(req.url);
    if (url.pathname === '/ws/auction') {
      const success = server.upgrade(req, {
        data: {
          type: 'auction',
          auctionRooms: new Set<number>(),
        },
      });

      if (success) {
        return;
      }

      return new Response('Upgrade failed', { status: 500 });
    }
    if (url.pathname === '/ws/chat') {
      console.log('[Server] Chat WebSocket upgrade attempt');

      const token = url.searchParams.get('token');
      const cookieHeader = req.headers.get('Cookie') || '';

      console.log('[Server] Token from query:', !!token);
      console.log('[Server] Cookie header present:', !!cookieHeader);

      const success = server.upgrade(req, {
        data: {
          type: 'chat',
          userId: 0,
          role: 'buyer' as 'buyer' | 'seller',
          connectionKey: 'pending',
          token,
          cookieHeader, 
        } as CombinedWebSocketData,
      });

      if (success) {
        console.log('[Server] Chat WebSocket upgrade successful (pending auth)');
        return undefined;
      }

      return new Response('Chat Upgrade failed', { status: 500 });
    }
    return app.fetch(req, server);
  },
  websocket: {
    open(ws) {
      if (ws.data.type === 'auction') {
        handleAuctionWebSocketOpen(ws as any);
      } else if (ws.data.type === 'chat') {
        handleChatWebSocketOpen(ws as any);
      }
    },
    message(ws, message) {
      if (ws.data.type === 'auction') {
        handleAuctionWebSocketMessage(ws as any, message);
      } else if (ws.data.type === 'chat') {
        handleChatWebSocketMessage(ws as any, message);
      }
    },
    close(ws) {
      if (ws.data.type === 'auction') {
        handleAuctionWebSocketClose(ws as any);
      } else if (ws.data.type === 'chat') {
        handleChatWebSocketClose(ws as any);
      }
    },
  },
});

console.log(`Server running on http://localhost:${env.PORT}`);
console.log(`API Documentation: http://localhost:${env.PORT}/docs`);
console.log(`OpenAPI Spec: http://localhost:${env.PORT}/openapi.json`);
console.log(`WebSocket Server: ws://localhost:${env.PORT}/ws/auction`);