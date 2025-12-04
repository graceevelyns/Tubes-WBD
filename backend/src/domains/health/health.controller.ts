import { healthCheck } from '@/config/db';
import { createSuccessResponse } from '@/core/responses';

class HealthController {
  async getHealth(c: any) {
    const startTime = process.uptime();
    const dbStart = Date.now();
    
    const isDatabaseConnected = await healthCheck();
    const dbLatency = isDatabaseConnected ? Date.now() - dbStart : undefined;
    
    const healthData = {
      status: 'ok',
      timestamp: new Date().toISOString(),
      database: {
        connected: isDatabaseConnected,
        latency: dbLatency,
      },
      uptime: Math.floor(process.uptime()),
      version: '1.0.0',
      environment: process.env.NODE_ENV || 'development',
    };

    return c.json(createSuccessResponse(healthData, c.get('requestId')));
  }
}

export const healthController = new HealthController();