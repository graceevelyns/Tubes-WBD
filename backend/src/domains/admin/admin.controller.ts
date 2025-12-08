import { AdminService } from './admin.service';
import { createErrorResponse } from '@/core/responses';
import type { LoginRequest, UserFlagsUpdate, GlobalFlagsUpdate } from './admin.types';
import { userFlagsUpdateSchema, globalFlagsUpdateSchema } from './admin.types';
import type { FeatureFlagRecord } from './admin.repository';

export class AdminController {
  private service: AdminService;

  constructor(service?: AdminService) {
    this.service = service || new AdminService();
  }

  login = async (c: any) => {
    try {
      const body = (await c.req.json()) as LoginRequest;
      const result = await this.service.login(body);
      return c.json(result);
    } catch (error: any) {
      if (error?.message === 'INVALID_INPUT') {
        return c.json({ message: 'Email dan password wajib diisi' }, 400);
      }
      if (error?.message === 'INVALID_CREDENTIALS') {
        return c.json({ message: 'Email atau password salah' }, 401);
      }
      console.error('Admin login error:', error);
      return c.json({ message: 'Terjadi kesalahan pada server' }, 500);
    }
  };

  getUsers = async (c: any) => {
    try {
      const search = c.req.query('search') || undefined;
      const role = c.req.query('role') || undefined;
      const page = Number(c.req.query('page') || '1');
      const data = await this.service.listUsers({ search, role, page });
      return c.json({
        data: data.users,
        page: data.page,
        total_pages: data.totalPages,
        total_items: data.totalItems,
        limit: data.limit,
      });
    } catch (error) {
      console.error('Get users error:', error);
      return c.json({ message: 'Terjadi kesalahan pada server' }, 500);
    }
  };

  getUserFlags = async (c: any) => {
    try {
      const userId = Number(c.req.param('id'));
      const flags = await this.service.getUserFlags(userId);
      return c.json({ flags });
    } catch (error) {
      console.error('Get user flags error:', error);
      return c.json({ message: 'Terjadi kesalahan pada server' }, 500);
    }
  };

  updateUserFlags = async (c: any) => {
    try {
      const userId = Number(c.req.param('id'));
      const body: UserFlagsUpdate = userFlagsUpdateSchema.parse(await c.req.json());

      const flags: FeatureFlagRecord[] = [
        {
          feature_name: 'checkout_enabled',
          is_enabled: Boolean(body.checkout_enabled ?? true),
          reason: (body as any).reason_checkout || null,
        },
        {
          feature_name: 'chat_enabled',
          is_enabled: Boolean(body.chat_enabled ?? true),
          reason: (body as any).reason_chat || null,
        },
        {
          feature_name: 'auction_enabled',
          is_enabled: Boolean(body.auction_enabled ?? true),
          reason: (body as any).reason_auction || null,
        },
      ];

      const updated = await this.service.updateUserFlags(userId, flags);
      return c.json({ flags: updated, message: 'Feature flags diperbarui' });
    } catch (error: any) {
      if (typeof error?.message === 'string' && error.message.startsWith('INVALID_REASON_')) {
        return c.json({ message: 'Alasan minimal 10 karakter saat mematikan fitur' }, 400);
      }
      console.error('Update user flags error:', error);
      return c.json({ message: 'Terjadi kesalahan pada server' }, 500);
    }
  };

  getGlobalFlags = async (c: any) => {
    try {
      const flags = await this.service.getGlobalFlags();
      return c.json({ flags });
    } catch (error) {
      console.error('Get global flags error:', error);
      return c.json({ message: 'Terjadi kesalahan pada server' }, 500);
    }
  };

  updateGlobalFlags = async (c: any) => {
    try {
      const body: GlobalFlagsUpdate = globalFlagsUpdateSchema.parse(await c.req.json());

      const flags: FeatureFlagRecord[] = [
        {
          feature_name: 'auction_enabled',
          is_enabled: body.auction_enabled !== false,
          reason: body.auction_reason || null,
        },
        {
          feature_name: 'chat_enabled',
          is_enabled: body.chat_enabled !== false,
          reason: body.chat_reason || null,
        },
        {
          feature_name: 'checkout_enabled',
          is_enabled: body.checkout_enabled !== false,
          reason: body.checkout_reason || null,
        },
      ];

      const updated = await this.service.updateGlobalFlags(flags);
      return c.json({ flags: updated, message: 'Global flags diperbarui' });
    } catch (error: any) {
      if (typeof error?.message === 'string' && error.message.startsWith('INVALID_GLOBAL_REASON_')) {
        return c.json({ message: 'Alasan minimal 20 karakter saat mematikan fitur global' }, 400);
      }
      console.error('Update global flags error:', error);
      return c.json({ message: 'Terjadi kesalahan pada server' }, 500);
    }
  };

  me = async (c: any) => {
    const user = c.get('user');

    if (!user || user.role !== 'admin') {
      return c.json(createErrorResponse('Unauthorized', 'UNAUTHORIZED'), 401);
    }

    return c.json({
      admin: {
        id: String(user.id),
        email: user.email,
        role: 'admin' as const,
      },
    });
  };
}