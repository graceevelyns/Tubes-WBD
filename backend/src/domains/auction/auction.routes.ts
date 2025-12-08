import { OpenAPIHono, createRoute, z } from '@hono/zod-openapi';
import { AuctionController } from './auction.controller';
import { authMiddleware } from '@/middlewares/auth.middleware';
import { createAuctionSchema, placeBidSchema } from './auction.types';
import { createDatabasePool } from '@/config/db';

export function createAuctionRouter(): OpenAPIHono {
  const router = new OpenAPIHono();
  const controller = new AuctionController(createDatabasePool());
  const successResponseSchema = z.object({
    success: z.boolean(),
    data: z.any(),
    timestamp: z.string(),
    requestId: z.string().optional(),
  });

  const errorResponseSchema = z.object({
    success: z.boolean().default(false),
    error: z.object({
      message: z.string(),
      code: z.string().optional(),
      details: z.any().optional(),
    }),
    timestamp: z.string(),
    requestId: z.string().optional(),
  });

  const getAuctionsRoute = createRoute({
    method: 'get',
    path: '/',
    tags: ['Auctions'],
    summary: 'Get list of auctions',
    description: 'Retrieve paginated list of active and scheduled auctions with optional filters',
    request: {
      query: z.object({
        page: z.string().optional().default('1'),
        limit: z.string().optional().default('10'),
        search: z.string().optional().default(''),
        status: z.enum(['active', 'scheduled']).optional(),
      }),
    },
    responses: {
      200: {
        description: 'Auctions retrieved successfully',
        content: {
          'application/json': {
            schema: successResponseSchema,
          },
        },
      },
      500: {
        description: 'Server error',
        content: {
          'application/json': {
            schema: errorResponseSchema,
          },
        },
      },
    },
  });

  router.openapi(getAuctionsRoute, controller.getAuctions as any);

  const getAuctionDetailRoute = createRoute({
    method: 'get',
    path: '/{id}',
    tags: ['Auctions'],
    summary: 'Get auction detail',
    description: 'Retrieve detailed information about a specific auction including bid history',
    request: {
      params: z.object({
        id: z.string().regex(/^\d+$/, 'Must be a valid number'),
      }),
    },
    responses: {
      200: {
        description: 'Auction detail retrieved successfully',
        content: {
          'application/json': {
            schema: successResponseSchema,
          },
        },
      },
      404: {
        description: 'Auction not found',
        content: {
          'application/json': {
            schema: errorResponseSchema,
          },
        },
      },
      500: {
        description: 'Server error',
        content: {
          'application/json': {
            schema: errorResponseSchema,
          },
        },
      },
    },
  });

  router.openapi(getAuctionDetailRoute, controller.getAuctionDetail as any);

  const getBidHistoryRoute = createRoute({
    method: 'get',
    path: '/{id}/bids',
    tags: ['Auctions'],
    summary: 'Get bid history',
    description: 'Retrieve paginated bid history for a specific auction',
    request: {
      params: z.object({
        id: z.string().regex(/^\d+$/, 'Must be a valid number'),
      }),
      query: z.object({
        limit: z.string().optional().default('10'),
        offset: z.string().optional().default('0'),
      }),
    },
    responses: {
      200: {
        description: 'Bid history retrieved successfully',
        content: {
          'application/json': {
            schema: successResponseSchema,
          },
        },
      },
      404: {
        description: 'Auction not found',
        content: {
          'application/json': {
            schema: errorResponseSchema,
          },
        },
      },
      500: {
        description: 'Server error',
        content: {
          'application/json': {
            schema: errorResponseSchema,
          },
        },
      },
    },
  });

  router.openapi(getBidHistoryRoute, controller.getBidHistory as any);

  router.use('/*', authMiddleware());

  const createAuctionRoute = createRoute({
    method: 'post',
    path: '/',
    tags: ['Auctions'],
    summary: 'Create auction',
    description: 'Create a new auction for a product (sellers only, max 1 active auction per seller)',
    security: [{ Bearer: [] }],
    request: {
      body: {
        content: {
          'application/json': {
            schema: createAuctionSchema,
          },
        },
      },
    },
    responses: {
      201: {
        description: 'Auction created successfully',
        content: {
          'application/json': {
            schema: successResponseSchema,
          },
        },
      },
      400: {
        description: 'Bad request (validation error or seller already has active auction)',
        content: {
          'application/json': {
            schema: errorResponseSchema,
          },
        },
      },
      401: {
        description: 'Unauthorized',
        content: {
          'application/json': {
            schema: errorResponseSchema,
          },
        },
      },
      403: {
        description: 'Forbidden (not a seller)',
        content: {
          'application/json': {
            schema: errorResponseSchema,
          },
        },
      },
      500: {
        description: 'Server error',
        content: {
          'application/json': {
            schema: errorResponseSchema,
          },
        },
      },
    },
  });

  router.openapi(createAuctionRoute, controller.createAuction as any);

  const placeBidRoute = createRoute({
    method: 'post',
    path: '/{id}/bids',
    tags: ['Auctions'],
    summary: 'Place a bid',
    description: 'Place a bid on an active auction (buyers only). Balance will be deducted immediately.',
    security: [{ Bearer: [] }],
    request: {
      params: z.object({
        id: z.string().regex(/^\d+$/, 'Must be a valid number'),
      }),
      body: {
        content: {
          'application/json': {
            schema: z.object({
              bid_amount: z.number().int().positive(),
            }),
          },
        },
      },
    },
    responses: {
      201: {
        description: 'Bid placed successfully',
        content: {
          'application/json': {
            schema: successResponseSchema,
          },
        },
      },
      400: {
        description: 'Bad request (insufficient balance, invalid bid amount, etc.)',
        content: {
          'application/json': {
            schema: errorResponseSchema,
          },
        },
      },
      401: {
        description: 'Unauthorized',
        content: {
          'application/json': {
            schema: errorResponseSchema,
          },
        },
      },
      403: {
        description: 'Forbidden (not a buyer or seller bidding on own auction)',
        content: {
          'application/json': {
            schema: errorResponseSchema,
          },
        },
      },
      404: {
        description: 'Auction not found',
        content: {
          'application/json': {
            schema: errorResponseSchema,
          },
        },
      },
      500: {
        description: 'Server error',
        content: {
          'application/json': {
            schema: errorResponseSchema,
          },
        },
      },
    },
  });

  router.openapi(placeBidRoute, controller.placeBid as any);

  const cancelAuctionRoute = createRoute({
    method: 'post',
    path: '/{id}/cancel',
    tags: ['Auctions'],
    summary: 'Cancel auction',
    description: 'Cancel an auction that has no bids yet (sellers only)',
    security: [{ Bearer: [] }],
    request: {
      params: z.object({
        id: z.string().regex(/^\d+$/, 'Must be a valid number'),
      }),
      body: {
        content: {
          'application/json': {
            schema: z.object({
              reason: z.string().optional(),
            }),
          },
        },
      },
    },
    responses: {
      200: {
        description: 'Auction cancelled successfully',
        content: {
          'application/json': {
            schema: successResponseSchema,
          },
        },
      },
      400: {
        description: 'Bad request (auction has bids or already ended)',
        content: {
          'application/json': {
            schema: errorResponseSchema,
          },
        },
      },
      401: {
        description: 'Unauthorized',
        content: {
          'application/json': {
            schema: errorResponseSchema,
          },
        },
      },
      403: {
        description: 'Forbidden (not the auction owner)',
        content: {
          'application/json': {
            schema: errorResponseSchema,
          },
        },
      },
      404: {
        description: 'Auction not found',
        content: {
          'application/json': {
            schema: errorResponseSchema,
          },
        },
      },
      500: {
        description: 'Server error',
        content: {
          'application/json': {
            schema: errorResponseSchema,
          },
        },
      },
    },
  });

  router.openapi(cancelAuctionRoute, controller.cancelAuction as any);

  const stopAuctionRoute = createRoute({
    method: 'post',
    path: '/{id}/stop',
    tags: ['Auctions'],
    summary: 'Stop auction',
    description: 'Manually stop an active auction. Creates order if there is a winner.',
    security: [{ Bearer: [] }],
    request: {
      params: z.object({
        id: z.string().regex(/^\d+$/, 'Must be a valid number'),
      }),
    },
    responses: {
      200: {
        description: 'Auction stopped successfully',
        content: {
          'application/json': {
            schema: successResponseSchema,
          },
        },
      },
      400: {
        description: 'Bad request (auction not active)',
        content: {
          'application/json': {
            schema: errorResponseSchema,
          },
        },
      },
      401: {
        description: 'Unauthorized',
        content: {
          'application/json': {
            schema: errorResponseSchema,
          },
        },
      },
      403: {
        description: 'Forbidden (not the auction owner)',
        content: {
          'application/json': {
            schema: errorResponseSchema,
          },
        },
      },
      404: {
        description: 'Auction not found',
        content: {
          'application/json': {
            schema: errorResponseSchema,
          },
        },
      },
      500: {
        description: 'Server error',
        content: {
          'application/json': {
            schema: errorResponseSchema,
          },
        },
      },
    },
  });

  router.openapi(stopAuctionRoute, controller.stopAuction as any);

  return router;
}