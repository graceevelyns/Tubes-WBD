import { OpenAPIHono } from '@hono/zod-openapi';

export function createChatRouter(): OpenAPIHono {
  const router = new OpenAPIHono();

  // Chat routes will be implemented here
  router.get('/chats', async (c) => {
    return c.json({ message: 'Chat routes coming soon' });
  });

  return router;
}