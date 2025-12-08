import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Button from '@/components/common/Button'
import { nodeApiClient } from '@/services/apiClient'

// keys untuk localStorage
const ADMIN_TOKEN_KEY = 'nimonspedia_admin_jwt'
const ADMIN_PROFILE_KEY = 'nimonspedia_admin_profile'

type AdminProfile = {
  id: string
  name?: string
  email: string
}

type LoginSuccess = {
  token: string
  admin: AdminProfile
}

const BackgroundWrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div
    className="min-h-screen flex items-center justify-center px-4"
    style={{
      backgroundImage: "url('/assets/auth/gambar.png')",
      backgroundRepeat: 'no-repeat',
      backgroundSize: 'cover',
      backgroundPosition: 'center center',
      backgroundColor: '#ffffff',
      fontFamily: "'Open Sauce One', 'Inter', 'Segoe UI', sans-serif"
    }}
  >
    {children}
  </div>
)

export const AdminLoginPage: React.FC = () => {
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [isCheckingSession, setIsCheckingSession] = useState(true)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [showPassword, setShowPassword] = useState(false)

  useEffect(() => {
    const verifyExistingSession = async () => {
      const existingToken = localStorage.getItem(ADMIN_TOKEN_KEY) || localStorage.getItem('admin_token')
      if (!existingToken) {
        setIsCheckingSession(false)
        return
      }

      try {
        const res = await fetch('/api/admin/me', {
          headers: { Authorization: `Bearer ${existingToken}` }
        })

        if (res.ok) {
          nodeApiClient.setToken(existingToken)
          navigate('/admin/dashboard', { replace: true })
          return
        }
      } catch (error) {
        console.error('Failed to verify admin session', error)
      }

      localStorage.removeItem(ADMIN_TOKEN_KEY)
      localStorage.removeItem(ADMIN_PROFILE_KEY)
      nodeApiClient.clearToken()
      setIsCheckingSession(false)
    }

    verifyExistingSession()
  }, [navigate])

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setErrorMessage(null)
    setIsLoading(true)

    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      })

      const data: LoginSuccess | { message?: string } | null = await res.json().catch(() => null)

      if (!res.ok || !data || !(data as LoginSuccess).token) {
        const message = (data as { message?: string })?.message || 'Email atau password salah'
        setErrorMessage(message)
        setIsLoading(false)
        return
      }

      const { token, admin } = data as LoginSuccess

      localStorage.setItem(ADMIN_TOKEN_KEY, token)
      localStorage.setItem('admin_token', token)
      localStorage.setItem(ADMIN_PROFILE_KEY, JSON.stringify(admin))
      nodeApiClient.setToken(token)

      navigate('/admin/dashboard', { replace: true })
    } catch (error) {
      console.error('Login error:', error)
      setErrorMessage('Terjadi kesalahan. Coba lagi.')
      setIsLoading(false)
    }
  }

  if (isCheckingSession) {
    return (
      <BackgroundWrapper>
        <div className="flex items-center space-x-3 bg-white/90 px-4 py-3 rounded-lg shadow-md">
          <div className="w-6 h-6 border-2 border-green-500 border-t-transparent rounded-full animate-spin" />
          <span className="text-gray-700 font-medium">Memeriksa sesi admin...</span>
        </div>
      </BackgroundWrapper>
    )
  }

  return (
    <BackgroundWrapper>
      <div className="flex flex-col items-center">
        <img src="/assets/logo.svg" alt="Nimonspedia" className="h-12 w-auto mb-3 drop-shadow-sm" />

        <div className="bg-white rounded-[16px] shadow-[0_8px_24px_rgba(0,0,0,0.14)] w-full max-w-[380px] p-10 text-center border border-gray-100">
          <h1 className="text-lg font-semibold text-gray-900">Login Admin</h1>
          <div className="h-6" />

          <form className="space-y-3" onSubmit={handleSubmit}>
            <input
              type="email"
              placeholder="Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              disabled={isLoading}
              className="block w-full h-12 px-3 border border-[#ccc] rounded-lg text-[15px] text-gray-800 placeholder-[#9ea0a3] focus:outline-none focus:border-[#4CAF50] bg-white disabled:bg-gray-50 disabled:text-gray-500"
            />

            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                placeholder="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                disabled={isLoading}
                className="block w-full h-12 px-3 border border-[#ccc] rounded-lg text-[15px] text-gray-800 placeholder-[#9ea0a3] focus:outline-none focus:border-[#4CAF50] bg-white disabled:bg-gray-50 disabled:text-gray-500 pr-12"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute inset-y-0 right-3 w-10 flex items-center justify-center text-gray-500 hover:text-gray-700"
                aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                tabIndex={-1}
                onMouseDown={(e) => e.preventDefault()}
              >
                {showPassword ? (
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 3l18 18M9.88 9.88a3 3 0 104.24 4.24M9.88 9.88L4.12 4.12m9.88 9.88L19.88 19.88M6.17 6.17C4.23 7.39 2.77 9.06 2 10c2.5 3.33 5.5 5 10 5 1.52 0 2.91-.2 4.17-.55M12 9c.35 0 .68.07.98.2" />
                  </svg>
                ) : (
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
                    <circle cx="12" cy="12" r="3" strokeWidth={1.5} />
                  </svg>
                )}
              </button>
            </div>

            <Button
              type="submit"
              fullWidth
              isLoading={isLoading}
              className="font-semibold bg-[#57A663] hover:bg-[#57A663] focus:ring-[#57A663] border border-transparent text-white"
            >
              Masuk
            </Button>
          </form>

          {errorMessage && (
            <p className="mt-4 text-sm text-red-600" role="alert">
              {errorMessage}
            </p>
          )}
        </div>
      </div>
    </BackgroundWrapper>
  )
}