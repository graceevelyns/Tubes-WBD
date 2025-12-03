import { OpenAPIHono } from '@hono/zod-openapi';

export function createAuctionRouter(): OpenAPIHono {
  const router = new OpenAPIHono();

  // Auction routes will be implemented here
  router.get('/auctions', async (c) => {
    return c.json({ message: 'Auction routes coming soon' });
  });

  return router;
}