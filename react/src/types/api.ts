export interface ApiResponse<T = any> {
  data: T
  message?: string
  success: boolean
  status: number
}

export interface ApiError {
  message: string
  status: number
  details?: Record<string, any>
}

export interface PaginatedResponse<T> {
  items: T[]
  total: number
  page: number
  limit: number
  totalPages: number
}

export interface ApiClientConfig {
  baseURL: string
  timeout?: number
  headers?: Record<string, string>
  withCredentials?: boolean
  redirectOn401?: boolean
}

export interface RequestOptions {
  params?: Record<string, any>
  headers?: Record<string, string>
  signal?: AbortSignal
}

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'

export interface ApiEndpoints {
  // PHP Backend
  php: {
    me: string
    auctions: string
    chat: string
  }
  // Node Backend
  node: {
    admin: {
      login: string
      users: string
      flags: string
    }
    auction: string
    chat: string
  }
  // WebSocket
  websocket: {
    chat: string
    auction: string
  }
}