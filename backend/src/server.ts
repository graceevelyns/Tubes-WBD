import { serve } from 'bun';
import app from './app';
import { env } from '@/config/env';
import { initAuctionScheduler } from '@/domains/auction/auction.scheduler';
import {
  handleAuctionWebSocketOpen,
  handleAuctionWebSocketMessage,
  handleAuctionWebSocketClose,
} from '@/domains/auction/auction.websocket';

console.log(`Starting Nimonspedia Backend API...`);
console.log(`Environment: ${env.NODE_ENV}`);
console.log(`Port: ${env.PORT}`);

const server = serve({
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
    return app.fetch(req, server);
  },
  websocket: {
    open: handleAuctionWebSocketOpen,
    message: handleAuctionWebSocketMessage,
    close: handleAuctionWebSocketClose,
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