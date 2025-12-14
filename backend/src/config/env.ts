import { z } from 'zod';

const envSchema = z.object({
  DB_HOST: z.string().default('localhost'),
  DB_PORT: z.string().transform(Number).default(5432),
  DB_NAME: z.string().default('nimonspedia'),
  DB_USER: z.string().default('postgres'),
  DB_PASSWORD: z.string().default('postgres'),
  
  // JWT
  JWT_SECRET: z.string().min(10, 'JWT_SECRET must be at least 10 characters'),
  JWT_REFRESH_SECRET: z.string().optional(),
  
  // Application
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  APP_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.string().transform(Number).default(8000),
  APP_PORT: z.string().transform(Number).default(3000),
  APP_HOST: z.string().default('0.0.0.0'),
  
  // CORS
  CORS_ORIGIN: z.string().default('*'),
  
  // Rate Limiting
  RATE_LIMIT_MAX: z.string().transform(Number).default(100),
  RATE_LIMIT_WINDOW_MS: z.string().transform(Number).default(60000),

  // Redis
  REDIS_HOST: z.string().default('redis'),
  REDIS_PORT: z.string().transform(Number).default(6379),

  VAPID_PUBLIC_KEY: z.string().optional(),
  VAPID_PRIVATE_KEY: z.string().optional(),
  VAPID_SUBJECT: z.string().optional(),

  PAYMENT_WEBHOOK_SECRET: z.string().default('mock-webhook-secret'),
  MOCK_PAYMENT_GATEWAY_SECRET: z.string().default('mock-gateway-secret'),
  MOCK_PAYMENT_BASE_URL: z.string().default('https://mock-gateway.local/pay'),
});

export type Env = z.infer<typeof envSchema>;

function parseEnv(): Env {
  const parsed = envSchema.safeParse(process.env);
  
  if (!parsed.success) {
    console.error('Invalid environment variables:');
    console.error(parsed.error.format());
    process.exit(1);
  }
  
  return parsed.data;
}

export const env = parseEnv();

console.log(`Environment: ${env.APP_ENV}`);
console.log(`Starting server on ${env.APP_HOST}:${env.APP_PORT}`);
console.log(`Database: ${env.DB_HOST}:${env.DB_PORT}/${env.DB_NAME}`);
