import { createHash } from 'crypto';
import { AdminRepository } from './admin.repository';
import { signJwt } from '@/utils/jwt';
import type { LoginRequest, LoginResponse } from './admin.types';
import type { FeatureFlagRecord } from './admin.repository';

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

  async listUsers(params: { search?: string; role?: string; page?: number }) {
    return this.repository.listUsers(params);
  }

  private ensureUserFlagReasons(flags: FeatureFlagRecord[]) {
    for (const flag of flags) {
      if (flag.is_enabled === false && (!flag.reason || flag.reason.trim().length < 10)) {
        throw new Error(`INVALID_REASON_${flag.feature_name.toUpperCase()}`);
      }
    }
  }

  async getUserFlags(userId: number) {
    const existing = await this.repository.getUserFlags(userId);
    const defaults: FeatureFlagRecord[] = [
      { feature_name: 'checkout_enabled', is_enabled: true, reason: 'Default access' },
      { feature_name: 'chat_enabled', is_enabled: true, reason: 'Default access' },
      { feature_name: 'auction_enabled', is_enabled: true, reason: 'Default access' },
    ];

    if (!existing || existing.length === 0) {
      return defaults;
    }

    const merged = defaults.map((d) => {
      const found = existing.find((f) => f.feature_name === d.feature_name);
      return found || d;
    });

    return merged;
  }

  async updateUserFlags(userId: number, flags: FeatureFlagRecord[]) {
    this.ensureUserFlagReasons(flags);
    await this.repository.upsertUserFlags(userId, flags);
    return this.getUserFlags(userId);
  }

  private ensureGlobalReasons(flags: FeatureFlagRecord[]) {
    for (const flag of flags) {
      if (flag.is_enabled === false && (!flag.reason || flag.reason.trim().length < 20)) {
        throw new Error(`INVALID_GLOBAL_REASON_${flag.feature_name.toUpperCase()}`);
      }
    }
  }

  async getGlobalFlags() {
    const existing = await this.repository.getGlobalFlags();
    const defaults: FeatureFlagRecord[] = [
      { feature_name: 'checkout_enabled', is_enabled: true, reason: 'Default global access' },
      { feature_name: 'chat_enabled', is_enabled: true, reason: 'Default global access' },
      { feature_name: 'auction_enabled', is_enabled: true, reason: 'Default global access' },
    ];

    if (!existing || existing.length === 0) {
      return defaults;
    }

    return defaults.map((d) => existing.find((f) => f.feature_name === d.feature_name) || d);
  }

  async updateGlobalFlags(flags: FeatureFlagRecord[]) {
    this.ensureGlobalReasons(flags);
    await this.repository.upsertGlobalFlags(flags);
    return this.getGlobalFlags();
  }
}
