import { serve } from 'bun';
import app from './app';
import { env } from '@/config/env';

console.log(`Starting Nimonspedia Backend API...`);
console.log(`Environment: ${env.NODE_ENV}`);
console.log(`Port: ${env.PORT}`);

const server = serve({
  fetch: app.fetch,
  port: env.PORT,
  hostname: '0.0.0.0',
});

console.log(`Server running on http://localhost:${env.PORT}`);
console.log(`API Documentation: http://localhost:${env.PORT}/docs`);
console.log(`OpenAPI Spec: http://localhost:${env.PORT}/openapi.json`);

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