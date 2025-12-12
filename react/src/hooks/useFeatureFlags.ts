import { useState, useEffect } from 'react'
import { nodeApi } from '@/services/nodeApi'

export type FeatureName = 'auction_enabled' | 'chat_enabled' | 'checkout_enabled'

export type FeatureFlag = {
  feature_name: FeatureName
  is_enabled: boolean
  reason: string | null
  is_global?: boolean
}

export type FeatureFlags = {
  auction_enabled: boolean
  chat_enabled: boolean
  checkout_enabled: boolean
  flags: FeatureFlag[]
}

export const useFeatureFlags = () => {
  const [flags, setFlags] = useState<FeatureFlags>({
    auction_enabled: true,
    chat_enabled: true,
    checkout_enabled: true,
    flags: []
  })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchFeatureFlags = async () => {
    try {
      setLoading(true)
      setError(null)
      
      const response = await nodeApi.getFeatureFlags() as unknown as FeatureFlags
      
      setFlags({
        auction_enabled: response.auction_enabled,
        chat_enabled: response.chat_enabled,
        checkout_enabled: response.checkout_enabled,
        flags: response.flags
      })
    } catch (err: any) {
      console.error('Failed to fetch feature flags:', err)
      setError(err?.message || 'Failed to load feature flags')
      // Default to all enabled on error
      setFlags({
        auction_enabled: true,
        chat_enabled: true,
        checkout_enabled: true,
        flags: []
      })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchFeatureFlags()
    const handleUpdate = () => {
      fetchFeatureFlags()
    }
    window.addEventListener('feature-flags-updated', handleUpdate)
    
    return () => {
      window.removeEventListener('feature-flags-updated', handleUpdate)
    }
  }, [])

  const isFeatureEnabled = (featureName: FeatureName): boolean => {
    return flags[featureName] === true
  }

  const getFeatureReason = (featureName: FeatureName): { reason: string | null; isGlobal: boolean } => {
    const flag = flags.flags.find(f => f.feature_name === featureName)
    return {
      reason: flag?.reason || null,
      isGlobal: flag?.is_global || false
    }
  }

  return {
    flags,
    loading,
    error,
    isFeatureEnabled,
    getFeatureReason,
    refetch: fetchFeatureFlags
  }
}
