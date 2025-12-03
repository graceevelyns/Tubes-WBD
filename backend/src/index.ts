import app from './app';
import { env } from '@/config/env';
import { createDatabasePool } from '@/config/db';

// Initialize database connection
createDatabasePool();

console.log(`Starting Nimonspedia Backend API...`);
console.log(`Environment: ${env.NODE_ENV}`);
console.log(`Port: ${env.PORT}`);
console.log(`Database: ${env.DB_HOST}:${env.DB_PORT}/${env.DB_NAME}`);

console.log(`Server running on http://localhost:${env.PORT}`);
console.log(`API Documentation: http://localhost:${env.PORT}/docs`);
console.log(`OpenAPI Spec: http://localhost:${env.PORT}/openapi.json`);
export default {
  port: env.PORT,
  hostname: '0.0.0.0',
  fetch: app.fetch,
};