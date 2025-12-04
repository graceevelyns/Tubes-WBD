import { getDB } from '@/config/db';
import type { User } from './auth.types';

export class AuthRepository {
  async findByEmail(email: string): Promise<(User & { password: string }) | null> {
    const db = await getDB();
    
    const [rows] = await db.execute(
      'SELECT id, email, username, role, password, created_at, updated_at FROM users WHERE email = ?',
      [email]
    );
    
    const users = rows as any[];
    if (users.length === 0) {
      return null;
    }

    const user = users[0];
    return {
      id: user.id,
      email: user.email,
      username: user.username,
      role: user.role,
      password: user.password,
      createdAt: new Date(user.created_at),
      updatedAt: new Date(user.updated_at),
    };
  }

  async findById(id: string): Promise<(User & { password: string }) | null> {
    const db = await getDB();
    
    const [rows] = await db.execute(
      'SELECT id, email, username, role, password, created_at, updated_at FROM users WHERE id = ?',
      [id]
    );
    
    const users = rows as any[];
    if (users.length === 0) {
      return null;
    }

    const user = users[0];
    return {
      id: user.id,
      email: user.email,
      username: user.username,
      role: user.role,
      password: user.password,
      createdAt: new Date(user.created_at),
      updatedAt: new Date(user.updated_at),
    };
  }

  async create(user: Omit<User, 'createdAt' | 'updatedAt'> & { password: string }): Promise<void> {
    const db = await getDB();
    
    await db.execute(
      'INSERT INTO users (id, email, username, role, password, created_at, updated_at) VALUES (?, ?, ?, ?, ?, NOW(), NOW())',
      [user.id, user.email, user.username, user.role, user.password]
    );
  }

  async update(id: string, updates: Partial<Omit<User, 'id' | 'createdAt'> & { password?: string }>): Promise<void> {
    const db = await getDB();
    
    const setClause = Object.keys(updates)
      .map(key => `${key} = ?`)
      .join(', ');
    
    const values = Object.values(updates);
    values.push(id);
    
    await db.execute(
      `UPDATE users SET ${setClause}, updated_at = NOW() WHERE id = ?`,
      values
    );
  }

  async delete(id: string): Promise<void> {
    const db = await getDB();
    
    await db.execute('DELETE FROM users WHERE id = ?', [id]);
  }
}