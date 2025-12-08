import { createDatabasePool } from '@/config/db';
import { AuctionService } from './auction.service';

export class AuctionScheduler {
  private auctionService: AuctionService;
  private activateInterval: NodeJS.Timeout | null = null;
  private endInterval: NodeJS.Timeout | null = null;

  constructor() {
    const db = createDatabasePool();
    this.auctionService = new AuctionService(db);
  }

  start() {
    console.log('[AuctionScheduler] Starting auction scheduler...');
    this.activateInterval = setInterval(async () => {
      try {
        await this.auctionService.activateScheduledAuctions();
      } catch (error) {
        console.error('[AuctionScheduler] Error activating auctions:', error);
      }
    }, 1000);

    this.endInterval = setInterval(async () => {
      try {
        await this.auctionService.endExpiredAuctions();
      } catch (error) {
        console.error('[AuctionScheduler] Error ending auctions:', error);
      }
    }, 1000);

    console.log('[AuctionScheduler] Auction scheduler started successfully');
  }

  stop() {
    console.log('[AuctionScheduler] Stopping auction scheduler...');

    if (this.activateInterval) {
      clearInterval(this.activateInterval);
      this.activateInterval = null;
    }

    if (this.endInterval) {
      clearInterval(this.endInterval);
      this.endInterval = null;
    }

    console.log('[AuctionScheduler] Auction scheduler stopped');
  }
}

let schedulerInstance: AuctionScheduler | null = null;

export function getAuctionScheduler(): AuctionScheduler {
  if (!schedulerInstance) {
    schedulerInstance = new AuctionScheduler();
  }
  return schedulerInstance;
}

export function initAuctionScheduler() {
  const scheduler = getAuctionScheduler();
  scheduler.start();

  process.on('SIGTERM', () => {
    scheduler.stop();
  });

  process.on('SIGINT', () => {
    scheduler.stop();
    process.exit(0);
  });

  return scheduler;
}
