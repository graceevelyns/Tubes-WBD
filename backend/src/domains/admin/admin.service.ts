import { createHash } from 'crypto';
import { AdminRepository } from './admin.repository';
import { signJwt } from '@/utils/jwt';
import type { LoginRequest, LoginResponse } from './admin.types';

export class AdminService {
  private repository: AdminRepository;

  constructor(repository?: AdminRepository) {
    this.repository = repository || new AdminRepository();
  }

  async login(payload: LoginRequest): Promise<LoginResponse> {
    const { email, password } = payload;

    if (!email || !password) {
      throw new Error('INVALID_INPUT');
    }

    const admin = await this.repository.findByEmail(email);

    if (!admin) {
      throw new Error('INVALID_CREDENTIALS');
    }

    const hashedInput = createHash('sha256').update(password).digest('hex');
    const storedHash = (admin.password || '').toLowerCase();

    if (hashedInput !== storedHash) {
      throw new Error('INVALID_CREDENTIALS');
    }

    const token = signJwt({
      id: admin.user_id.toString(),
      email: admin.email,
      role: 'admin',
      username: admin.name,
    });

    return {
      token,
      admin: {
        id: admin.user_id.toString(),
        email: admin.email,
        name: admin.name,
      },
      expiresIn: 24 * 60 * 60,
    };
  }
}