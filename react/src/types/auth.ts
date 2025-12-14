export interface AdminUser {
  id: string
  email: string
  role: 'admin'
  username?: string
}

export interface PhpUser {
  id: number
  email: string
  name: string
  role: 'buyer' | 'seller'
  balance: number
  storeName?: string
  storeId?: number
}

export type User = AdminUser | PhpUser

export interface LoginCredentials {
  email: string
  password: string
}

export interface LoginResponse {
  token: string
  user: AdminUser
  expiresIn: number
}

export interface AuthState {
  user: User | null
  token: string | null
  isAuthenticated: boolean
  isLoading: boolean
}

export interface AuthContextValue {
  authState: AuthState
  login: (credentials: LoginCredentials) => Promise<void>
  logout: () => void
  refreshAuth: () => Promise<void>
  updateBalance: (balance: number) => void
}

// Type guards
export function isPhpUser(user: User | null): user is PhpUser {
  return user !== null && typeof (user as PhpUser).id === 'number' && 'name' in user
}

export function isAdminUser(user: User | null): user is AdminUser {
  return user !== null && typeof (user as AdminUser).id === 'string' && (user as AdminUser).role === 'admin'
}