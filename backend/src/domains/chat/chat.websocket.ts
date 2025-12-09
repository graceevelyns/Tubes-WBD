import type { ServerWebSocket } from 'bun';
import { ChatService } from './chat.service';
import { createDatabasePool } from '@/config/db';
import type { SendMessageInput } from './chat.types';
import { AppError } from '@/core/error';
import { verifyJwt } from '@/utils/jwt';

function parseRoomId(roomId: string) {
  const parts = roomId.split('_');
  if (parts.length !== 2) {
    throw new AppError('Invalid Room ID format. Expected "storeId_buyerId"', 400);
  }

  const storeId = parseInt(parts[0]);
  const buyerId = parseInt(parts[1]);

  if (isNaN(storeId) || isNaN(buyerId)) {
    throw new AppError('Invalid Room ID components', 400);
  }

  return { storeId, buyerId };
}

export interface ChatWebSocketData {
  userId: number;
  role: 'buyer' | 'seller';
  connectionKey: string;
  token?: string;
  cookieHeader?: string;
}

interface ClientMessage {
  type: 'send_message' | 'ping' | 'authenticate' | 'mark_read' | 'join_room' | 'leave_room' | 'start_typing' | 'stop_typing';
  roomId?: string;
  data?: any;
  messageId?: string;
}

const db = createDatabasePool();
const chatService = new ChatService(db);

const connectedUsers = new Map<string, Set<ServerWebSocket<ChatWebSocketData>>>();

async function handleAuthentication(ws: ServerWebSocket<ChatWebSocketData>, token: string) {
  try {
    console.log('[ChatWS] Verifying JWT token...');
    const decoded = verifyJwt(token);
    
    ws.data.userId = parseInt(decoded.id);
    ws.data.role = decoded.role as 'buyer' | 'seller';
    ws.data.connectionKey = `${decoded.role}_${decoded.id}`;

    console.log(`[ChatWS] Authenticated connection: ${ws.data.connectionKey}`);

    if (!connectedUsers.has(ws.data.connectionKey)) {
      connectedUsers.set(ws.data.connectionKey, new Set());
    }
    connectedUsers.get(ws.data.connectionKey)!.add(ws);

    ws.send(JSON.stringify({
      type: 'authenticated',
      data: { message: 'Authentication successful', userId: ws.data.userId, role: ws.data.role },
      timestamp: new Date().toISOString(),
    }));
  } catch (error) {
    console.error('[ChatWS] JWT verification failed:', error);
    ws.send(JSON.stringify({
      type: 'error',
      data: { message: 'Invalid authentication token' },
      timestamp: new Date().toISOString(),
    }));
    ws.close();
  }
}

export async function handleChatWebSocketOpen(ws: ServerWebSocket<ChatWebSocketData>) {
  console.log('[ChatWS] handleChatWebSocketOpen called, data:', ws.data);
  const { token, cookieHeader } = ws.data;

  if (token && ws.data.connectionKey === 'pending') {
    console.log('[ChatWS] Attempting JWT token authentication from query param...');
    await handleAuthentication(ws, token);
    return;
  }

  if (cookieHeader && ws.data.connectionKey === 'pending') {
    console.log('[ChatWS] Attempting to validate session with cookies...');
    try {
      const response = await fetch('http://localhost:8080/api/auth.php?action=session', {
        headers: { 'Cookie': cookieHeader },
        credentials: 'include',
      });

      console.log('[ChatWS] PHP session response status:', response.status);

      if (response.ok) {
        const sessionData = await response.json();
        console.log('[ChatWS] Session data:', sessionData);

        if (sessionData.authenticated && sessionData.user) {
          ws.data.userId = sessionData.user.id;
          ws.data.role = sessionData.user.role;
          ws.data.connectionKey = `${sessionData.user.role}_${sessionData.user.id}`;

          console.log(`[ChatWS] New connection: ${ws.data.connectionKey}`);

          if (!connectedUsers.has(ws.data.connectionKey)) {
            connectedUsers.set(ws.data.connectionKey, new Set());
          }
          connectedUsers.get(ws.data.connectionKey)!.add(ws);

          ws.send(JSON.stringify({
            type: 'connected',
            data: { message: 'Connected to Chat Server', userId: ws.data.userId, role: ws.data.role },
            timestamp: new Date().toISOString(),
          }));
          return;
        } else {
          console.error('[ChatWS] Session not authenticated or missing user');
        }
      } else {
        console.error('[ChatWS] Failed to fetch session, status:', response.status);
      }
    } catch (error) {
      console.error('[ChatWS] Auth error:', error);
    }
  } else {
    console.error('[ChatWS] Missing cookieHeader or connectionKey not pending:', {
      hasCookie: !!cookieHeader,
      connectionKey: ws.data.connectionKey
    });
  }

  console.log('[ChatWS] Unauthenticated connection attempt, closing...');
  ws.send(JSON.stringify({
    type: 'error',
    data: { message: 'Authentication required' },
    timestamp: new Date().toISOString(),
  }));
  ws.close();
}

export async function handleChatWebSocketMessage(
  ws: ServerWebSocket<ChatWebSocketData>,
  message: string | ArrayBuffer | Buffer | SharedArrayBuffer | Blob
) {
  try {
    let rawData: string;
    if (typeof message === 'string') {
      rawData = message;
    } else if (message instanceof Blob) {
      rawData = await message.text();
    } else if (message instanceof ArrayBuffer || message instanceof SharedArrayBuffer) {
      rawData = Buffer.from(message).toString();
    } else {
      rawData = message.toString();
    }
    const payload: ClientMessage = JSON.parse(rawData);
    console.log('[ChatWS] Received message:', payload);

    switch (payload.type) {
      case 'authenticate':
        if (ws.data.connectionKey === 'pending' && payload.data?.token) {
          await handleAuthentication(ws, payload.data.token);
        } else if (ws.data.connectionKey !== 'pending') {
          ws.send(JSON.stringify({
            type: 'error',
            data: { message: 'Already authenticated' },
            timestamp: new Date().toISOString()
          }));
        } else {
          ws.send(JSON.stringify({
            type: 'error',
            data: { message: 'Missing authentication token' },
            timestamp: new Date().toISOString()
          }));
        }
        break;

      case 'ping':
        ws.send(JSON.stringify({
          type: 'pong',
          timestamp: new Date().toISOString()
        }));
        break;

      case 'send_message':
        console.log('[ChatWS] Handling send_message:', { roomId: payload.roomId, hasData: !!payload.data });
        if (ws.data.connectionKey === 'pending') {
          ws.send(JSON.stringify({
            type: 'error',
            data: { message: 'Not authenticated. Please authenticate first.' },
            timestamp: new Date().toISOString()
          }));
          break;
        }
        if (payload.roomId && payload.data) {
          await handleSendMessage(ws, payload);
        } else {
          console.error('[ChatWS] Missing roomId or data:', payload);
        }
        break;

      case 'mark_read':
        if (ws.data.connectionKey === 'pending') {
          ws.send(JSON.stringify({
            type: 'error',
            data: { message: 'Not authenticated.' },
            timestamp: new Date().toISOString()
          }));
          break;
        }
        if (payload.roomId && payload.messageId) {
          await handleMarkRead(ws, payload.roomId, payload.messageId);
        }
        break;

      case 'join_room':
        if (ws.data.connectionKey === 'pending') {
          ws.send(JSON.stringify({
            type: 'error',
            data: { message: 'Not authenticated.' },
            timestamp: new Date().toISOString()
          }));
          break;
        }
        if (payload.roomId) {
          await handleJoinRoom(ws, payload.roomId);
        }
        break;

      case 'leave_room':
        // Leave room doesn't need authentication check, just silently ignore
        break;

      case 'start_typing':
        if (ws.data.connectionKey === 'pending') break;
        if (payload.roomId) {
          await handleTyping(ws, payload.roomId, true);
        }
        break;

      case 'stop_typing':
        if (ws.data.connectionKey === 'pending') break;
        if (payload.roomId) {
          await handleTyping(ws, payload.roomId, false);
        }
        break;

      default:
        console.warn('[ChatWS] Unknown message type:', payload.type);
    }

  } catch (error) {
    console.error('[ChatWS] Error parsing message:', error);
    ws.send(JSON.stringify({
      type: 'error',
      data: { message: 'Invalid message format' },
      timestamp: new Date().toISOString()
    }));
  }
}

export function handleChatWebSocketClose(ws: ServerWebSocket<ChatWebSocketData>) {
  const { connectionKey } = ws.data;
  console.log(`[ChatWS] Connection closed: ${connectionKey}`);

  const userSockets = connectedUsers.get(connectionKey);
  if (userSockets) {
    userSockets.delete(ws);
    if (userSockets.size === 0) {
      connectedUsers.delete(connectionKey);
    }
  }
}

export async function broadcastMessage(roomId: string, message: any) {
  try {
    const { storeId, buyerId } = parseRoomId(roomId);

    const storeOwnerId = await getStoreOwnerId(storeId);

    const buyerKey = `buyer_${buyerId}`;
    const sellerKey = storeOwnerId ? `seller_${storeOwnerId}` : null;

    const payload = JSON.stringify({
      type: 'new_message',
      data: message,
      timestamp: new Date().toISOString()
    });

    if (connectedUsers.has(buyerKey)) {
      const buyerSockets = connectedUsers.get(buyerKey)!;
      buyerSockets.forEach(ws => {
        if (ws.readyState === 1) {
          ws.send(payload);
        }
      });
      console.log(`[ChatWS] Message broadcasted to ${buyerKey}`);
    }

    if (sellerKey && connectedUsers.has(sellerKey)) {
      const sellerSockets = connectedUsers.get(sellerKey)!;
      sellerSockets.forEach(ws => {
        if (ws.readyState === 1) {
          ws.send(payload);
        }
      });
      console.log(`[ChatWS] Message broadcasted to ${sellerKey}`);
    }
  } catch (error) {
    console.error('[ChatWS] Failed to broadcast message:', error);
  }
}

async function handleSendMessage(ws: ServerWebSocket<ChatWebSocketData>, payload: any) {
  const { userId, role } = ws.data;
  const { roomId, data } = payload;

  console.log('[ChatWS] handleSendMessage:', { userId, role, roomId, data });

  try {
    const { storeId, buyerId } = parseRoomId(roomId);
    console.log('[ChatWS] Parsed room:', { storeId, buyerId });

    const savedMessage = await chatService.sendMessage(
      { id: userId, role },
      roomId,
      data as SendMessageInput
    );
    console.log('[ChatWS] Message saved:', savedMessage);

    ws.send(JSON.stringify({
      type: 'message_sent',
      data: savedMessage,
      timestamp: new Date().toISOString()
    }));
    console.log('[ChatWS] Sent message_sent to sender');

    let receiverKey = '';

    if (role === 'buyer') {
      const storeOwnerId = await getStoreOwnerId(storeId);
      if (storeOwnerId) {
        receiverKey = `seller_${storeOwnerId}`;
      }
    } else {
      receiverKey = `buyer_${buyerId}`;
    }

    if (receiverKey && connectedUsers.has(receiverKey)) {
      const receiverSockets = connectedUsers.get(receiverKey)!;
      const payload = JSON.stringify({
        type: 'new_message',
        data: savedMessage,
        timestamp: new Date().toISOString()
      });

      receiverSockets.forEach(clientWs => {
        if (clientWs.readyState === 1) { // 1 = OPEN
          clientWs.send(payload);
        }
      });

      console.log(`[ChatWS] Message forwarded from ${role}_${userId} to ${receiverKey}`);
    } else {
      console.log(`[ChatWS] User ${receiverKey} is offline. Message stored in DB.`);
    }

  } catch (error) {
    console.error('[ChatWS] Failed to send message:', error);
    ws.send(JSON.stringify({
      type: 'error',
      data: { message: (error as Error).message },
      timestamp: new Date().toISOString()
    }));
  }
}

// buat nyari user_id pemilik toko
async function getStoreOwnerId(storeId: number): Promise<number | null> {
  try {
    const res = await db.query('SELECT user_id FROM store WHERE store_id = $1', [storeId]);
    return res.rows[0]?.user_id || null;
  } catch (e) {
    console.error('[ChatWS] DB Error finding store owner:', e);
    return null;
  }
}

async function handleMarkRead(ws: ServerWebSocket<ChatWebSocketData>, roomId: string, messageId: string) {
  const { userId, role } = ws.data;

  try {
    const { storeId, buyerId } = parseRoomId(roomId);

    await db.query(
      'UPDATE chat_messages SET is_read = TRUE WHERE message_id = $1 AND store_id = $2 AND buyer_id = $3',
      [messageId, storeId, buyerId]
    );

    console.log(`[ChatWS] Message ${messageId} marked as read by ${role}_${userId}`);

    let senderKey = '';

    if (role === 'buyer') {
      const storeOwnerId = await getStoreOwnerId(storeId);
      if (storeOwnerId) {
        senderKey = `seller_${storeOwnerId}`;
      }
    } else {
      senderKey = `buyer_${buyerId}`;
    }

    if (senderKey && connectedUsers.has(senderKey)) {
      const senderSockets = connectedUsers.get(senderKey)!;
      const payload = JSON.stringify({
        type: 'message_read',
        data: { roomId, messageId },
        timestamp: new Date().toISOString()
      });

      senderSockets.forEach(clientWs => {
        if (clientWs.readyState === 1) {
          clientWs.send(payload);
        }
      });

      console.log(`[ChatWS] Read receipt sent to ${senderKey}`);
    }

  } catch (error) {
    console.error('[ChatWS] Failed to mark message as read:', error);
  }
}

async function handleJoinRoom(ws: ServerWebSocket<ChatWebSocketData>, roomId: string) {
  const { userId, role } = ws.data;

  try {
    console.log(`[ChatWS] ${role}_${userId} joining room ${roomId}`);

    const { storeId, buyerId } = parseRoomId(roomId);

    const result = await db.query(
      `UPDATE chat_messages
       SET is_read = TRUE
       WHERE store_id = $1
       AND buyer_id = $2
       AND is_read = FALSE
       AND sender_id != $3
       RETURNING message_id`,
      [storeId, buyerId, userId]
    );

    if (result.rows.length > 0) {
      console.log(`[ChatWS] Marked ${result.rows.length} messages as read in room ${roomId}`);

      let senderKey = '';

      if (role === 'buyer') {
        const storeOwnerId = await getStoreOwnerId(storeId);
        if (storeOwnerId) {
          senderKey = `seller_${storeOwnerId}`;
        }
      } else {
        senderKey = `buyer_${buyerId}`;
      }

      if (senderKey && connectedUsers.has(senderKey)) {
        const senderSockets = connectedUsers.get(senderKey)!;

        result.rows.forEach((row: { message_id: any; }) => {
          const payload = JSON.stringify({
            type: 'message_read',
            data: { roomId, messageId: row.message_id },
            timestamp: new Date().toISOString()
          });

          senderSockets.forEach(clientWs => {
            if (clientWs.readyState === 1) {
              clientWs.send(payload);
            }
          });
        });

        console.log(`[ChatWS] Bulk read receipts sent to ${senderKey}`);
      }
    }

  } catch (error) {
    console.error('[ChatWS] Failed to handle join room:', error);
  }
}

async function handleTyping(ws: ServerWebSocket<ChatWebSocketData>, roomId: string, isTyping: boolean) {
  const { userId, role } = ws.data;

  try {
    const { storeId, buyerId } = parseRoomId(roomId);

    const userResult = await db.query('SELECT name FROM users WHERE user_id = $1', [userId]);
    const userName = userResult.rows[0]?.name || 'Someone';

    let receiverKey = '';

    if (role === 'buyer') {
      const storeOwnerId = await getStoreOwnerId(storeId);
      if (storeOwnerId) {
        receiverKey = `seller_${storeOwnerId}`;
      }
    } else {
      receiverKey = `buyer_${buyerId}`;
    }

    if (receiverKey && connectedUsers.has(receiverKey)) {
      const receiverSockets = connectedUsers.get(receiverKey)!;
      const payload = JSON.stringify({
        type: 'typing',
        data: { roomId, isTyping, name: userName },
        timestamp: new Date().toISOString()
      });

      receiverSockets.forEach(clientWs => {
        if (clientWs.readyState === 1) {
          clientWs.send(payload);
        }
      });

      console.log(`[ChatWS] Typing indicator sent to ${receiverKey}: ${isTyping ? 'started' : 'stopped'}`);
    }

  } catch (error) {
    console.error('[ChatWS] Failed to handle typing:', error);
  }
}
