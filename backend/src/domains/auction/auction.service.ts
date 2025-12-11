import { Pool } from 'pg';
import { AuctionRepository } from './auction.repository';
import {
  CreateAuctionInput,
  PlaceBidInput,
  CancelAuctionInput,
  StopAuctionInput,
  AuctionWithDetails,
  AuctionBidWithBidder,
  Auction,
} from './auction.types';
import { AppError } from '@/core/error';
import { broadcastNewBid, broadcastAuctionEnded, broadcastAuctionActivated, broadcastAuctionCancelled } from './auction.websocket';

export class AuctionService {
  private auctionRepo: AuctionRepository;

  constructor(private db: Pool) {
    this.auctionRepo = new AuctionRepository(db);
  }

  async createAuction(input: CreateAuctionInput, userId: number): Promise<Auction> {
    const storeQuery = await this.db.query(
      'SELECT store_id FROM store WHERE user_id = $1 AND is_deleted = FALSE',
      [userId]
    );

    if (storeQuery.rows.length === 0) {
      throw new AppError('Store not found', 404);
    }

    const storeId = storeQuery.rows[0].store_id;

    const existingAuction = await this.auctionRepo.getActiveAuctionByStoreId(storeId);
    if (existingAuction) {
      throw new AppError('You already have an active auction. Only 1 auction per seller allowed.', 400);
    }

    const productQuery = await this.db.query(
      'SELECT product_id, stock, store_id FROM product WHERE product_id = $1 AND is_deleted = FALSE',
      [input.product_id]
    );

    if (productQuery.rows.length === 0) {
      throw new AppError('Product not found', 404);
    }

    const product = productQuery.rows[0];

    if (product.store_id !== storeId) {
      throw new AppError('You can only create auction for your own products', 403);
    }

    if (input.quantity > product.stock) {
      throw new AppError('Insufficient product stock for auction quantity', 400);
    }

    const startTime = new Date(input.start_time);
    if (startTime < new Date()) {
      throw new AppError('Start time must be in the future', 400);
    }

    const auction = await this.auctionRepo.createAuction(input, storeId);

    await this.db.query(
      'UPDATE product SET stock = stock - $1 WHERE product_id = $2',
      [input.quantity, input.product_id]
    );

    return auction;
  }

  async getAuctions(
    page: number = 1,
    limit: number = 10,
    search: string = '',
    status?: 'active' | 'scheduled'
  ) {
    const result = await this.auctionRepo.getAuctions(page, limit, search, status);

    return {
      auctions: result.auctions,
      pagination: {
        page,
        limit,
        total: result.total,
        totalPages: Math.ceil(result.total / limit),
      },
    };
  }

  async getAuctionDetail(auctionId: number, userId?: number) {
    const auction = await this.auctionRepo.getAuctionById(auctionId);

    if (!auction) {
      throw new AppError('Auction not found', 404);
    }

    const bidHistory = await this.auctionRepo.getBidHistory(auctionId, 10, 0);

    let userBid = null;
    if (userId) {
      userBid = await this.auctionRepo.getUserBidOnAuction(auctionId, userId);
    }

    return {
      auction,
      bidHistory,
      userBid,
    };
  }

  async placeBid(input: PlaceBidInput, userId: number): Promise<AuctionBidWithBidder> {
    const client = await this.db.connect();

    try {
      await client.query('BEGIN');

      const auctionResult = await client.query(
        `SELECT a.*, p.store_id
         FROM auctions a
         JOIN product p ON a.product_id = p.product_id
         WHERE a.auction_id = $1 AND a.is_deleted = FALSE
         FOR UPDATE`,
        [input.auction_id]
      );

      if (auctionResult.rows.length === 0) {
        throw new AppError('Auction not found', 404);
      }

      const auction = auctionResult.rows[0];

      if (auction.status !== 'active') {
        throw new AppError('Auction is not active', 400);
      }

      const storeResult = await client.query(
        'SELECT user_id FROM store WHERE store_id = $1',
        [auction.store_id]
      );

      if (storeResult.rows[0].user_id === userId) {
        throw new AppError('Sellers cannot bid on their own auctions', 403);
      }

      const minBid = auction.current_price + auction.min_increment;
      if (input.bid_amount < minBid) {
        throw new AppError(`Bid must be at least ${minBid}`, 400);
      }

      const userResult = await client.query(
        'SELECT balance FROM users WHERE user_id = $1 FOR UPDATE',
        [userId]
      );

      const userBalance = userResult.rows[0].balance;

      if (userBalance < input.bid_amount) {
        throw new AppError('Insufficient balance', 400);
      }

      const previousHighestBid = await this.auctionRepo.getHighestBid(input.auction_id);

      await client.query(
        'UPDATE users SET balance = balance - $1 WHERE user_id = $2',
        [input.bid_amount, userId]
      );

      if (previousHighestBid && previousHighestBid.bidder_id !== userId) {
        await client.query(
          'UPDATE users SET balance = balance + $1 WHERE user_id = $2',
          [previousHighestBid.bid_amount, previousHighestBid.bidder_id]
        );
      } else if (previousHighestBid && previousHighestBid.bidder_id === userId) {
        await client.query(
          'UPDATE users SET balance = balance + $1 WHERE user_id = $2',
          [previousHighestBid.bid_amount, userId]
        );
      }

      const bidResult = await client.query(
        'INSERT INTO auction_bids (auction_id, bidder_id, bid_amount) VALUES ($1, $2, $3) RETURNING *',
        [input.auction_id, userId, input.bid_amount]
      );

      const bid = bidResult.rows[0];

      await client.query(
        `UPDATE auctions
         SET current_price = $1,
             end_time = NOW() + INTERVAL '15 seconds'
         WHERE auction_id = $2`,
        [input.bid_amount, input.auction_id]
      );

      await client.query('COMMIT');

      const bidderResult = await this.db.query(
        'SELECT name FROM users WHERE user_id = $1',
        [userId]
      );

      const bidWithBidder = {
        ...bid,
        bidder_name: bidderResult.rows[0].name,
      };

      broadcastNewBid(input.auction_id, {
        bid_id: bid.bid_id,
        bidder_id: userId,
        bidder_name: bidderResult.rows[0].name,
        bid_amount: input.bid_amount,
        bid_time: bid.bid_time,
        current_price: input.bid_amount,
        countdown_seconds: 15,
      });

      return bidWithBidder;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async cancelAuction(input: CancelAuctionInput, userId: number): Promise<Auction> {
    const auction = await this.auctionRepo.getAuctionById(input.auction_id);

    if (!auction) {
      throw new AppError('Auction not found', 404);
    }

    const storeResult = await this.db.query(
      'SELECT user_id FROM store WHERE store_id = $1',
      [auction.store_id]
    );

    if (storeResult.rows[0].user_id !== userId) {
      throw new AppError('You can only cancel your own auctions', 403);
    }

    if (auction.status === 'ended' || auction.status === 'cancelled') {
      throw new AppError('Auction already ended or cancelled', 400);
    }

    const cancelledAuction = await this.auctionRepo.cancelAuction(input.auction_id);

    await this.db.query(
      'UPDATE product SET stock = stock + $1 WHERE product_id = $2',
      [auction.quantity, auction.product_id]
    );

    if (auction.total_bids > 0) {
      const bidsResult = await this.db.query(
        'SELECT user_id, amount FROM auction_bid WHERE auction_id = $1',
        [input.auction_id]
      );

      for (const bid of bidsResult.rows) {
        await this.db.query(
          'UPDATE users SET balance = balance + $1 WHERE user_id = $2',
          [bid.amount, bid.user_id]
        );
      }
    }

    broadcastAuctionCancelled(input.auction_id, 'Auction cancelled by seller. All bids refunded.');

    return cancelledAuction;
  }

  async stopAuction(input: StopAuctionInput, userId: number): Promise<Auction> {
    const auction = await this.auctionRepo.getAuctionById(input.auction_id);

    if (!auction) {
      throw new AppError('Auction not found', 404);
    }

    const storeResult = await this.db.query(
      'SELECT user_id FROM store WHERE store_id = $1',
      [auction.store_id]
    );

    if (storeResult.rows[0].user_id !== userId) {
      throw new AppError('You can only stop your own auctions', 403);
    }

    if (auction.status !== 'active') {
      throw new AppError('Only active auctions can be stopped', 400);
    }

    const highestBid = await this.auctionRepo.getHighestBid(input.auction_id);
    const winnerId = highestBid ? highestBid.bidder_id : null;

    const endedAuction = await this.auctionRepo.endAuction(input.auction_id, winnerId);

    if (highestBid) {
      await this.createOrderFromAuction(auction, highestBid);
    } else {
      await this.db.query(
        'UPDATE product SET stock = stock + $1 WHERE product_id = $2',
        [auction.quantity, auction.product_id]
      );
    }

    return endedAuction;
  }

  async getBidHistory(auctionId: number, limit: number = 10, offset: number = 0) {
    const auction = await this.auctionRepo.getAuctionById(auctionId);

    if (!auction) {
      throw new AppError('Auction not found', 404);
    }

    const bids = await this.auctionRepo.getBidHistory(auctionId, limit, offset);

    return {
      bids,
      total: auction.total_bids,
    };
  }

  private async createOrderFromAuction(auction: AuctionWithDetails, winningBid: AuctionBidWithBidder) {
    const client = await this.db.connect();

    try {
      await client.query('BEGIN');

      const buyerResult = await client.query(
        'SELECT address FROM users WHERE user_id = $1',
        [winningBid.bidder_id]
      );

      const shippingAddress = buyerResult.rows[0].address;

      await client.query(
        `INSERT INTO "order" (
          buyer_id,
          store_id,
          product_id,
          total_price,
          shipping_address,
          status,
          confirmed_at
        )
        VALUES ($1, $2, $3, $4, $5, 'approved', NOW())`,
        [
          winningBid.bidder_id,
          auction.store_id,
          auction.product_id,
          winningBid.bid_amount,
          shippingAddress,
        ]
      );

      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async activateScheduledAuctions(): Promise<void> {
    const auctionsToActivate = await this.auctionRepo.getAuctionsToActivate();

    for (const auction of auctionsToActivate) {
      await this.auctionRepo.activateAuction(auction.auction_id);

      broadcastAuctionActivated(auction.auction_id);

      console.log(`[AuctionService] Activated auction ${auction.auction_id}`);
    }
  }

  async endExpiredAuctions(): Promise<void> {
    const auctionsToEnd = await this.auctionRepo.getAuctionsToEnd();

    for (const auction of auctionsToEnd) {
      const highestBid = await this.auctionRepo.getHighestBid(auction.auction_id);
      const winnerId = highestBid ? highestBid.bidder_id : null;

      await this.auctionRepo.endAuction(auction.auction_id, winnerId);

      broadcastAuctionEnded(auction.auction_id, {
        winner_id: winnerId,
        winner_name: highestBid ? highestBid.bidder_name : null,
        final_price: auction.current_price,
        total_bids: auction.total_bids,
      });

      if (highestBid) {
        await this.createOrderFromAuction(auction, highestBid);
        console.log(`[AuctionService] Ended auction ${auction.auction_id} with winner ${winnerId}`);
      } else {
        await this.db.query(
          'UPDATE product SET stock = stock + $1 WHERE product_id = $2',
          [auction.quantity, auction.product_id]
        );
        console.log(`[AuctionService] Ended auction ${auction.auction_id} with no winner`);
      }
    }
  }

  async checkProductInAuction(productId: number): Promise<boolean> {
    return await this.auctionRepo.isProductInAuction(productId);
  }
}
