import { serve } from 'bun';
import app from './app';
import { env } from '@/config/env';
import { initAuctionScheduler } from '@/domains/auction/auction.scheduler';
import {
  handleAuctionWebSocketOpen,
  handleAuctionWebSocketMessage,
  handleAuctionWebSocketClose,
  type AuctionWebSocketData,
} from '@/domains/auction/auction.websocket';
import { 
  handleChatWebSocketClose, 
  handleChatWebSocketMessage, 
  handleChatWebSocketOpen,
  type ChatWebSocketData,
} from './domains/chat/chat.websocket';

console.log(`Starting Nimonspedia Backend API...`);
console.log(`Environment: ${env.NODE_ENV}`);
console.log(`Port: ${env.PORT}`);

type CombinedWebSocketData = 
  | ({ type: 'auction' } & AuctionWebSocketData)
  | ({ type: 'chat' } & ChatWebSocketData);

const server = serve<CombinedWebSocketData>({
    fetch(req, server) {
    const url = new URL(req.url);
    if (url.pathname === '/ws/auction') {
      console.log('[Server] WebSocket upgrade attempt:', {
        pathname: url.pathname,
        upgrade: req.headers.get('upgrade'),
        connection: req.headers.get('connection'),
      });
      const upgraded = server.upgrade(req, {
        data: {
          type: 'auction',
          auctionRooms: new Set<number>(),
        },
      });
      if (upgraded) {
        console.log('[Server] WebSocket upgrade successful');
        return undefined;
      }
      console.log('[Server] WebSocket upgrade failed');
      return new Response('WebSocket upgrade failed', { status: 400 });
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

      const upgraded = server.upgrade(req, {
        data: {
          type: 'chat',
          userId,
          role,
          connectionKey,
        },
      });
      
      if (upgraded) return undefined;
      return new Response('Chat WS upgrade failed', { status: 400 });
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
  port: env.PORT,
  hostname: '0.0.0.0',
});

console.log(`Server running on http://localhost:${env.PORT}`);
console.log(`WebSocket available at ws://localhost:${env.PORT}/ws/auction`);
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