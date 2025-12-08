import { Context } from 'hono';
import { AuctionService } from './auction.service';
import { createSuccessResponse, createErrorResponse } from '@/core/responses';
import { AppError } from '@/core/error';

export class AuctionController {
  private auctionService: AuctionService;

  constructor(db: any) {
    this.auctionService = new AuctionService(db);
  }

  getAuctions = async (c: Context) => {
    try {
      const page = parseInt(c.req.query('page') || '1');
      const limit = parseInt(c.req.query('limit') || '10');
      const search = c.req.query('search') || '';
      const status = c.req.query('status') as 'active' | 'scheduled' | undefined;

      const result = await this.auctionService.getAuctions(page, limit, search, status);

      return c.json(createSuccessResponse(result, c.get('requestId')));
    } catch (error) {
      if (error instanceof AppError) {
        return c.json(createErrorResponse(error.message, String(error.statusCode)), error.statusCode as any);
      }
      return c.json(createErrorResponse('Internal server error', '500'), 500);
    }
  };

  getAuctionDetail = async (c: Context) => {
    try {
      const auctionId = parseInt(c.req.param('id'));
      const userId = c.get('user')?.id;

      const result = await this.auctionService.getAuctionDetail(auctionId, userId);

      return c.json(createSuccessResponse(result, c.get('requestId')));
    } catch (error) {
      if (error instanceof AppError) {
        return c.json(createErrorResponse(error.message, String(error.statusCode)), error.statusCode as any);
      }
      return c.json(createErrorResponse('Internal server error', '500'), 500);
    }
  };

  createAuction = async (c: Context) => {
    try {
      const user = c.get('user');
      if (!user) {
        return c.json(createErrorResponse('Unauthorized', '401'), 401);
      }

      if (user.role !== 'seller') {
        return c.json(createErrorResponse('Only sellers can create auctions', '403'), 403);
      }

      const body = await c.req.json();
      const auction = await this.auctionService.createAuction(body, user.id);

      return c.json(createSuccessResponse({ auction }, c.get('requestId')), 201);
    } catch (error) {
      if (error instanceof AppError) {
        return c.json(createErrorResponse(error.message, String(error.statusCode)), error.statusCode as any);
      }
      return c.json(createErrorResponse('Internal server error', '500'), 500);
    }
  };

  placeBid = async (c: Context) => {
    try {
      const user = c.get('user');
      if (!user) {
        return c.json(createErrorResponse('Unauthorized', '401'), 401);
      }

      if (user.role !== 'buyer') {
        return c.json(createErrorResponse('Only buyers can place bids', '403'), 403);
      }

      const auctionId = parseInt(c.req.param('id'));
      const body = await c.req.json();

      const bid = await this.auctionService.placeBid(
        {
          auction_id: auctionId,
          bid_amount: body.bid_amount,
        },
        user.id
      );

      return c.json(createSuccessResponse({ bid }, c.get('requestId')), 201);
    } catch (error) {
      if (error instanceof AppError) {
        return c.json(createErrorResponse(error.message, String(error.statusCode)), error.statusCode as any);
      }
      return c.json(createErrorResponse('Internal server error', '500'), 500);
    }
  };

  getBidHistory = async (c: Context) => {
    try {
      const auctionId = parseInt(c.req.param('id'));
      const limit = parseInt(c.req.query('limit') || '10');
      const offset = parseInt(c.req.query('offset') || '0');

      const result = await this.auctionService.getBidHistory(auctionId, limit, offset);

      return c.json(createSuccessResponse(result, c.get('requestId')));
    } catch (error) {
      if (error instanceof AppError) {
        return c.json(createErrorResponse(error.message, String(error.statusCode)), error.statusCode as any);
      }
      return c.json(createErrorResponse('Internal server error', '500'), 500);
    }
  };

  cancelAuction = async (c: Context) => {
    try {
      const user = c.get('user');
      if (!user) {
        return c.json(createErrorResponse('Unauthorized', '401'), 401);
      }

      if (user.role !== 'seller') {
        return c.json(createErrorResponse('Only sellers can cancel auctions', '403'), 403);
      }

      const auctionId = parseInt(c.req.param('id'));
      const body = await c.req.json();

      const auction = await this.auctionService.cancelAuction(
        {
          auction_id: auctionId,
          reason: body.reason,
        },
        user.id
      );

      return c.json(createSuccessResponse({ auction }, c.get('requestId')));
    } catch (error) {
      if (error instanceof AppError) {
        return c.json(createErrorResponse(error.message, String(error.statusCode)), error.statusCode as any);
      }
      return c.json(createErrorResponse('Internal server error', '500'), 500);
    }
  };

  stopAuction = async (c: Context) => {
    try {
      const user = c.get('user');
      if (!user) {
        return c.json(createErrorResponse('Unauthorized', '401'), 401);
      }

      if (user.role !== 'seller') {
        return c.json(createErrorResponse('Only sellers can stop auctions', '403'), 403);
      }

      const auctionId = parseInt(c.req.param('id'));

      const auction = await this.auctionService.stopAuction(
        {
          auction_id: auctionId,
        },
        user.id
      );

      return c.json(createSuccessResponse({ auction }, c.get('requestId')));
    } catch (error) {
      if (error instanceof AppError) {
        return c.json(createErrorResponse(error.message, String(error.statusCode)), error.statusCode as any);
      }
      return c.json(createErrorResponse('Internal server error', '500'), 500);
    }
  };

  checkProductAuctionStatus = async (c: Context) => {
    try {
      const productId = parseInt(c.req.param('productId'));

      const inAuction = await this.auctionService.checkProductInAuction(productId);

      return c.json(createSuccessResponse({ in_auction: inAuction }, c.get('requestId')));
    } catch (error) {
      if (error instanceof AppError) {
        return c.json(createErrorResponse(error.message, String(error.statusCode)), error.statusCode as any);
      }
      return c.json(createErrorResponse('Internal server error', '500'), 500);
    }
  };
}
