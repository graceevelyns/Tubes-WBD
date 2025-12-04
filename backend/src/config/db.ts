import pkg from 'pg';
const { Pool } = pkg;
import { env } from './env';

let pool: any | null = null;

export function createDatabasePool(): any {
  if (pool) {
    return pool;
  }

  pool = new Pool({
    host: env.DB_HOST,
    port: env.DB_PORT,
    user: env.DB_USER,
    password: env.DB_PASSWORD,
    database: env.DB_NAME,
    max: 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 2000,
  });

  console.log('Database pool created successfully');
  return pool;
}

export async function getDB(): Promise<any> {
  return createDatabasePool();
}

export async function query<T = any>(
  sql: string, 
  params: any[] = []
): Promise<T[]> {
  const pool = createDatabasePool();
  
  try {
    const result = await pool.query(sql, params);
    return result.rows as T[];
  } catch (error) {
    console.error('Database query error:', error);
    throw error;
  }
}

export async function queryOne<T = any>(
  sql: string, 
  params: any[] = []
): Promise<T | null> {
  const results = await query<T>(sql, params);
  return results.length > 0 ? results[0] : null;
}

export async function healthCheck(): Promise<boolean> {
  try {
    await query('SELECT 1 as health');
    return true;
  } catch (error) {
    console.error('Database health check failed:', error);
    return false;
  }
}

export async function closeDatabasePool(): Promise<void> {
  if (pool) {
    await pool.end();
    pool = null;
    console.log('Database pool closed');
  }
}