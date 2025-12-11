import React, { createContext, useContext, useReducer, useEffect, ReactNode } from 'react'
import { AuthState, AuthContextValue, LoginCredentials, AdminUser, User, PhpUser } from '@/types/auth'
import { nodeApi } from '@/services/nodeApi'
import { phpApi } from '@/services/phpApi'
import { nodeApiClient } from '@/services/apiClient'

const ADMIN_TOKEN_KEY = 'nimonspedia_admin_jwt'

// Auth reducer
type AuthAction =
  | { type: 'LOGIN_START' }
  | { type: 'LOGIN_SUCCESS'; payload: { user: AdminUser; token: string } }
  | { type: 'LOGIN_ERROR' }
  | { type: 'LOGOUT' }
  | { type: 'REFRESH_SUCCESS'; payload: { user: AdminUser; token: string } }
  | { type: 'PHP_SESSION_SUCCESS'; payload: { user: PhpUser } }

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
    case 'PHP_SESSION_SUCCESS':
      return {
        ...state,
        user: action.payload.user,
        token: null,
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
      // First, try to get PHP session (for buyer/seller from PHP app)
      try {
        const phpSession = await phpApi.getPhpSession()

        if (phpSession.authenticated && phpSession.user) {
          console.log('[AuthContext] PHP session found:', phpSession.user);
          // Exchange PHP session for JWT token
          try {
            console.log('[AuthContext] Exchanging PHP session for JWT token...');
            const response = await nodeApi.exchangePhpSession({
              user_id: phpSession.user.id,
              email: phpSession.user.email,
              role: phpSession.user.role,
              name: phpSession.user.name,
            })

            console.log('[AuthContext] Token exchange successful!');
            // Store the token
            const token = response.token
            localStorage.setItem('php_user_token', token)
            nodeApiClient.setToken(token)
            console.log('[AuthContext] Token stored and set in apiClient');

            dispatch({
              type: 'PHP_SESSION_SUCCESS',
              payload: { user: phpSession.user }
            })
            return
          } catch (tokenError) {
            console.error('[AuthContext] Failed to exchange PHP session for token:', tokenError)
            console.error('[AuthContext] Continuing with PHP session only - API calls may fail');
            // Continue with PHP session only
            dispatch({
              type: 'PHP_SESSION_SUCCESS',
              payload: { user: phpSession.user }
            })
            return
          }
        }
      } catch (error) {
        console.error('Failed to check PHP session:', error)
      }

      // If no PHP session, check for admin token or php_user_token
      const adminToken = localStorage.getItem(ADMIN_TOKEN_KEY)
      const phpUserToken = localStorage.getItem('php_user_token')
      const token = adminToken || phpUserToken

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
          localStorage.removeItem(ADMIN_TOKEN_KEY)
          localStorage.removeItem('php_user_token')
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
      localStorage.removeItem(ADMIN_TOKEN_KEY)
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
      localStorage.removeItem(ADMIN_TOKEN_KEY)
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