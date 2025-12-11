import { ChatRepository } from './chat.repository';
import { NotificationRepository } from '../notification/notification.repository';
import type { SendMessageInput, CreateChatRoomInput } from './chat.types';
import { AppError } from '@/core/error';
import { writeFile, mkdir } from 'fs/promises';
import { join } from 'path';
import { existsSync } from 'fs';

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

export class ChatService {
  private chatRepo: ChatRepository;
  private notificationRepo: NotificationRepository;

  constructor(db: any) {
    this.chatRepo = new ChatRepository(db);
    this.notificationRepo = new NotificationRepository();
  }

  private async validateSellerStore(userId: number): Promise<number> {
    const storeId = await this.chatRepo.getStoreIdByUserId(userId);
    if (!storeId) {
      throw new AppError('Store not found for this user', 404);
    }
    return storeId;
  }

  private async checkChatAccess(userId: number): Promise<void> {
    const featureAccess = await this.notificationRepo.getUserFeatureAccess(userId);
    
    const chatFeature = featureAccess.find((f: any) => f.feature_name === 'chat_enabled');
    if (chatFeature && !chatFeature.is_enabled) {
      throw new AppError('Chat feature has been disabled by admin', 403);
    }
  }

  async getUserChats(userId: number, role: 'buyer' | 'seller') {
    if (role === 'buyer') {
      return await this.chatRepo.getChatsForBuyer(userId);
    } else {
      const storeId = await this.validateSellerStore(userId);
      return await this.chatRepo.getChatsForStore(storeId);
    }
  }

  async getMessages(user: { id: number; role: string }, roomId: string, limit: number, page: number) {
    const { storeId, buyerId } = parseRoomId(roomId);

    if (user.role === 'buyer') {
      if (user.id !== buyerId) {
        throw new AppError('Access denied: You are not the buyer in this chat', 403);
      }
    } else if (user.role === 'seller') {
      const userStoreId = await this.validateSellerStore(user.id);
      if (userStoreId !== storeId) {
        throw new AppError('Access denied: You are not the store owner of this chat', 403);
      }
    } else {
      throw new AppError('Invalid role', 403);
    }

    const offset = (page - 1) * limit;
    return await this.chatRepo.getMessages(storeId, buyerId, limit, offset);
  }

  async sendMessage(user: { id: number; role: string }, roomId: string, input: SendMessageInput) {
    // Check if user has chat access
    await this.checkChatAccess(user.id);
    
    const { storeId, buyerId } = parseRoomId(roomId);

    if (user.role === 'buyer') {
      if (user.id !== buyerId) {
        throw new AppError('Access denied: You are not the buyer in this chat', 403);
      }
    } else if (user.role === 'seller') {
      const userStoreId = await this.validateSellerStore(user.id);
      if (userStoreId !== storeId) {
        throw new AppError('Access denied: You are not the store owner of this chat', 403);
      }
    } else {
      throw new AppError('Invalid role', 403);
    }

    return await this.chatRepo.sendMessage(storeId, buyerId, user.id, input);
  }

  async createChat(user: { id: number; role: string }, input: CreateChatRoomInput) {
    let storeId: number;
    let buyerId: number;

    if (user.role === 'buyer') {
      if (!input.store_id) {
        throw new AppError('Buyer must provide store_id to start chat', 400);
      }
      storeId = input.store_id;
      buyerId = user.id;
    }

    else if (user.role === 'seller') {
      if (!input.buyer_id) {
        throw new AppError('Seller must provide buyer_id to start chat', 400);
      }
      storeId = await this.validateSellerStore(user.id);
      buyerId = input.buyer_id;
    }

    else {
      throw new AppError('Invalid role', 403);
    }

    await this.chatRepo.createChatRoom(storeId, buyerId);

    const rooms = user.role === 'buyer'
      ? await this.chatRepo.getChatsForBuyer(buyerId)
      : await this.chatRepo.getChatsForStore(storeId);

    const createdRoom = rooms.find(r => r.store_id === storeId && r.buyer_id === buyerId);
    if (!createdRoom) {
      throw new AppError('Failed to retrieve created chat room', 500);
    }

    return createdRoom;
  }

  async uploadImage(user: { id: number; role: string }, roomId: string, file: File) {
    const { storeId, buyerId } = parseRoomId(roomId);

    // Validate access
    if (user.role === 'buyer') {
      if (user.id !== buyerId) {
        throw new AppError('Access denied: You are not the buyer in this chat', 403);
      }
    } else if (user.role === 'seller') {
      const userStoreId = await this.validateSellerStore(user.id);
      if (userStoreId !== storeId) {
        throw new AppError('Access denied: You are not the store owner of this chat', 403);
      }
    } else {
      throw new AppError('Invalid role', 403);
    }

    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    if (!allowedTypes.includes(file.type)) {
      throw new AppError('Invalid file type. Only JPEG, PNG, and WebP are allowed.', 400);
    }

    const maxSize = 5 * 1024 * 1024;
    if (file.size > maxSize) {
      throw new AppError('File size exceeds 5MB limit', 400);
    }

    // Create upload directory in backend's public folder
    const uploadDir = join(process.cwd(), 'public', 'uploads', 'chat');
    if (!existsSync(uploadDir)) {
      await mkdir(uploadDir, { recursive: true });
    }

    const timestamp = Date.now();
    const extension = file.name.split('.').pop() || 'jpg';
    const filename = `chat_${storeId}_${buyerId}_${timestamp}.${extension}`;
    const filepath = join(uploadDir, filename);

    const buffer = await file.arrayBuffer();
    await writeFile(filepath, Buffer.from(buffer));

    const imagePath = `/uploads/chat/${filename}`;
    const messageInput: SendMessageInput = {
      content: imagePath,
      message_type: 'image',
    };

    return await this.chatRepo.sendMessage(storeId, buyerId, user.id, messageInput);
  }
}