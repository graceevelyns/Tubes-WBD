import type { ServerWebSocket } from 'bun';
import { ChatService } from './chat.service';
import { createDatabasePool } from '@/config/db';
import type { SendMessageInput } from './chat.types';
import { AppError } from '@/core/error';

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
}

interface ClientMessage {
  type: 'send_message' | 'ping';
  roomId?: string;
  data?: any;
}

const db = createDatabasePool();
const chatService = new ChatService(db);

const connectedUsers = new Map<string, Set<ServerWebSocket<ChatWebSocketData>>>();

export function handleChatWebSocketOpen(ws: ServerWebSocket<ChatWebSocketData>) {
  const { userId, role, connectionKey } = ws.data;

  console.log(`[ChatWS] New connection: ${connectionKey}`);

  if (!connectedUsers.has(connectionKey)) {
    connectedUsers.set(connectionKey, new Set());
  }
  connectedUsers.get(connectionKey)!.add(ws);

  ws.send(JSON.stringify({
    type: 'connected',
    data: { message: 'Connected to Chat Server' },
    timestamp: new Date().toISOString(),
  }));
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

    switch (payload.type) {
      case 'ping':
        ws.send(JSON.stringify({
          type: 'pong',
          timestamp: new Date().toISOString()
        }));
        break;

      case 'send_message':
        if (payload.roomId && payload.data) {
          await handleSendMessage(ws, payload);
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

async function handleSendMessage(ws: ServerWebSocket<ChatWebSocketData>, payload: any) {
  const { userId, role } = ws.data;
  const { roomId, data } = payload;

  try {
    const { storeId, buyerId } = parseRoomId(roomId);

    const savedMessage = await chatService.sendMessage(
      { id: userId, role },
      roomId,
      data as SendMessageInput
    );

    ws.send(JSON.stringify({
      type: 'message_sent',
      data: savedMessage,
      timestamp: new Date().toISOString()
    }));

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
