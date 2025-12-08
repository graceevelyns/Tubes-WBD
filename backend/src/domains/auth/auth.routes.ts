import { Hono } from 'hono';
import { authController } from './auth.controller';

const router = new Hono();

router.post('/exchange-php-session', authController.exchangePhpSession);

export default router;
