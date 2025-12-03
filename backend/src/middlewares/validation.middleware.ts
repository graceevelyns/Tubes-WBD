import { MiddlewareHandler } from 'hono';
import { createErrorResponse } from '@/core/responses';

export function validationMiddleware(): MiddlewareHandler {
  return async (c, next) => {
    // Add request ID for tracing
    const requestId = crypto.randomUUID();
    c.set('requestId', requestId);
    
    // Add request logging
    const start = Date.now();
    const method = c.req.method;
    const path = c.req.path;
    
    console.log(`📨 [${requestId}] ${method} ${path} - Started`);
    
    try {
      await next();
    } catch (error: any) {
      console.error(`[${requestId}] ${method} ${path} - Error:`, error);
      
      return c.json(
        createErrorResponse(
          error.message || 'Internal Server Error',
          error.code || 'INTERNAL_ERROR',
          undefined,
          requestId
        ),
        error.statusCode || 500
      );
    }
    
    const duration = Date.now() - start;
    console.log(`[${requestId}] ${method} ${path} - Completed in ${duration}ms`);
  };
}