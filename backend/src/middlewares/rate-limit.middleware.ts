import { MiddlewareHandler } from 'hono';
import { env } from '@/config/env';
import { RateLimitError } from '@/core/error';
import { createErrorResponse } from '@/core/responses';

const rateLimiter = new Map<string, { count: number; resetTime: number }>();

export function rateLimitMiddleware(
  maxRequests: number = env.RATE_LIMIT_MAX,
  windowMs: number = env.RATE_LIMIT_WINDOW_MS
): MiddlewareHandler {
  return async (c, next) => {
    const ip = c.req.header('x-forwarded-for') || c.req.header('x-real-ip') || 'unknown';
    const now = Date.now();
    
    // Clean expired entries
    for (const [key, value] of rateLimiter.entries()) {
      if (now > value.resetTime) {
        rateLimiter.delete(key);
      }
    }
    
    const current = rateLimiter.get(ip);
    
    if (!current) {
      rateLimiter.set(ip, { count: 1, resetTime: now + windowMs });
      await next();
      return;
    }
    
    if (now > current.resetTime) {
      rateLimiter.set(ip, { count: 1, resetTime: now + windowMs });
      await next();
      return;
    }
    
    if (current.count >= maxRequests) {
      const remainingTime = Math.ceil((current.resetTime - now) / 1000);
      
      c.header('X-RateLimit-Limit', maxRequests.toString());
      c.header('X-RateLimit-Remaining', '0');
      c.header('X-RateLimit-Reset', remainingTime.toString());
      
      return c.json(
        createErrorResponse(
          `Rate limit exceeded. Try again in ${remainingTime} seconds`,
          'RATE_LIMIT_EXCEEDED'
        ),
        429
      );
    }
    
    current.count++;
    
    c.header('X-RateLimit-Limit', maxRequests.toString());
    c.header('X-RateLimit-Remaining', (maxRequests - current.count).toString());
    c.header('X-RateLimit-Reset', Math.ceil((current.resetTime - now) / 1000).toString());
    
    await next();
  };
}