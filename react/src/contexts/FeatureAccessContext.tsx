import React, { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { notificationService, FeatureAccess } from '@/services/notificationService'
import { useAuth } from './AuthContext'

type FeatureKey = 'auction' | 'chat' | 'checkout'

export type FeatureAccessState = {
  enabled: boolean
  reason: string | null
  isGlobal: boolean
}

type FeatureAccessContextValue = {
  features: Record<FeatureKey, FeatureAccessState>
  loading: boolean
  refresh: () => Promise<void>
}

const defaultFeatureState: FeatureAccessState = {
  enabled: true,
  reason: null,
  isGlobal: false
}

const FeatureAccessContext = createContext<FeatureAccessContextValue | undefined>(undefined)

const toState = (
  key: FeatureKey,
  userAccess?: FeatureAccess | null,
  globalAccess?: FeatureAccess | null
): FeatureAccessState => {
  const keyMap: Record<FeatureKey, { enabledKey: keyof FeatureAccess; reasonKey: keyof FeatureAccess }> = {
    auction: { enabledKey: 'auctionEnabled', reasonKey: 'auctionReason' },
    chat: { enabledKey: 'chatEnabled', reasonKey: 'chatReason' },
    checkout: { enabledKey: 'checkoutEnabled', reasonKey: 'checkoutReason' }
  }

  const { enabledKey, reasonKey } = keyMap[key]
  const globalEnabled = (globalAccess?.[enabledKey] as boolean | undefined) ?? true
  const userEnabled = (userAccess?.[enabledKey] as boolean | undefined)
  const effectiveEnabled = (userEnabled ?? true) && globalEnabled

  if (!globalEnabled) {
    return {
      enabled: false,
      reason: (globalAccess?.[reasonKey] as string | null | undefined) || 'Fitur sedang maintenance',
      isGlobal: true
    }
  }

  if (userEnabled === false) {
    return {
      enabled: false,
      reason: (userAccess?.[reasonKey] as string | null | undefined) || 'Fitur dinonaktifkan untuk akun Anda',
      isGlobal: false
    }
  }

  return {
    enabled: effectiveEnabled,
    reason: null,
    isGlobal: false
  }
}

export const FeatureAccessProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { authState } = useAuth()
  const [loading, setLoading] = useState(true)
  const [userAccess, setUserAccess] = useState<FeatureAccess | null>(null)
  const [globalAccess, setGlobalAccess] = useState<FeatureAccess | null>(null)

  const fetchFlags = async () => {
    setLoading(true)
    try {
      const userId = authState.user && 'id' in authState.user ? Number((authState.user as any).id) : undefined
      const [globalRes, combinedRes] = await Promise.allSettled([
        notificationService.getPublicFeatureAccess(),
        userId ? notificationService.getPublicFeatureAccess(userId) : notificationService.getPublicFeatureAccess()
      ])

      setGlobalAccess(globalRes.status === 'fulfilled' ? globalRes.value : null)
      setUserAccess(combinedRes.status === 'fulfilled' ? combinedRes.value : null)
    } catch (error) {
      console.error('[FeatureAccess] Failed to fetch feature flags:', error)
      setUserAccess(null)
      setGlobalAccess(null)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchFlags()
    const handleUpdate = () => {
      fetchFlags()
    }
    window.addEventListener('feature-flags-updated', handleUpdate)

    return () => {
      window.removeEventListener('feature-flags-updated', handleUpdate)
    }
  }, [authState.user])

  const value = useMemo<FeatureAccessContextValue>(() => {
    const features: Record<FeatureKey, FeatureAccessState> = {
      auction: toState('auction', userAccess, globalAccess),
      chat: toState('chat', userAccess, globalAccess),
      checkout: toState('checkout', userAccess, globalAccess)
    }

    return {
      features,
      loading,
      refresh: fetchFlags
    }
  }, [userAccess, globalAccess, loading])

  return (
    <FeatureAccessContext.Provider value={value}>
      {children}
    </FeatureAccessContext.Provider>
  )
}

export const useFeatureAccess = (): FeatureAccessContextValue => {
  const ctx = useContext(FeatureAccessContext)
  if (!ctx) {
    throw new Error('useFeatureAccess must be used within a FeatureAccessProvider')
  }
  return ctx
}