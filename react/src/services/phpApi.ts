import { phpApiClient } from './apiClient'
import { User } from '@/types/user'
import { PhpUser } from '@/types/auth'
import { ApiResponse } from '@/types/api'
import axios from 'axios'

export class PhpApiService {
  async getPhpSession(): Promise<{ authenticated: boolean; user?: PhpUser }> {
    try {
      const response = await axios.get('http://localhost/api/auth.php?action=session', {
        withCredentials: true,
        headers: {
          'Accept': 'application/json',
        }
      })
      return response.data
    } catch (error) {
      console.error('Failed to get PHP session:', error)
      return { authenticated: false }
    }
  }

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

  async getChatRooms(userId: string) {
    const response = await phpApiClient.get(`/chat/rooms`, {
      params: { userId }
    })
    return response.data
  }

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

  async getProductsByStore(storeId: number, search?: string, page = 1, limit = 100) {
    const response = await axios.get(`http://localhost/api/products.php`, {
      params: {
        action: 'getProductsByStore',
        store_id: storeId,
        search: search || '',
        page,
        limit
      },
      withCredentials: true,
    })
    return response.data
  }

  async getStores(search?: string, page = 1, limit = 10) {
    const response = await axios.get(`http://localhost/api/products.php`, {
      params: {
        action: 'getStores',
        search: search || '',
        page,
        limit
      },
      withCredentials: true,
    })
    return response.data
  }

  async getStore(storeId: string) {
    const response = await phpApiClient.get(`/stores/${storeId}`)
    return response.data
  }
}

export const phpApi = new PhpApiService()