import { AdminService } from './admin.service';
import { createErrorResponse } from '@/core/responses';
import type { LoginRequest } from './admin.types';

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