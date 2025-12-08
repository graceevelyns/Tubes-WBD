import { query, queryOne } from '@/config/db';

export type AdminRecord = {
  user_id: number;
  email: string;
  password: string;
  role: string;
  name?: string;
};

const ADMIN_ROLE = 'ADMIN';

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
}