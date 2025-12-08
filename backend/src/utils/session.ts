import redis from "@/config/redis";

export interface SessionUser {
  user_id: number;
  username: string;
  email: string;
  role: 'admin' | 'buyer' | 'seller';
  store_id?: number;
  balance?: number;
}

function parsePhpSession(data: string): Record<string, any> {
  try {
    const result: Record<string, any> = {};
    const parts = data.split(';');

    for (const part of parts) {
      if (!part.trim()) continue;

      const keyValueMatch = part.match(/^([^|]+)\|(.+)$/);
      if (keyValueMatch) {
        const key = keyValueMatch[1];
        const value = keyValueMatch[2];

        if (value.startsWith('s:')) {
          const strMatch = value.match(/^s:\d+:"(.*)"/);
          if (strMatch) result[key] = strMatch[1];
        } else if (value.startsWith('i:')) {
          const intMatch = value.match(/^i:(\d+)/);
          if (intMatch) result[key] = parseInt(intMatch[1]);
        } else if (value.startsWith('b:')) {
          const boolMatch = value.match(/^b:([01])/);
          if (boolMatch) result[key] = boolMatch[1] === '1';
        } else if (value.startsWith('d:')) {
          const floatMatch = value.match(/^d:([\d.]+)/);
          if (floatMatch) result[key] = parseFloat(floatMatch[1]);
        }
      }
    }

    return result;
  } catch (error) {
    console.error('[Session] Error parsing PHP session:', error);
    return {};
  }
}

export async function verifyPhpSession(sessionId: string): Promise<SessionUser | null> {
  if (!sessionId) {
    console.log('[Session] No session ID provided');
    return null;
  }

  try {
    const sessionKey = `PHPREDIS_SESSION:${sessionId}`;
    const sessionData = await redis.get(sessionKey);

    if (!sessionData) {
      console.log('[Session] Session not found in Redis:', sessionKey);
      return null;
    }

    const parsed = parsePhpSession(sessionData);

    if (!parsed.user_id || !parsed.email || !parsed.role) {
      console.log('[Session] Invalid session data from Redis:', parsed);
      return null;
    }

    console.log('[Session]  Verified from Redis:', parsed.user_id);

    return {
      user_id: parsed.user_id,
      username: parsed.username || '',
      email: parsed.email,
      role: parsed.role,
      store_id: parsed.store_id,
      balance: parsed.balance,
    };
  } catch (error) {
    console.error('[Session] Redis error:', error);
    return null;
  }
}

export function extractSessionIdFromCookies(cookieHeader: string | null): string | null {
  if (!cookieHeader) {
    return null;
  }

  const cookies = cookieHeader.split(';').map((c) => c.trim());
  const sessionCookie = cookies.find((c) => c.startsWith('PHPSESSID='));
  
  if (!sessionCookie) {
    return null;
  }

  return sessionCookie.split('=')[1];
}
