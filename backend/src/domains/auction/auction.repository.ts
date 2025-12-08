import { Pool } from 'pg';
import {
  Auction,
  AuctionWithDetails,
  AuctionBid,
  AuctionBidWithBidder,
  CreateAuctionInput,
  AuctionStatus
} from './auction.types';

export class AuctionRepository {
  constructor(private db: Pool) {}

  async createAuction(input: CreateAuctionInput, storeId: number): Promise<Auction> {
    const query = `
      INSERT INTO auctions (
        product_id,
        starting_price,
        current_price,
        min_increment,
        quantity,
        start_time,
        status
      )
      VALUES ($1, $2, $2, $3, $4, $5,
        CASE
          WHEN $5::timestamp <= NOW() THEN 'active'::text
          ELSE 'scheduled'::text
        END
      )
      RETURNING *
    `;

    const values = [
      input.product_id,
      input.starting_price,
      input.min_increment,
      input.quantity,
      input.start_time,
    ];

    const result = await this.db.query(query, values);
    return result.rows[0];
  }

  async getAuctionById(auctionId: number): Promise<AuctionWithDetails | null> {
    const query = `
      SELECT
        a.*,
        p.product_name,
        p.description as product_description,
        p.main_image_path,
        s.store_id,
        s.store_name,
        COUNT(DISTINCT ab.bid_id) as total_bids,
        COUNT(DISTINCT ab.bidder_id) as unique_bidders,
        MAX(ab.bid_time) as last_bid_time
      FROM auctions a
      JOIN product p ON a.product_id = p.product_id
      JOIN store s ON p.store_id = s.store_id
      LEFT JOIN auction_bids ab ON a.auction_id = ab.auction_id AND ab.is_deleted = FALSE
      WHERE a.auction_id = $1 AND a.is_deleted = FALSE
      GROUP BY a.auction_id, p.product_id, s.store_id
    `;

    const result = await this.db.query(query, [auctionId]);
    return result.rows[0] || null;
  }

  async getAuctions(
    page: number = 1,
    limit: number = 10,
    search: string = '',
    status?: AuctionStatus
  ): Promise<{ auctions: AuctionWithDetails[]; total: number }> {
    const offset = (page - 1) * limit;

    let whereConditions = ['a.is_deleted = FALSE'];
    const params: any[] = [];
    let paramIndex = 1;

    if (search) {
      whereConditions.push(`(p.product_name ILIKE $${paramIndex} OR s.store_name ILIKE $${paramIndex})`);
      params.push(`%${search}%`);
      paramIndex++;
    }

    if (status) {
      whereConditions.push(`a.status = $${paramIndex}`);
      params.push(status);
      paramIndex++;
    }

    const whereClause = whereConditions.join(' AND ');

    const countQuery = `
      SELECT COUNT(DISTINCT a.auction_id) as total
      FROM auctions a
      JOIN product p ON a.product_id = p.product_id
      JOIN store s ON p.store_id = s.store_id
      WHERE ${whereClause}
    `;

    const countResult = await this.db.query(countQuery, params);
    const total = parseInt(countResult.rows[0].total);

    const query = `
      SELECT
        a.*,
        p.product_name,
        p.description as product_description,
        p.main_image_path,
        s.store_id,
        s.store_name,
        COUNT(DISTINCT ab.bid_id) as total_bids,
        COUNT(DISTINCT ab.bidder_id) as unique_bidders,
        MAX(ab.bid_time) as last_bid_time
      FROM auctions a
      JOIN product p ON a.product_id = p.product_id
      JOIN store s ON p.store_id = s.store_id
      LEFT JOIN auction_bids ab ON a.auction_id = ab.auction_id AND ab.is_deleted = FALSE
      WHERE ${whereClause}
      GROUP BY a.auction_id, p.product_id, s.store_id
      ORDER BY
        CASE
          WHEN a.status = 'active' THEN 1
          WHEN a.status = 'scheduled' THEN 2
          ELSE 3
        END,
        a.start_time DESC
      LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
    `;

    params.push(limit, offset);
    const result = await this.db.query(query, params);

    return {
      auctions: result.rows,
      total,
    };
  }

  async getActiveAuctionByStoreId(storeId: number): Promise<Auction | null> {
    const query = `
      SELECT a.*
      FROM auctions a
      JOIN product p ON a.product_id = p.product_id
      WHERE p.store_id = $1
        AND a.status IN ('active', 'scheduled')
        AND a.is_deleted = FALSE
      LIMIT 1
    `;

    const result = await this.db.query(query, [storeId]);
    return result.rows[0] || null;
  }

  async placeBid(auctionId: number, bidderId: number, bidAmount: number): Promise<AuctionBid> {
    const query = `
      INSERT INTO auction_bids (auction_id, bidder_id, bid_amount)
      VALUES ($1, $2, $3)
      RETURNING *
    `;

    const result = await this.db.query(query, [auctionId, bidderId, bidAmount]);
    return result.rows[0];
  }

  async updateAuctionPrice(auctionId: number, newPrice: number): Promise<Auction> {
    const query = `
      UPDATE auctions
      SET current_price = $1,
          end_time = NOW() + INTERVAL '15 seconds'
      WHERE auction_id = $2
      RETURNING *
    `;

    const result = await this.db.query(query, [newPrice, auctionId]);
    return result.rows[0];
  }

  async getBidHistory(
    auctionId: number,
    limit: number = 10,
    offset: number = 0
  ): Promise<AuctionBidWithBidder[]> {
    const query = `
      SELECT
        ab.*,
        u.name as bidder_name
      FROM auction_bids ab
      JOIN users u ON ab.bidder_id = u.user_id
      WHERE ab.auction_id = $1 AND ab.is_deleted = FALSE
      ORDER BY ab.bid_time DESC
      LIMIT $2 OFFSET $3
    `;

    const result = await this.db.query(query, [auctionId, limit, offset]);
    return result.rows;
  }

  async getHighestBid(auctionId: number): Promise<AuctionBidWithBidder | null> {
    const query = `
      SELECT
        ab.*,
        u.name as bidder_name
      FROM auction_bids ab
      JOIN users u ON ab.bidder_id = u.user_id
      WHERE ab.auction_id = $1 AND ab.is_deleted = FALSE
      ORDER BY ab.bid_amount DESC, ab.bid_time ASC
      LIMIT 1
    `;

    const result = await this.db.query(query, [auctionId]);
    return result.rows[0] || null;
  }

  async endAuction(auctionId: number, winnerId: number | null): Promise<Auction> {
    const query = `
      UPDATE auctions
      SET status = 'ended',
          end_time = NOW(),
          winner_id = $1
      WHERE auction_id = $2
      RETURNING *
    `;

    const result = await this.db.query(query, [winnerId, auctionId]);
    return result.rows[0];
  }

  async cancelAuction(auctionId: number): Promise<Auction> {
    const query = `
      UPDATE auctions
      SET status = 'cancelled',
          end_time = NOW()
      WHERE auction_id = $1
      RETURNING *
    `;

    const result = await this.db.query(query, [auctionId]);
    return result.rows[0];
  }

  async activateAuction(auctionId: number): Promise<Auction> {
    const query = `
      UPDATE auctions
      SET status = 'active'
      WHERE auction_id = $1
      RETURNING *
    `;

    const result = await this.db.query(query, [auctionId]);
    return result.rows[0];
  }

  async getAuctionsToActivate(): Promise<Auction[]> {
    const query = `
      SELECT *
      FROM auctions
      WHERE status = 'scheduled'
        AND start_time <= NOW()
        AND is_deleted = FALSE
    `;

    const result = await this.db.query(query);
    return result.rows;
  }

  async getAuctionsToEnd(): Promise<AuctionWithDetails[]> {
    const query = `
      SELECT
        a.*,
        p.product_name,
        p.description as product_description,
        p.main_image_path,
        s.store_id,
        s.store_name,
        COUNT(DISTINCT ab.bid_id) as total_bids,
        COUNT(DISTINCT ab.bidder_id) as unique_bidders,
        MAX(ab.bid_time) as last_bid_time
      FROM auctions a
      JOIN product p ON a.product_id = p.product_id
      JOIN store s ON p.store_id = s.store_id
      LEFT JOIN auction_bids ab ON a.auction_id = ab.auction_id AND ab.is_deleted = FALSE
      WHERE a.status = 'active'
        AND a.end_time IS NOT NULL
        AND a.end_time <= NOW()
        AND a.is_deleted = FALSE
      GROUP BY a.auction_id, p.product_id, s.store_id
    `;

    const result = await this.db.query(query);
    return result.rows;
  }

  async isProductInAuction(productId: number): Promise<boolean> {
    const query = `
      SELECT EXISTS(
        SELECT 1 FROM auctions
        WHERE product_id = $1
          AND status IN ('active', 'scheduled')
          AND is_deleted = FALSE
      ) as exists
    `;

    const result = await this.db.query(query, [productId]);
    return result.rows[0].exists;
  }

  async getUserBidOnAuction(auctionId: number, userId: number): Promise<AuctionBid | null> {
    const query = `
      SELECT *
      FROM auction_bids
      WHERE auction_id = $1
        AND bidder_id = $2
        AND is_deleted = FALSE
      ORDER BY bid_amount DESC
      LIMIT 1
    `;

    const result = await this.db.query(query, [auctionId, userId]);
    return result.rows[0] || null;
  }

  async getAuctionsWonByUser(userId: number): Promise<AuctionWithDetails[]> {
    const query = `
      SELECT
        a.*,
        p.product_name,
        p.description as product_description,
        p.main_image_path,
        s.store_id,
        s.store_name,
        COUNT(DISTINCT ab.bid_id) as total_bids,
        COUNT(DISTINCT ab.bidder_id) as unique_bidders,
        MAX(ab.bid_time) as last_bid_time
      FROM auctions a
      JOIN product p ON a.product_id = p.product_id
      JOIN store s ON p.store_id = s.store_id
      LEFT JOIN auction_bids ab ON a.auction_id = ab.auction_id AND ab.is_deleted = FALSE
      WHERE a.winner_id = $1 AND a.is_deleted = FALSE
      GROUP BY a.auction_id, p.product_id, s.store_id
      ORDER BY a.end_time DESC
    `;

    const result = await this.db.query(query, [userId]);
    return result.rows;
  }
}
