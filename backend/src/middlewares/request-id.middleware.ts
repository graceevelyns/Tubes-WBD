import type { Context, Next } from 'hono';
import { generateId } from '@/utils/id';

// Attach a stable request ID to both request context and response headers
export async function requestIdMiddleware(c: Context, next: Next) {
  const requestId = c.req.header('x-request-id') || generateId();
  c.set('requestId', requestId);
  c.header('x-request-id', requestId);

  await next();
}
