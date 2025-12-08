import React, { createContext, useContext, useState, useCallback, ReactNode, useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'

export interface Toast {
  id: string
  type: 'success' | 'error' | 'warn'
  message: string
  duration?: number
}

interface ToastContextValue {
  toasts: Toast[]
  addToast: (toast: Omit<Toast, 'id'>) => void
  removeToast: (id: string) => void
  success: (message: string, duration?: number) => void
  error: (message: string, duration?: number) => void
  warn: (message: string, duration?: number) => void
}

const ToastContext = createContext<ToastContextValue | undefined>(undefined)

export function useToast(): ToastContextValue {
  const context = useContext(ToastContext)
  if (!context) {
    throw new Error('useToast must be used within a ToastProvider')
  }
  return context
}

interface ToastProviderProps {
  children: ReactNode
}

export function ToastProvider({ children }: ToastProviderProps) {
  const [toasts, setToasts] = useState<Toast[]>([])

  const addToast = useCallback((toast: Omit<Toast, 'id'>) => {
    const id = Math.random().toString(36).substring(2, 9)
    const newToast: Toast = {
      ...toast,
      id,
      duration: toast.duration ?? 2400
    }

    setToasts(prev => [...prev, newToast])
  }, [])

  const removeToast = useCallback((id: string) => {
    setToasts(prev => prev.filter(toast => toast.id !== id))
  }, [])

  const success = useCallback((message: string, duration?: number) => {
    addToast({ type: 'success', message, duration })
  }, [addToast])

  const error = useCallback((message: string, duration?: number) => {
    addToast({ type: 'error', message, duration })
  }, [addToast])

  const warn = useCallback((message: string, duration?: number) => {
    addToast({ type: 'warn', message, duration })
  }, [addToast])

  return (
    <ToastContext.Provider value={{
      toasts,
      addToast,
      removeToast,
      success,
      error,
      warn
    }}>
      {children}
      <ToastContainer toasts={toasts} removeToast={removeToast} />
    </ToastContext.Provider>
  )
}

interface ToastContainerProps {
  toasts: Toast[]
  removeToast: (id: string) => void
}

function ToastContainer({ toasts, removeToast }: ToastContainerProps) {
  if (toasts.length === 0) return null

  return createPortal(
    <div
      className="fixed right-4 bottom-4 z-[2000] flex flex-col items-end gap-2.5 pointer-events-none"
      style={{ maxWidth: 'calc(100vw - 2rem)' }}
      aria-live="polite"
      aria-atomic="true"
    >
      {toasts.map(toast => (
        <ToastItem
          key={toast.id}
          toast={toast}
          onRemove={() => removeToast(toast.id)}
        />
      ))}
    </div>,
    document.body
  )
}

interface ToastItemProps {
  toast: Toast
  onRemove: () => void
}

function ToastItem({ toast, onRemove }: ToastItemProps) {
  const [isClosing, setIsClosing] = useState(false)
  const timeoutRef = useRef<NodeJS.Timeout>()
  const [isPaused, setIsPaused] = useState(false)

  useEffect(() => {
    if (toast.duration && toast.duration > 0 && !isPaused) {
      timeoutRef.current = setTimeout(() => {
        handleClose()
      }, Math.max(1200, toast.duration))
    }

    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current)
      }
    }
  }, [toast.duration, isPaused])

  const handleClose = () => {
    if (isClosing) return
    setIsClosing(true)
    setTimeout(() => {
      onRemove()
    }, 170)
  }

  const handleMouseEnter = () => {
    setIsPaused(true)
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current)
    }
  }

  const handleMouseLeave = () => {
    setIsPaused(false)
  }

  const typeStyles = {
    success: 'border-[#57a663] bg-[#eafaea] text-[#175c24]',
    warn: 'border-[#d6a03a] bg-[#fff7e6] text-[#6b4a08]',
    error: 'border-[#d86161] bg-[#ffecec] text-[#6b1010]'
  }

  const icons = {
    success: (
      <svg className="w-[18px] h-[18px] flex-shrink-0 mt-0.5" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M16.667 5.833L8.333 14.167 5 10.833" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
      </svg>
    ),
    warn: (
      <svg className="w-[18px] h-[18px] flex-shrink-0 mt-0.5" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M10 3.333L17.5 16.667H2.5L10 3.333Z" stroke="currentColor" strokeWidth="2"/>
        <path d="M10 8.333V11.667" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
        <circle cx="10" cy="14.167" r="1" fill="currentColor"/>
      </svg>
    ),
    error: (
      <svg className="w-[18px] h-[18px] flex-shrink-0 mt-0.5" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M15 5L5 15M5 5l10 10" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
      </svg>
    )
  }

  return (
    <div
      className={`
        pointer-events-auto min-w-[260px] max-w-[360px] flex items-start gap-2.5
        px-3.5 py-3 rounded-[10px] border-[1.5px] bg-white
        shadow-[0_8px_20px_rgba(0,0,0,0.12)]
        transition-all duration-200
        ${typeStyles[toast.type]}
        ${isClosing
          ? 'opacity-0 translate-y-1.5'
          : 'opacity-100 translate-y-0 animate-[toast-in_200ms_ease-out_forwards]'
        }
      `}
      role={toast.type === 'error' ? 'alert' : 'status'}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      {icons[toast.type]}

      <div className="flex-1 text-sm leading-[1.35] font-semibold break-words">
        {toast.message}
      </div>

      <button
        onClick={handleClose}
        className="flex-shrink-0 bg-transparent border-none text-current font-bold cursor-pointer px-1 py-0 leading-none hover:opacity-80 transition-opacity"
        aria-label="Tutup"
      >
        ×
      </button>
    </div>
  )
}