import { OpenAPIHono } from '@hono/zod-openapi';
import { Context } from 'hono';
import type { Env } from '@/config/env';
import { authMiddleware } from '@/middlewares/auth.middleware';
import { validationMiddleware } from '@/middlewares/validation.middleware';

export type AppContext = Context<{ Bindings: Env }>;

export function createRouter() {
  return new OpenAPIHono<{ Bindings: Env }>()
    .use('*', validationMiddleware());
}

export function createAuthRouter() {
  return new OpenAPIHono<{ Bindings: Env }>()
    .use('*', validationMiddleware())
    .use('*', authMiddleware());
}

export function createPublicRouter() {
  return new OpenAPIHono<{ Bindings: Env }>();
}