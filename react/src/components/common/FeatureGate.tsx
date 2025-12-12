import React from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useFeatureAccess } from '@/contexts/FeatureAccessContext'

export type FeatureName = 'auction' | 'chat' | 'checkout'

interface FeatureGateProps {
  feature: FeatureName
  children: React.ReactNode
}

export const FeatureGate: React.FC<FeatureGateProps> = ({ feature, children }) => {
  const { features, loading } = useFeatureAccess()
  const location = useLocation()
  const status = features[feature]

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center text-gray-500">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-green-600 mx-auto mb-3" />
          <p>Mengecek status fitur...</p>
        </div>
      </div>
    )
  }

  if (!status.enabled) {
    return (
      <Navigate
        to="/feature-disabled"
        replace
        state={{
          feature,
          reason: status.reason,
          isGlobal: status.isGlobal,
          from: location.pathname
        }}
      />
    )
  }

  return <>{children}</>
}
