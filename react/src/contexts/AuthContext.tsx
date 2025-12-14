import React, { createContext, useContext, useReducer, useEffect, ReactNode } from 'react'
import { AuthState, AuthContextValue, LoginCredentials, AdminUser, User, PhpUser } from '@/types/auth'
import { nodeApi } from '@/services/nodeApi'
import { phpApi } from '@/services/phpApi'
import { nodeApiClient } from '@/services/apiClient'

// Auth reducer
type AuthAction =
  | { type: 'LOGIN_START' }
  | { type: 'LOGIN_SUCCESS'; payload: { user: AdminUser; token: string } }
  | { type: 'LOGIN_ERROR' }
  | { type: 'LOGOUT' }
  | { type: 'REFRESH_SUCCESS'; payload: { user: AdminUser; token: string } }
  | { type: 'PHP_SESSION_SUCCESS'; payload: { user: PhpUser } }
  | { type: 'UPDATE_BALANCE'; payload: { balance: number } }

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
    case 'UPDATE_BALANCE':
      return {
        ...state,
        user: state.user && 'role' in state.user && state.user.role !== 'admin'
          ? { ...(state.user as PhpUser), balance: action.payload.balance }
          : state.user,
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
          const balanceKey = 'php_user_balance';
          const storedBalance = localStorage.getItem(balanceKey);
          if (storedBalance) {
            try {
              const parsed = JSON.parse(storedBalance) as { userId: number; balance: number };
              if (parsed.userId === phpSession.user.id && typeof parsed.balance === 'number') {
                phpSession.user.balance = parsed.balance;
              }
            } catch {
            }
          }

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
            localStorage.setItem(balanceKey, JSON.stringify({ userId: phpSession.user.id, balance: phpSession.user.balance }));
            return
          } catch (tokenError) {
            console.error('[AuthContext] Failed to exchange PHP session for token:', tokenError)
            console.error('[AuthContext] Continuing with PHP session only - API calls may fail');
            // Continue with PHP session only
            dispatch({
              type: 'PHP_SESSION_SUCCESS',
              payload: { user: phpSession.user }
            })
            const balanceKey = 'php_user_balance';
            localStorage.setItem(balanceKey, JSON.stringify({ userId: phpSession.user.id, balance: phpSession.user.balance }));
            return
          }
        }
      } catch (error) {
        console.error('Failed to check PHP session:', error)
      }

      // If no PHP session, check for admin token or php_user_token
      const adminToken = localStorage.getItem('admin_token')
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
          localStorage.removeItem('admin_token')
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
      localStorage.removeItem('admin_token')
      localStorage.removeItem('php_user_balance')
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

  const updateBalance = (balance: number) => {
    if (authState.user && 'role' in authState.user && authState.user.role !== 'admin') {
      dispatch({ type: 'UPDATE_BALANCE', payload: { balance } })
      const balanceKey = 'php_user_balance';
      localStorage.setItem(balanceKey, JSON.stringify({ userId: (authState.user as PhpUser).id, balance }))
    }
  }

  const value: AuthContextValue = {
    authState,
    login,
    logout,
    refreshAuth,
    updateBalance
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