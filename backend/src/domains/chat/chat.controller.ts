import { Context } from 'hono';
import { ChatService } from './chat.service';
import { createSuccessResponse, createErrorResponse } from '@/core/responses';
import { AppError } from '@/core/error';
import { broadcastMessage } from './chat.websocket';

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

export class ChatController {
  private chatService: ChatService;

  constructor(db: any) {
    this.chatService = new ChatService(db);
  }

  // GET /rooms
  getMyChats = async (c: Context) => {
    try {
      const user = c.get('user'); 
      if (!user) return c.json(createErrorResponse('Unauthorized', '401'), 401);

      const result = await this.chatService.getUserChats(user.id, user.role as 'buyer' | 'seller');

      return c.json(createSuccessResponse(result, c.get('requestId')));
    } catch (error) {
      if (error instanceof AppError) {
        return c.json(createErrorResponse(error.message, String(error.statusCode)), error.statusCode as any);
      }
      return c.json(createErrorResponse('Internal server error', '500'), 500);
    }
  };

  // GET /rooms/:roomId/messages
  getChatMessages = async (c: Context) => {
    try {
      const user = c.get('user');
      if (!user) return c.json(createErrorResponse('Unauthorized', '401'), 401);

      const roomId = c.req.param('roomId');
      const { storeId, buyerId } = parseRoomId(roomId);

      const page = parseInt(c.req.query('page') || '1');
      const limit = parseInt(c.req.query('limit') || '50');

      const result = await this.chatService.getMessages({ id: user.id, role: user.role }, roomId, limit, page);

      return c.json(createSuccessResponse(result, c.get('requestId')));
    } catch (error) {
      if (error instanceof AppError) {
        return c.json(createErrorResponse(error.message, String(error.statusCode)), error.statusCode as any);
      }
      return c.json(createErrorResponse('Internal server error', '500'), 500);
    }
  };

  // POST /rooms
  createChat = async (c: Context) => {
    try {
      const user = c.get('user');
      if (!user) return c.json(createErrorResponse('Unauthorized', '401'), 401);

      const body = await c.req.json();
      const result = await this.chatService.createChat({ id: user.id, role: user.role }, body);

      return c.json(createSuccessResponse(result, c.get('requestId')), 201);
    } catch (error) {
      if (error instanceof AppError) {
        return c.json(createErrorResponse(error.message, String(error.statusCode)), error.statusCode as any);
      }
      return c.json(createErrorResponse('Internal server error', '500'), 500);
    }
  };

  // POST /rooms/:roomId/messages
  sendMessage = async (c: Context) => {
    try {
      const user = c.get('user');
      if (!user) return c.json(createErrorResponse('Unauthorized', '401'), 401);

      const roomId = c.req.param('roomId');
      const { storeId, buyerId } = parseRoomId(roomId);
      const body = await c.req.json();

      const result = await this.chatService.sendMessage(
        { id: user.id, role: user.role },
        roomId,
        body
      );
      const response = { ...result, room_id: roomId };
      return c.json(createSuccessResponse(response, c.get('requestId')), 201);
    } catch (error) {
      if (error instanceof AppError) {
        return c.json(createErrorResponse(error.message, String(error.statusCode)), error.statusCode as any);
      }
      return c.json(createErrorResponse('Internal server error', '500'), 500);
    }
  };

  uploadImage = async (c: Context) => {
    try {
      const user = c.get('user');
      if (!user) return c.json(createErrorResponse('Unauthorized', '401'), 401);

      const roomId = c.req.param('roomId');
      const { storeId, buyerId } = parseRoomId(roomId);

      const body = await c.req.parseBody();
      const file = body['image'];

      if (!file || !(file instanceof File)) {
        return c.json(createErrorResponse('No image file provided', '400'), 400);
      }

      const result = await this.chatService.uploadImage(
        { id: user.id, role: user.role },
        roomId,
        file
      );
      const response = { ...result, room_id: roomId };

      await broadcastMessage(roomId, response);

      return c.json(createSuccessResponse(response, c.get('requestId')), 201);
    } catch (error) {
      if (error instanceof AppError) {
        return c.json(createErrorResponse(error.message, String(error.statusCode)), error.statusCode as any);
      }
      return c.json(createErrorResponse('Internal server error', '500'), 500);
    }
  };
}