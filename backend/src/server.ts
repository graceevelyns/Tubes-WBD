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
import { verifyPhpSession, extractSessionIdFromCookies } from '@/utils/session';

console.log(`Starting Nimonspedia Backend API...`);
console.log(`Environment: ${env.NODE_ENV}`);
console.log(`Port: ${env.PORT}`);

type CombinedWebSocketData = 
  | ({ type: 'auction' } & AuctionWebSocketData)
  | ({ type: 'chat' } & ChatWebSocketData);

const server = serve<CombinedWebSocketData>({
  async fetch(req, server) {
    const url = new URL(req.url);
    if (url.pathname === '/ws/auction') {
      console.log('[Server] WebSocket upgrade attempt:', {
        pathname: url.pathname,
        upgrade: req.headers.get('upgrade'),
        connection: req.headers.get('connection'),
      });

      const cookieHeader = req.headers.get('cookie');
      console.log('[Server] Cookie header:', cookieHeader);

      const sessionId = extractSessionIdFromCookies(cookieHeader);
      
      if (!sessionId) {
        console.log('[Server] No session ID found in cookies');
        return new Response('Unauthorized - No session', { status: 401 });
      }

      console.log('[Server] Found PHP session ID:', sessionId);

      const sessionData = await verifyPhpSession(sessionId);
      
      if (!sessionData || !sessionData.user_id) {
        console.log('[Server] Invalid or expired session');
        return new Response('Unauthorized - Invalid session', { status: 401 });
      }

      console.log('[Server] Session verified for user:', sessionData.user_id);

      const upgraded = server.upgrade(req, {
        data: {
          type: 'auction',
          auctionRooms: new Set<number>(),
          userId: sessionData.user_id,
          role: sessionData.role,
        },
      });
      if (upgraded) {
        console.log('[Server] WebSocket upgrade successful for user:', sessionData.user_id);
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
        handleAuctionWebSocketOpen(ws);
      } else if (ws.data.type === 'chat') {
        handleChatWebSocketOpen(ws);
      }
    },
    message(ws, message) {
      if (ws.data.type === 'auction') {
        handleAuctionWebSocketMessage(ws, message);
      } else if (ws.data.type === 'chat') {
        handleChatWebSocketMessage(ws, message);
      }
    },
    close(ws) {
      if (ws.data.type === 'auction') {
        handleAuctionWebSocketClose(ws);
      } else if (ws.data.type === 'chat') {
        handleChatWebSocketClose(ws);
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