import { phpApiClient } from './apiClient'
import { User } from '@/types/user'
import { ApiResponse } from '@/types/api'

export class PhpApiService {
  // Auth & User Info
  async getCurrentUser(): Promise<User> {
    const response = await phpApiClient.get<User>('/me')
    return response.data
  }

  async checkAuthStatus(): Promise<{ isAuthenticated: boolean; user?: User }> {
    try {
      const user = await this.getCurrentUser()
      return { isAuthenticated: true, user }
    } catch (error) {
      return { isAuthenticated: false }
    }
  }

  // Auction-related (if PHP provides some auction data)
  async getBuyerAuctions(page = 1, limit = 10) {
    const response = await phpApiClient.get('/auctions', {
      params: { page, limit, role: 'buyer' }
    })
    return response.data
  }

  async getSellerAuctions(page = 1, limit = 10) {
    const response = await phpApiClient.get('/auctions', {
      params: { page, limit, role: 'seller' }
    })
    return response.data
  }

  // Chat-related (if PHP provides some chat data)
  async getChatRooms(userId: string) {
    const response = await phpApiClient.get(`/chat/rooms`, {
      params: { userId }
    })
    return response.data
  }

  // Product-related
  async getProducts(filters?: any) {
    const response = await phpApiClient.get('/products', {
      params: filters
    })
    return response.data
  }

  async getProduct(productId: string) {
    const response = await phpApiClient.get(`/products/${productId}`)
    return response.data
  }

  // Store-related
  async getStores(page = 1, limit = 10) {
    const response = await phpApiClient.get('/stores', {
      params: { page, limit }
    })
    return response.data
  }

  async getStore(storeId: string) {
    const response = await phpApiClient.get(`/stores/${storeId}`)
    return response.data
  }
}

export const phpApi = new PhpApiService()