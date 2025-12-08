import { query, queryOne } from '@/config/db';

export type AdminRecord = {
  user_id: number;
  email: string;
  password: string;
  role: string;
  name?: string;
};

export type UserListItem = {
  id: number;
  name: string;
  email: string;
  role: string;
  balance: number;
  created_at: string;
};

export type FeatureFlagRecord = {
  feature_name: 'checkout_enabled' | 'chat_enabled' | 'auction_enabled';
  is_enabled: boolean;
  reason: string | null;
};

const ADMIN_ROLE = 'ADMIN';
const PAGE_SIZE = 10;

export class AdminRepository {
  async findByEmail(email: string): Promise<AdminRecord | null> {
    return queryOne<AdminRecord>(
      `SELECT user_id, email, password, role, name
       FROM users
       WHERE email = $1 AND role = $2 AND is_deleted = FALSE
       LIMIT 1`,
      [email, ADMIN_ROLE]
    );
  }

  async listUsers(params: { search?: string; role?: string; page?: number }) {
    const page = Math.max(1, params.page || 1);
    const limit = PAGE_SIZE;
    const offset = (page - 1) * limit;

    const search = params.search?.trim() || '';
    const role = params.role?.toUpperCase() || '';

    const filters: string[] = ['is_deleted = FALSE'];
    const values: any[] = [];

    if (search) {
      values.push(`%${search}%`);
      filters.push(`(LOWER(name) LIKE LOWER($${values.length}) OR LOWER(email) LIKE LOWER($${values.length}))`);
    }

    if (role && ['BUYER', 'SELLER', 'ADMIN'].includes(role)) {
      values.push(role);
      filters.push(`role = $${values.length}`);
    }

    const whereClause = filters.length ? `WHERE ${filters.join(' AND ')}` : '';

    const users = await query<UserListItem>(
      `SELECT user_id AS id, name, email, role, balance, created_at
       FROM users
       ${whereClause}
       ORDER BY created_at DESC
       LIMIT ${limit} OFFSET ${offset}`,
      values
    );

    const countRes = await queryOne<{ count: string }>(
      `SELECT COUNT(*) AS count FROM users ${whereClause}`,
      values
    );
    const totalItems = Number(countRes?.count || 0);
    const totalPages = Math.max(1, Math.ceil(totalItems / limit));

    return { users, page, totalPages, totalItems, limit };
  }

  async getUserFlags(userId: number): Promise<FeatureFlagRecord[]> {
    return query<FeatureFlagRecord>(
      `SELECT feature_name, is_enabled, reason
       FROM user_feature_access
       WHERE user_id = $1`,
      [userId]
    );
  }

  async upsertUserFlags(userId: number, flags: FeatureFlagRecord[]) {
    for (const flag of flags) {
      await query(
        `DELETE FROM user_feature_access WHERE user_id = $1 AND feature_name = $2`,
        [userId, flag.feature_name]
      );
      await query(
        `INSERT INTO user_feature_access (user_id, feature_name, is_enabled, reason, updated_at)
         VALUES ($1, $2, $3, $4, NOW())`,
        [userId, flag.feature_name, flag.is_enabled, flag.reason || null]
      );
    }
  }

  async getGlobalFlags(): Promise<FeatureFlagRecord[]> {
    return query<FeatureFlagRecord>(
      `SELECT feature_name, is_enabled, reason
       FROM user_feature_access
       WHERE user_id IS NULL`
    );
  }

  async upsertGlobalFlags(flags: FeatureFlagRecord[]) {
    for (const flag of flags) {
      await query(
        `DELETE FROM user_feature_access WHERE user_id IS NULL AND feature_name = $1`,
        [flag.feature_name]
      );
      await query(
        `INSERT INTO user_feature_access (user_id, feature_name, is_enabled, reason, updated_at)
         VALUES (NULL, $1, $2, $3, NOW())`,
        [flag.feature_name, flag.is_enabled, flag.reason || null]
      );
    }
  }
}