import { useState, useEffect } from 'react'
import { ApiError } from '@/types/api'

export interface UseApiState<T> {
  data: T | null
  loading: boolean
  error: string | null
  refetch: () => Promise<void>
}

export function useApi<T>(
  apiFunction: () => Promise<T>,
  dependencies: any[] = []
): UseApiState<T> {
  const [data, setData] = useState<T | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchData = async () => {
    try {
      setLoading(true)
      setError(null)
      const result = await apiFunction()
      setData(result)
    } catch (err) {
      const apiError = err as ApiError
      setError(apiError.message || 'An error occurred')
      setData(null)
    } finally {
      setLoading(false)
    }
  }

  const refetch = async () => {
    await fetchData()
  }

  useEffect(() => {
    fetchData()
  }, dependencies)

  return { data, loading, error, refetch }
}

export interface UseMutationState<T, V> {
  data: T | null
  loading: boolean
  error: string | null
  mutate: (variables: V) => Promise<T>
  reset: () => void
}

export function useMutation<T, V>(
  mutationFunction: (variables: V) => Promise<T>
): UseMutationState<T, V> {
  const [data, setData] = useState<T | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const mutate = async (variables: V): Promise<T> => {
    try {
      setLoading(true)
      setError(null)
      const result = await mutationFunction(variables)
      setData(result)
      return result
    } catch (err) {
      const apiError = err as ApiError
      const errorMessage = apiError.message || 'An error occurred'
      setError(errorMessage)
      throw err
    } finally {
      setLoading(false)
    }
  }

  const reset = () => {
    setData(null)
    setError(null)
    setLoading(false)
  }

  return { data, loading, error, mutate, reset }
}