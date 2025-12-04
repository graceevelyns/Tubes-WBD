import type { Context } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { createErrorResponse } from './responses';

export class AppError extends Error {
  constructor(
    message: string,
    public statusCode: number = 500,
    public code?: string
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export class ValidationError extends AppError {
  constructor(message: string) {
    super(message, 400, 'VALIDATION_ERROR');
    this.name = 'ValidationError';
  }
}

export class AuthenticationError extends AppError {
  constructor(message: string = 'Authentication required') {
    super(message, 401, 'AUTHENTICATION_ERROR');
    this.name = 'AuthenticationError';
  }
}

export class AuthorizationError extends AppError {
  constructor(message: string = 'Access denied') {
    super(message, 403, 'AUTHORIZATION_ERROR');
    this.name = 'AuthorizationError';
  }
}

export class NotFoundError extends AppError {
  constructor(message: string = 'Resource not found') {
    super(message, 404, 'NOT_FOUND_ERROR');
    this.name = 'NotFoundError';
  }
}

export class ConflictError extends AppError {
  constructor(message: string) {
    super(message, 409, 'CONFLICT_ERROR');
    this.name = 'ConflictError';
  }
}

export class RateLimitError extends AppError {
  constructor(message: string = 'Rate limit exceeded') {
    super(message, 429, 'RATE_LIMIT_ERROR');
    this.name = 'RateLimitError';
  }
}

export function errorHandler(error: Error, c: Context) {
  const requestId = c.get('requestId') || 'unknown';
  
  console.error('Error occurred:', {
    requestId,
    message: error.message,
    stack: error.stack,
    timestamp: new Date().toISOString(),
  });

  if (error instanceof HTTPException) {
    return c.json(
      createErrorResponse(error.message, requestId),
      error.status
    );
  }

  if (error instanceof AppError) {
    return c.json(
      createErrorResponse(error.message, requestId),
      error.statusCode as any
    );
  }

  // Default error response
  return c.json(
    createErrorResponse('Internal server error', requestId),
    500
  );
}