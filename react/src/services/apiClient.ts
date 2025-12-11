import axios, { AxiosInstance, AxiosRequestConfig, AxiosResponse } from 'axios'
import { ApiResponse, ApiError, ApiClientConfig } from '@/types/api'

class ApiClient {
  private instance: AxiosInstance
  private token: string | null = null
  private redirectOn401: boolean

  constructor(config: ApiClientConfig) {
    this.redirectOn401 = config.redirectOn401 ?? true
    this.instance = axios.create({
      baseURL: config.baseURL,
      timeout: config.timeout || 10000,
      headers: {
        'Content-Type': 'application/json',
        ...config.headers
      },
      withCredentials: config.withCredentials || false
    })

    this.setupInterceptors()
    this.loadTokenFromStorage()
  }

  private setupInterceptors() {
    this.instance.interceptors.request.use(
      (config) => {
        if (this.token) {
          config.headers.Authorization = `Bearer ${this.token}`
        }
        return config
      },
      (error) => Promise.reject(error)
    )

    this.instance.interceptors.response.use(
      (response: AxiosResponse) => response,
      (error) => {
        if (error.response?.status === 401 && this.redirectOn401) {
          this.clearToken()
          if (window.location.pathname.startsWith('/admin')) {
            window.location.href = '/admin/login'
          }
        }
        return Promise.reject(this.formatError(error))
      }
    )
  }

  private formatError(error: any): ApiError {
    const response = error.response
    return {
      message: response?.data?.message || error.message || 'An error occurred',
      status: response?.status || 500,
      details: response?.data
    }
  }

  private loadTokenFromStorage() {
    if (typeof window !== 'undefined') {
      this.token = localStorage.getItem('nimonspedia_admin_jwt') || localStorage.getItem('php_user_token')
    }
  }

  setToken(token: string | null) {
    this.token = token
  }

  clearToken() {
    this.setToken(null)
  }

  async get<T = any>(url: string, config?: AxiosRequestConfig): Promise<ApiResponse<T>> {
    const response = await this.instance.get(url, config)
    return response.data
  }

  async post<T = any>(url: string, data?: any, config?: AxiosRequestConfig): Promise<ApiResponse<T>> {
    const response = await this.instance.post(url, data, config)
    return response.data
  }

  async put<T = any>(url: string, data?: any, config?: AxiosRequestConfig): Promise<ApiResponse<T>> {
    const response = await this.instance.put(url, data, config)
    return response.data
  }

  async patch<T = any>(url: string, data?: any, config?: AxiosRequestConfig): Promise<ApiResponse<T>> {
    const response = await this.instance.patch(url, data, config)
    return response.data
  }

  async delete<T = any>(url: string, config?: AxiosRequestConfig): Promise<ApiResponse<T>> {
    const response = await this.instance.delete(url, config)
    return response.data
  }
}

export const phpApiClient = new ApiClient({
  baseURL: import.meta.env.VITE_PHP_API_URL || '/api',
  withCredentials: true,
  redirectOn401: false
})

export const nodeApiClient = new ApiClient({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:8080/api/v1',
  withCredentials: true,
  redirectOn401: true
})

export default ApiClient
