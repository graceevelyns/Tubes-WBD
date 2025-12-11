import { nodeApiClient } from './apiClient'
import { 
  LoginCredentials, 
  LoginResponse, 
  AdminUser 
} from '@/types/auth'
import { 
  User, 
  UserFilters, 
  UsersResponse 
} from '@/types/user'
import { 
  AuctionDetail, 
  AuctionFilters, 
  AuctionsResponse, 
  PlaceBidRequest 
} from '@/types/auction'
import { 
  UserFeatureFlag, 
  ToggleFeatureFlagRequest, 
  FeatureFlagsResponse 
} from '@/types/featureFlags'
import { 
  ChatRoom, 
  ChatMessage 
} from '@/types/chat'

export class NodeApiService {
  // Admin Authentication
  async login(credentials: LoginCredentials): Promise<LoginResponse> {
    const response = await nodeApiClient.post<LoginResponse>('/admin/login', credentials)
    
    // Set token for future requests
    if (response.data.token) {
      nodeApiClient.setToken(response.data.token)
    }
    
    return response.data
  }

  async logout(): Promise<void> {
    await nodeApiClient.post('/admin/logout')
    nodeApiClient.clearToken()
  }

  async refreshToken(): Promise<LoginResponse> {
    const response = await nodeApiClient.post<LoginResponse>('/admin/refresh')
    
    if (response.data.token) {
      nodeApiClient.setToken(response.data.token)
    }
    
    return response.data
  }

  async getAdminProfile(): Promise<AdminUser> {
    const response = await nodeApiClient.get<AdminUser>('/admin/profile')
    return response.data
  }

  async exchangePhpSession(phpUserData: { user_id: number; email: string; role: string; name: string }): Promise<{ token: string; user: AdminUser }> {
    const response = await nodeApiClient.post<{ token: string; user: AdminUser }>('/auth/exchange-php-session', phpUserData)
    return response.data
  }

  // User Management
  async getUsers(filters: UserFilters): Promise<UsersResponse> {
    const response = await nodeApiClient.get<UsersResponse>('/admin/users', {
      params: filters
    })
    return response.data
  }

  async getUser(userId: string): Promise<User> {
    const response = await nodeApiClient.get<User>(`/admin/users/${userId}`)
    return response.data
  }

  async updateUser(userId: string, updates: Partial<User>): Promise<User> {
    const response = await nodeApiClient.patch<User>(`/admin/users/${userId}`, updates)
    return response.data
  }

  async deleteUser(userId: string): Promise<void> {
    await nodeApiClient.delete(`/admin/users/${userId}`)
  }

  // Feature Flags
  async getFeatureFlags(): Promise<FeatureFlagsResponse> {
    const response = await nodeApiClient.get<FeatureFlagsResponse>('/admin/feature-flags')
    return response.data
  }

  async getUserFeatureFlags(userId: string): Promise<UserFeatureFlag[]> {
    const response = await nodeApiClient.get<UserFeatureFlag[]>(`/admin/users/${userId}/flags`)
    return response.data
  }

  async toggleFeatureFlag(request: ToggleFeatureFlagRequest): Promise<void> {
    const url = request.userId 
      ? `/admin/users/${request.userId}/flags/${request.flagId}`
      : `/admin/feature-flags/${request.flagId}`
    
    await nodeApiClient.patch(url, {
      isEnabled: request.isEnabled,
      reason: request.reason
    })
  }

  // Auction Management
  async getAuctions(filters?: AuctionFilters): Promise<AuctionsResponse> {
    const response = await nodeApiClient.get<AuctionsResponse>('/auction', {
      params: filters
    })
    return response.data
  }

  async getAuction(auctionId: string): Promise<AuctionDetail> {
    const response = await nodeApiClient.get<AuctionDetail>(`/auction/${auctionId}`)
    return response.data
  }

  async placeBid(request: PlaceBidRequest): Promise<void> {
    await nodeApiClient.post(`/auction/${request.auction_id}/bid`, {
      amount: request.bid_amount
    })
  }

  async cancelAuction(auctionId: number): Promise<void> {
    await nodeApiClient.post(`/auction/${auctionId}/cancel`, {
      auction_id: auctionId
    })
  }

  async getChatRooms(): Promise<ChatRoom[]> {
    const response = await nodeApiClient.get<any[]>('/chat/rooms')
    return response.data.map(this.transformChatRoom)
  }

  async createChatRoom(storeId: number, productId?: number): Promise<ChatRoom> {
    const response = await nodeApiClient.post<any>('/chat/rooms', {
      store_id: storeId,
      product_id: productId
    })
    return this.transformChatRoom(response.data)
  }

  private transformChatRoom(data: any): ChatRoom {
    return {
      id: data.id,
      buyerId: String(data.buyer_id),
      sellerId: String(data.store_id), // store_id is used as sellerId
      storeId: data.store_id,
      productId: data.product_id ? String(data.product_id) : undefined,
      buyerName: data.buyer_name || data.partner_name || '',
      sellerName: data.seller_name || data.partner_name || '',
      productName: data.product_name,
      lastMessage: data.last_message_content ? {
        id: '',
        roomId: data.id,
        senderId: '',
        senderName: '',
        senderRole: 'buyer',
        content: data.last_message_content,
        type: 'text',
        isRead: true,
        timestamp: data.last_message_at || data.updated_at
      } : undefined,
      unreadCount: data.unread_count || 0,
      createdAt: data.created_at,
      updatedAt: data.updated_at
    };
  }

  async getChatMessages(roomId: string, page = 1, limit = 50): Promise<ChatMessage[]> {
    const response = await nodeApiClient.get<any[]>(`/chat/rooms/${roomId}/messages`, {
      params: { page, limit }
    })
    return response.data.map(this.transformChatMessage)
  }

  private transformChatMessage(data: any): ChatMessage {
    return {
      id: String(data.message_id || data.id || Date.now()),
      roomId: data.room_id || data.roomId,
      senderId: String(data.sender_id || data.senderId),
      senderName: data.sender_name || data.senderName || '',
      senderRole: data.sender_role || (String(data.sender_id) === String(data.buyer_id) ? 'buyer' : 'seller'),
      content: data.content,
      type: data.message_type || data.type || 'text',
      isRead: data.is_read !== undefined ? data.is_read : (data.isRead || false),
      timestamp: data.created_at || data.timestamp || new Date().toISOString()
    };
  }

  async sendMessage(roomId: string, content: string, type: 'text' | 'image' = 'text'): Promise<ChatMessage> {
    const response = await nodeApiClient.post<ChatMessage>(`/chat/rooms/${roomId}/messages`, {
      content,
      type
    })
    return response.data
  }

  async uploadChatImage(roomId: string, file: File): Promise<ChatMessage> {
    const formData = new FormData();
    formData.append('image', file);

    const response = await nodeApiClient.post<any>(`/chat/rooms/${roomId}/images`, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return this.transformChatMessage(response.data);
  }

  async markMessageAsRead(roomId: string, messageId: string): Promise<void> {
    await nodeApiClient.patch(`/chat/rooms/${roomId}/messages/${messageId}/read`)
  }
}

export const nodeApi = new NodeApiService()