import { Context } from 'hono';
import { authService } from './auth.service';
import { createSuccessResponse, createErrorResponse } from '@/core/responses';
import { ValidationError } from '@/core/error';

export const authController = {

  async exchangePhpSession(c: Context) {
    try {
      const body = await c.req.json();
      const { user_id, email, role, name } = body;

      if (!user_id || !email || !role) {
        throw new ValidationError('Missing required fields: user_id, email, role');
      }

      if (!['admin', 'buyer', 'seller'].includes(role)) {
        throw new ValidationError('Invalid role');
      }

      const result = await authService.exchangePhpSession({
        user_id,
        email,
        role,
        name,
      });

      return c.json(createSuccessResponse(result), 200);
    } catch (error) {
      const err = error as Error;
      return c.json(
        createErrorResponse(err.message || 'Failed to exchange session', 'EXCHANGE_FAILED'),
        400
      );
    }
  },
};
