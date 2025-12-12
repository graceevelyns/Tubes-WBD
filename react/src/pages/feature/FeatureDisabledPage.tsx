import React, { useMemo } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { FeatureName } from '@/components/common/FeatureGate'
import { useFeatureAccess } from '@/contexts/FeatureAccessContext'

type LocationState = {
  feature?: FeatureName
  reason?: string | null
  isGlobal?: boolean
  from?: string
}

const featureLabels: Record<FeatureName, string> = {
  auction: 'Auction',
  chat: 'Chat',
  checkout: 'Checkout'
}

export const FeatureDisabledPage: React.FC = () => {
  const location = useLocation()
  const navigate = useNavigate()
  const { features } = useFeatureAccess()

  const state = (location.state || {}) as LocationState

  const targetFeature: FeatureName | null = useMemo(() => {
    if (state.feature) return state.feature
    const firstDisabled = (Object.keys(features) as FeatureName[]).find(
      (key) => !features[key].enabled
    )
    return firstDisabled ?? null
  }, [state.feature, features])

  const featureStatus = targetFeature ? features[targetFeature] : null
  const reason =
    state.reason ??
    featureStatus?.reason ??
    (featureStatus?.isGlobal
      ? 'Fitur sedang maintenance untuk semua pengguna.'
      : 'Fitur ini sedang dimatikan untuk akun Anda.')

  const headline = featureStatus?.isGlobal
    ? 'Sedang Maintenance'
    : 'Maaf, kamu belum bisa akses'

  const subheadline = targetFeature
    ? `Fitur ${featureLabels[targetFeature]} sementara tidak tersedia.`
    : 'Halaman ini tidak bisa kamu akses sekarang.'

  return (
    <div className="min-h-screen bg-white flex items-center justify-center px-4 py-10">
      <div className="max-w-3xl w-full bg-white rounded-3xl shadow-[0_20px_80px_rgba(0,0,0,0.08)] border border-gray-100 p-10">
        <p className="text-sm font-semibold text-green-600 uppercase tracking-[0.2em] mb-3">
          Feature Disabled
        </p>
        <h1 className="text-3xl md:text-4xl font-extrabold text-gray-900 leading-tight mb-3">
          {headline}
        </h1>
        <p className="text-lg text-gray-700 mb-4">
          {subheadline}
        </p>
        {reason && (
          <div className="bg-gray-50 border border-gray-200 rounded-2xl p-4 text-gray-800 text-sm leading-relaxed">
            <p className="font-semibold text-gray-900 mb-1">
              {featureStatus?.isGlobal ? 'Alasan maintenance' : 'Alasan khusus untuk kamu'}
            </p>
            <p>{reason}</p>
          </div>
        )}

        <div className="mt-6">
          <button
            type="button"
            onClick={() => navigate(state.from || '/')}
            className="inline-flex items-center justify-center px-5 py-3 rounded-xl bg-[#57A663] text-white font-semibold hover:bg-[#4c8f54] transition-colors shadow-lg shadow-green-100"
          >
            Kembali
          </button>
        </div>
      </div>
    </div>
  )
}

export default FeatureDisabledPage
