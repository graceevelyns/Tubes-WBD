import { ChatRepository } from './chat.repository';
import type { SendMessageInput, CreateChatRoomInput } from './chat.types';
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

export class ChatService {
  private chatRepo: ChatRepository;

  constructor(db: any) {
    this.chatRepo = new ChatRepository(db);
  }

  private async validateSellerStore(userId: number): Promise<number> {
    const storeId = await this.chatRepo.getStoreIdByUserId(userId);
    if (!storeId) {
      throw new AppError('Store not found for this user', 404);
    }
    return storeId;
  }

  async getUserChats(userId: number, role: 'buyer' | 'seller') {
    if (role === 'buyer') {
      return await this.chatRepo.getChatsForBuyer(userId);
    } else {
      const storeId = await this.validateSellerStore(userId);
      return await this.chatRepo.getChatsForStore(storeId);
    }
  }

  async getMessages(user: { id: number; role: string }, roomId: string, limit: number, offset: number) {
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

    return await this.chatRepo.getMessages(storeId, buyerId, limit, offset);
  }

  async sendMessage(user: { id: number; role: string }, roomId: string, input: SendMessageInput) {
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

    return await this.chatRepo.createChatRoom(storeId, buyerId);
  }
}