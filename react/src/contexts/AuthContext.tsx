import React, { createContext, useContext, useReducer, useEffect, ReactNode } from 'react'
import { AuthState, AuthContextValue, LoginCredentials, AdminUser } from '@/types/auth'
import { nodeApi } from '@/services/nodeApi'
import { nodeApiClient } from '@/services/apiClient'

// Auth reducer
type AuthAction = 
  | { type: 'LOGIN_START' }
  | { type: 'LOGIN_SUCCESS'; payload: { user: AdminUser; token: string } }
  | { type: 'LOGIN_ERROR' }
  | { type: 'LOGOUT' }
  | { type: 'REFRESH_SUCCESS'; payload: { user: AdminUser; token: string } }

const initialState: AuthState = {
  user: null,
  token: null,
  isAuthenticated: false,
  isLoading: true
}

function authReducer(state: AuthState, action: AuthAction): AuthState {
  switch (action.type) {
    case 'LOGIN_START':
      return {
        ...state,
        isLoading: true
      }
    case 'LOGIN_SUCCESS':
    case 'REFRESH_SUCCESS':
      return {
        ...state,
        user: action.payload.user,
        token: action.payload.token,
        isAuthenticated: true,
        isLoading: false
      }
    case 'LOGIN_ERROR':
      return {
        ...state,
        user: null,
        token: null,
        isAuthenticated: false,
        isLoading: false
      }
    case 'LOGOUT':
      return {
        ...state,
        user: null,
        token: null,
        isAuthenticated: false,
        isLoading: false
      }
    default:
      return state
  }
}

// Create context
const AuthContext = createContext<AuthContextValue | undefined>(undefined)

// Export the context for direct usage if needed
export { AuthContext }

// Provider component
interface AuthProviderProps {
  children: ReactNode
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [authState, dispatch] = useReducer(authReducer, initialState)

  // Initialize auth on app start
  useEffect(() => {
    const initAuth = async () => {
      const token = localStorage.getItem('admin_token')
      
      if (token) {
        nodeApiClient.setToken(token)
        
        try {
          const user = await nodeApi.getAdminProfile()
          dispatch({ 
            type: 'REFRESH_SUCCESS', 
            payload: { user, token } 
          })
        } catch (error) {
          console.error('Failed to refresh auth:', error)
          localStorage.removeItem('admin_token')
          nodeApiClient.clearToken()
          dispatch({ type: 'LOGIN_ERROR' })
        }
      } else {
        dispatch({ type: 'LOGIN_ERROR' })
      }
    }

    initAuth()
  }, [])

  const login = async (credentials: LoginCredentials) => {
    dispatch({ type: 'LOGIN_START' })
    
    try {
      const response = await nodeApi.login(credentials)
      dispatch({ 
        type: 'LOGIN_SUCCESS', 
        payload: { 
          user: response.user, 
          token: response.token 
        } 
      })
    } catch (error) {
      dispatch({ type: 'LOGIN_ERROR' })
      throw error
    }
  }

  const logout = async () => {
    try {
      await nodeApi.logout()
    } catch (error) {
      console.error('Logout error:', error)
    } finally {
      dispatch({ type: 'LOGOUT' })
      localStorage.removeItem('admin_token')
    }
  }

  const refreshAuth = async () => {
    try {
      const response = await nodeApi.refreshToken()
      dispatch({ 
        type: 'REFRESH_SUCCESS', 
        payload: { 
          user: response.user, 
          token: response.token 
        } 
      })
    } catch (error) {
      dispatch({ type: 'LOGIN_ERROR' })
      localStorage.removeItem('admin_token')
      throw error
    }
  }

  const value: AuthContextValue = {
    authState,
    login,
    logout,
    refreshAuth
  }

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  )
}

// Hook to use auth context
export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}