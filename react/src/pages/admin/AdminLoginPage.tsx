import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Button from '@/components/common/Button'
import { nodeApiClient } from '@/services/apiClient'
import { useAuth } from '@/contexts/AuthContext'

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
  const { authState } = useAuth()
  const cardClass = 'bg-white rounded-2xl shadow-xl w-full max-w-sm p-10 text-center border border-gray-100'
  const inputClass =
    'w-full h-12 px-3 border border-gray-300 rounded-lg text-sm text-gray-800 placeholder-gray-400 focus:outline-none focus:border-emerald-500 bg-white disabled:bg-gray-50 disabled:text-gray-500'
  const toggleBtnClass = 'group absolute inset-y-0 right-3 grid place-items-center w-9 text-gray-500 hover:text-gray-700 focus:outline-none'
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [isCheckingSession, setIsCheckingSession] = useState(true)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [showPassword, setShowPassword] = useState(false)

  useEffect(() => {
    if (!authState.isLoading && authState.isAuthenticated) {
      navigate('/admin/dashboard', { replace: true })
      return
    }

    if (authState.isLoading) {
      return
    }

    setIsCheckingSession(false)
  }, [authState.isAuthenticated, authState.isLoading, navigate])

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

        <div className={cardClass}>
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
              className={inputClass}
            />

            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                placeholder="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                disabled={isLoading}
                className={`${inputClass} pr-12`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className={toggleBtnClass}
                aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                onMouseDown={(e) => e.preventDefault()}
              >
                <img
                  src={showPassword ? '/assets/icons/eye-off.svg' : '/assets/icons/eye.svg'}
                  alt=""
                  aria-hidden="true"
                  className="h-5 w-5 shrink-0 group-hover:opacity-80"
                />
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