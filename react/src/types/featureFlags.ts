export interface FeatureFlag {
  id: string
  name: string
  description: string
  isEnabled: boolean
  scope: 'global' | 'user'
  createdAt: string
  updatedAt: string
}

export interface UserFeatureFlag {
  id: string
  userId: string
  flagId: string
  flagName: string
  isEnabled: boolean
  disabledReason?: string
  createdAt: string
  updatedAt: string
}

export interface ToggleFeatureFlagRequest {
  flagId: string
  userId?: string
  isEnabled: boolean
  reason?: string
}

export interface FeatureFlagsResponse {
  global: FeatureFlag[]
  userFlags: UserFeatureFlag[]
}

export interface FeatureFlagState {
  flags: FeatureFlag[]
  userFlags: Record<string, UserFeatureFlag[]>
  isLoading: boolean
  error: string | null
}