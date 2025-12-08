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
      const userIdParam = url.searchParams.get('userId');
      const roleParam = url.searchParams.get('role');

      if (!userIdParam || !roleParam) {
        return new Response('Unauthorized: Missing userId or role', { status: 401 });
      }

      const userId = parseInt(userIdParam);
      const role = roleParam as 'buyer' | 'seller';
      const connectionKey = `${role}_${userId}`;

      const success = server.upgrade(req, {
        data: {
          type: 'chat',
          userId,
          role,
          connectionKey,
        } as CombinedWebSocketData,
      });

      if (success) return undefined;
      return new Response('Chat Upgrade failed', { status: 500 });
    }
    return app.fetch(req, server);
  },
  websocket: {
    open(ws) {
      if (ws.data.type === 'auction') {
        handleAuctionWebSocketOpen;
      } else if (ws.data.type === 'chat') {
        handleChatWebSocketOpen;
      }
    },
    message(ws) {
      if (ws.data.type === 'auction') {
        handleAuctionWebSocketMessage;
      } else if (ws.data.type === 'chat') {
        handleChatWebSocketMessage;
      }
    },
    close(ws) {
      if (ws.data.type === 'auction') {
        handleAuctionWebSocketClose;
      } else if (ws.data.type === 'chat') {
        handleChatWebSocketClose;
      }
    },
  },
});

console.log(`Server running on http://localhost:${env.PORT}`);
console.log(`API Documentation: http://localhost:${env.PORT}/docs`);
console.log(`OpenAPI Spec: http://localhost:${env.PORT}/openapi.json`);
console.log(`WebSocket Server: ws://localhost:${env.PORT}/ws/auction`);