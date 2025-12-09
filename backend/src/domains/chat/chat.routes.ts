import { OpenAPIHono, createRoute, z } from '@hono/zod-openapi';
import { ChatController } from './chat.controller';
import { createChatRoomSchema, sendMessageSchema, messageTypeEnum, chatResponseSchema, messageResponseSchema } from './chat.types';
import { createDatabasePool } from '@/config/db';
import { authMiddleware } from '@/middlewares/auth.middleware'; 

export function createChatRouter(): OpenAPIHono {
  const router = new OpenAPIHono();
  const controller = new ChatController(createDatabasePool());

  router.use('/*', authMiddleware());

  const getChatsRoute = createRoute({
    method: 'get',
    path: '/rooms',
    summary: 'Get all chats (inbox) for current user',
    responses: {
      200: {
        content: { 
          'application/json': { 
            schema: z.array(chatResponseSchema) 
          } 
        },
        description: 'List of active chat rooms',
      },
    },
  });

  const getMessagesRoute = createRoute({
    method: 'get',
    path: '/rooms/{roomId}/messages', 
    summary: 'Get conversation history with a specific partner',
    request: {
      params: z.object({ 
        roomId: z.string().openapi({ example: '15_102' }), 
      }),
      query: z.object({
        limit: z.string().optional().openapi({ example: '50' }),
        offset: z.string().optional().openapi({ example: '0' }),
      })
    },
    responses: {
      200: {
        content: { 
          'application/json': { 
            schema: z.array(messageResponseSchema) 
          } 
        },
        description: 'Chat history messages',
      },
    },
  });

  const sendMessageRoute = createRoute({
    method: 'post',
    path: '/rooms/{roomId}/messages',
    summary: 'Send a message (REST fallback)',
    request: {
      params: z.object({ 
        roomId: z.string().openapi({ example: '15_102' }), 
      }),
      body: {
        content: { 
          'application/json': { 
            schema: sendMessageSchema 
          } 
        },
      },
    },
    responses: {
      201: {
        content: { 
          'application/json': { 
            schema: messageResponseSchema 
          } 
        },
        description: 'Message sent successfully',
      },
    },
  });

  const createChatRoute = createRoute({
    method: 'post',
    path: '/rooms',
    summary: 'Create a new chat room (Buyer only)',
    request: {
      body: {
        content: { 
          'application/json': { 
            schema: createChatRoomSchema 
          } 
        },
      },
    },
    responses: {
      201: {
        content: { 
          'application/json': { 
            schema: chatResponseSchema 
          } 
        },
        description: 'Chat room created',
      },
    },
  });

  const uploadImageRoute = createRoute({
    method: 'post',
    path: '/rooms/{roomId}/images',
    summary: 'Upload an image to chat',
    request: {
      params: z.object({
        roomId: z.string().openapi({ example: '15_102' }),
      }),
      body: {
        content: {
          'multipart/form-data': {
            schema: z.object({
              image: z.instanceof(File).openapi({ type: 'string', format: 'binary' }),
            })
          }
        },
      },
    },
    responses: {
      201: {
        content: {
          'application/json': {
            schema: messageResponseSchema
          }
        },
        description: 'Image uploaded and message sent successfully',
      },
    },
  });

  router.openapi(getChatsRoute, controller.getMyChats as any);
  router.openapi(getMessagesRoute, controller.getChatMessages as any);
  router.openapi(sendMessageRoute, controller.sendMessage as any);
  router.openapi(createChatRoute, controller.createChat as any);
  router.openapi(uploadImageRoute, controller.uploadImage as any);

  return router;
}