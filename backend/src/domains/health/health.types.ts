import { z } from 'zod';

export const healthSchema = z.object({
  status: z.string(),
  timestamp: z.string(),
  database: z.object({
    connected: z.boolean(),
    latency: z.number().optional(),
  }),
  uptime: z.number(),
  version: z.string(),
  environment: z.string(),
});

export type HealthResponse = z.infer<typeof healthSchema>;