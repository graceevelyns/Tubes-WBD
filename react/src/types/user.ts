export type UserRole = 'buyer' | 'seller' | 'admin'

export interface BaseUser {
  id: string
  email: string
  username: string
  role: UserRole
  createdAt: string
  updatedAt: string
}

export interface BuyerUser extends BaseUser {
  role: 'buyer'
  firstName?: string
  lastName?: string
  phoneNumber?: string
  address?: string
}

export interface SellerUser extends BaseUser {
  role: 'seller'
  storeName: string
  storeDescription?: string
  phoneNumber?: string
  address?: string
  isVerified: boolean
}

export interface AdminUserExtended extends BaseUser {
  role: 'admin'
  permissions: string[]
  lastLoginAt?: string
}

export type User = BuyerUser | SellerUser | AdminUserExtended

export interface UserFilters {
  role?: UserRole
  search?: string
  isVerified?: boolean
  page: number
  limit: number
}

export interface UsersResponse {
  users: User[]
  total: number
  page: number
  limit: number
  totalPages: number
}