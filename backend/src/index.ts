import app from './app';
import { env } from '@/config/env';
import { createDatabasePool } from '@/config/db';
import { initAuctionScheduler } from '@/domains/auction/auction.scheduler';
import {
  handleAuctionWebSocketOpen,
  handleAuctionWebSocketMessage,
  handleAuctionWebSocketClose,
} from '@/domains/auction/auction.websocket';

createDatabasePool();
initAuctionScheduler();

console.log(`Starting Nimonspedia Backend API...`);
console.log(`Environment: ${env.NODE_ENV}`);
console.log(`Port: ${env.PORT}`);
console.log(`Database: ${env.DB_HOST}:${env.DB_PORT}/${env.DB_NAME}`);

const server = Bun.serve({
  port: env.PORT,
  hostname: '0.0.0.0',
  fetch(req, server) {
    const url = new URL(req.url);
    if (url.pathname === '/ws/auction') {
      const success = server.upgrade(req, {
        data: {
          auctionRooms: new Set<number>(),
        },
      });

      if (success) {
        return;
      }

      return new Response('Upgrade failed', { status: 500 });
    }
    return app.fetch(req, server);
  },
  websocket: {
    open: handleAuctionWebSocketOpen,
    message: handleAuctionWebSocketMessage,
    close: handleAuctionWebSocketClose,
  },
});

console.log(`Server running on http://localhost:${env.PORT}`);
console.log(`API Documentation: http://localhost:${env.PORT}/docs`);
console.log(`OpenAPI Spec: http://localhost:${env.PORT}/openapi.json`);
console.log(`WebSocket Server: ws://localhost:${env.PORT}/ws/auction`);