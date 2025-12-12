import React, { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Button from '@/components/common/Button'
import { cn } from '@/utils/cn'
import { useToast } from '@/components/common/ToastContainer'

type UserRow = {
  id: number
  name: string
  email: string
  role: 'BUYER' | 'SELLER' | 'ADMIN'
  balance: number
  created_at: string
}

type FeatureFlag = {
  feature_name: 'checkout_enabled' | 'chat_enabled' | 'auction_enabled'
  is_enabled: boolean
  reason?: string | null
}

type PaginatedUsers = {
  data: UserRow[]
  page: number
  total_pages: number
  total_items: number
  limit: number
}

const badgeStyles: Record<UserRow['role'], string> = {
  BUYER: 'bg-green-100 text-green-700 border border-green-200',
  SELLER: 'bg-blue-100 text-blue-700 border border-blue-200',
  ADMIN: 'bg-yellow-100 text-yellow-800 border border-yellow-200'
}

const roleOptions: { label: string; value: '' | UserRow['role'] }[] = [
  { label: 'Semua', value: '' },
  { label: 'Buyer', value: 'BUYER' },
  { label: 'Seller', value: 'SELLER' }
]

const featureLabels: Record<FeatureFlag['feature_name'], string> = {
  checkout_enabled: 'Checkout',
  chat_enabled: 'Chat',
  auction_enabled: 'Auction'
}

const adminFontFamily = "'Open Sauce One', 'Inter', 'Segoe UI', sans-serif"

const SkeletonRows = ({ rows = 5 }: { rows?: number }) => (
  <>
    {Array.from({ length: rows }).map((_, idx) => (
      <tr key={idx} className="animate-pulse">
        <td className="px-4 py-3">
          <div className="h-3 bg-gray-200 rounded" />
        </td>
        <td className="px-4 py-3">
          <div className="h-3 bg-gray-200 rounded w-24" />
        </td>
        <td className="px-4 py-3">
          <div className="h-3 bg-gray-200 rounded w-32" />
        </td>
        <td className="px-4 py-3">
          <div className="h-6 bg-gray-200 rounded w-16" />
        </td>
        <td className="px-4 py-3">
          <div className="h-3 bg-gray-200 rounded w-16" />
        </td>
        <td className="px-4 py-3">
          <div className="h-3 bg-gray-200 rounded w-24" />
        </td>
        <td className="px-4 py-3">
          <div className="h-8 bg-gray-200 rounded w-24" />
        </td>
      </tr>
    ))}
  </>
)

const Toggle: React.FC<{
  checked: boolean
  onChange: (val: boolean) => void
  label: string
  description?: string
  danger?: boolean
}> = ({ checked, onChange, label, description, danger }) => (
  <label className="flex items-center justify-between p-3 border border-gray-200 rounded-lg bg-white">
    <div>
      <p className="font-semibold text-gray-800">{label}</p>
      {description && <p className="text-sm text-gray-500">{description}</p>}
    </div>
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className={cn(
        'relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none',
        checked ? 'bg-[#4CAF50]' : danger ? 'bg-red-400' : 'bg-gray-300'
      )}
    >
      <span
        className={cn(
          'inline-block h-5 w-5 transform rounded-full bg-white transition-transform',
          checked ? 'translate-x-5' : 'translate-x-1'
        )}
      />
    </button>
  </label>
)

const Checkbox: React.FC<{
  checked: boolean
  onChange: (val: boolean) => void
}> = ({ checked, onChange }) => (
  <button
    type="button"
    onClick={() => onChange(!checked)}
    className={cn(
      'w-6 h-6 rounded border-2 flex items-center justify-center transition-all focus:outline-none focus:ring-2 focus:ring-[#4CAF50] focus:ring-offset-2',
      checked ? 'bg-[#4CAF50] border-[#4CAF50]' : 'bg-white border-gray-300'
    )}
  >
    {checked && (
      <svg className="w-4 h-4 text-white" viewBox="0 0 20 20" fill="currentColor">
        <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
      </svg>
    )}
  </button>
)

const Pagination: React.FC<{
  page: number
  totalPages: number
  onPageChange: (page: number) => void
}> = ({ page, totalPages, onPageChange }) => (
  <div className="flex items-center justify-between text-sm text-gray-600">
    <span>
      Halaman {page} dari {totalPages}
    </span>
    <div className="space-x-2">
      <Button
        size="sm"
        variant="outline"
        disabled={page <= 1}
        onClick={() => onPageChange(page - 1)}
      >
        Sebelumnya
      </Button>
      <Button
        size="sm"
        variant="outline"
        disabled={page >= totalPages}
        onClick={() => onPageChange(page + 1)}
      >
        Selanjutnya
      </Button>
    </div>
  </div>
)

const AdminHero: React.FC<{
  adminName: string
  onLogout: () => void
}> = ({ adminName, onLogout }) => (
  <div className="bg-white rounded-2xl border border-[#e1eadf] shadow-[0_12px_32px_rgba(45,83,52,0.08)] px-5 py-4 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
    <div className="flex items-center gap-4">
      <img src="/assets/logo.svg" alt="Nimonspedia" className="h-10 w-auto object-contain" />
    </div>

    <div className="flex items-center gap-3">
      <div className="px-4 py-2 rounded-full bg-[#f5f8f4] border border-[#dce9dd] shadow-inner text-right">
        <p className="text-[12px] font-semibold text-gray-500 leading-tight">Admin</p>
        <p className="text-sm font-extrabold text-gray-800 leading-tight max-w-[220px] truncate">
          {adminName || 'admin@mail.com'}
        </p>
      </div>
      <Button
        variant="outline"
        size="sm"
        onClick={onLogout}
        className="rounded-full border-[#57A663] text-[#2f5f36] font-semibold hover:bg-[#eafaea] px-5"
      >
        Logout
      </Button>
    </div>
  </div>
)

const FlagModal: React.FC<{
  open: boolean
  onClose: () => void
  user?: UserRow
  flags: FeatureFlag[]
  onChange: (flag: FeatureFlag) => void
  onSave: () => void
  saving: boolean
  error?: string | null
}> = ({ open, onClose, user, flags, onChange, onSave, saving, error }) => {
  if (!open || !user) return null
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-xl w-full p-6 space-y-4 border border-[#e1eadf]">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#57A663]">Kelola Flags</p>
            <h3 className="text-lg font-bold text-gray-900 leading-tight">{user.name}</h3>
            <p className="text-sm text-gray-500">{user.email}</p>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600"
            aria-label="Tutup"
            type="button"
          >
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 6l12 12M6 18L18 6" />
            </svg>
          </button>
        </div>

        <form onSubmit={(e) => { e.preventDefault(); onSave(); }} className="space-y-4">
          <div className="space-y-4 max-h-[60vh] overflow-y-auto pr-1">
          {flags.map((flag) => {
            const disabled = !flag.is_enabled
            const reasonKey =
              flag.feature_name === 'checkout_enabled'
                ? 'checkout'
                : flag.feature_name === 'chat_enabled'
                ? 'chat'
                : 'auction'
            return (
              <div key={flag.feature_name} className="border border-[#dce7d8] rounded-xl p-3 bg-[#f8fbf8]">
                <div className="flex items-center justify-between">
                  <div className="space-y-1">
                    <p className="font-semibold text-gray-800">{featureLabels[flag.feature_name]}</p>
                    <span
                      className={cn(
                        'inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold shadow-sm',
                        flag.is_enabled
                          ? 'bg-green-100 text-green-700 border border-green-200'
                          : 'bg-red-100 text-red-700 border border-red-200'
                      )}
                    >
                      {flag.is_enabled ? 'Aktif' : 'Nonaktif'}
                    </span>
                  </div>
                  <Checkbox
                    checked={flag.is_enabled}
                    onChange={(val) => onChange({ ...flag, is_enabled: val })}
                  />
                </div>
                {disabled && (
                  <div className="mt-3">
                    <label className="text-sm text-gray-700 mb-1 block">
                      Alasan nonaktif ({reasonKey}) <span className="text-red-500">*</span>
                    </label>
                    <textarea
                      className="w-full border border-[#d9e6d8] rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#57A663] bg-white"
                      rows={2}
                      value={flag.reason || ''}
                      onChange={(e) => onChange({ ...flag, reason: e.target.value })}
                      placeholder="Minimal 10 karakter"
                      required
                      minLength={10}
                    />
                  </div>
                )}
              </div>
            )
          })}
        </div>

        {error && <p className="text-sm text-red-600">{error}</p>}

        <div className="flex justify-end space-x-3">
          <Button variant="outline" onClick={onClose} className="rounded-lg" type="button">
            Batal
          </Button>
          <Button
            variant="success"
            type="submit"
            isLoading={saving}
            className="bg-[#57A663] hover:bg-[#4b9156]"
          >
            Simpan
          </Button>
        </div>
      </form>
      </div>
    </div>
  )
}

export const AdminDashboardPage: React.FC = () => {
  const navigate = useNavigate()
  const toast = useToast()
  const [adminName, setAdminName] = useState('')
  const [users, setUsers] = useState<UserRow[]>([])
  const [pagination, setPagination] = useState({ page: 1, total_pages: 1 })
  const [loadingUsers, setLoadingUsers] = useState(true)
  const [userError, setUserError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState<'' | UserRow['role']>('')

  const [modalOpen, setModalOpen] = useState(false)
  const [selectedUser, setSelectedUser] = useState<UserRow | undefined>()
  const [userFlags, setUserFlags] = useState<FeatureFlag[]>([])
  const [savingFlags, setSavingFlags] = useState(false)
  const [flagError, setFlagError] = useState<string | null>(null)

  const [globalFlags, setGlobalFlags] = useState<FeatureFlag[]>([])
  const [loadingGlobal, setLoadingGlobal] = useState(true)
  const [savingGlobal, setSavingGlobal] = useState(false)
  const [globalError, setGlobalError] = useState<string | null>(null)
  const [showGlobalConfirmModal, setShowGlobalConfirmModal] = useState(false)

  const token = useMemo(
    () => localStorage.getItem('nimonspedia_admin_jwt') || localStorage.getItem('admin_token'),
    []
  )

  const authFetch = async (url: string, options: RequestInit = {}) => {
    const res = await fetch(url, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        ...(options.headers || {})
      }
    })
    if (res.status === 401) {
      localStorage.removeItem('nimonspedia_admin_jwt')
      localStorage.removeItem('admin_token')
      navigate('/admin/login', { replace: true })
      throw new Error('Unauthorized')
    }
    return res
  }

  const handleLogout = () => {
    localStorage.removeItem('nimonspedia_admin_jwt')
    localStorage.removeItem('admin_token')
    navigate('/admin/login', { replace: true })
  }

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 300)
    return () => clearTimeout(t)
  }, [search])

  useEffect(() => {
    const init = async () => {
      if (!token) {
        navigate('/admin/login', { replace: true })
        return
      }
      try {
        const res = await authFetch('/api/admin/me')
        const data = await res.json()
        setAdminName(data?.admin?.email || 'Admin')
      } catch {
        navigate('/admin/login', { replace: true })
      }
    }
    init()
  }, [token])

  const loadUsers = async (page = 1) => {
    try {
      setLoadingUsers(true)
      setUserError(null)
      const params = new URLSearchParams()
      params.set('page', String(page))
      if (debouncedSearch) params.set('search', debouncedSearch)
      if (roleFilter) params.set('role', roleFilter)
      const res = await authFetch(`/api/admin/users?${params.toString()}`)
      const data: PaginatedUsers = await res.json()
      const filteredUsers = data.data.filter(user => user.role !== 'ADMIN')
      setUsers(filteredUsers)
      setPagination({ page: data.page, total_pages: data.total_pages })
    } catch (err: any) {
      setUserError(err?.message || 'Gagal memuat pengguna')
    } finally {
      setLoadingUsers(false)
    }
  }

  useEffect(() => {
    loadUsers(1)
  }, [debouncedSearch, roleFilter])

  const openFlagModal = async (user: UserRow) => {
    setSelectedUser(user)
    setModalOpen(true)
    setFlagError(null)
    setUserFlags([])
    try {
      const res = await authFetch(`/api/admin/users/${user.id}/feature-flags`)
      const data = await res.json()
      // For SELLER, exclude checkout_enabled flag
      const flags = user.role === 'SELLER' 
        ? (data.flags || []).filter((f: FeatureFlag) => f.feature_name !== 'checkout_enabled')
        : (data.flags || [])
      setUserFlags(flags)
    } catch (err: any) {
      setFlagError(err?.message || 'Gagal memuat flags')
    }
  }

  const saveUserFlags = async () => {
    if (!selectedUser) return
    setSavingFlags(true)
    setFlagError(null)
    try {
      const res = await authFetch(`/api/admin/users/${selectedUser.id}/feature-flags`, {
        method: 'PATCH',
        body: JSON.stringify({
          checkout_enabled: userFlags.find((f) => f.feature_name === 'checkout_enabled')?.is_enabled,
          chat_enabled: userFlags.find((f) => f.feature_name === 'chat_enabled')?.is_enabled,
          auction_enabled: userFlags.find((f) => f.feature_name === 'auction_enabled')?.is_enabled,
          reason_checkout: userFlags.find((f) => f.feature_name === 'checkout_enabled')?.reason,
          reason_chat: userFlags.find((f) => f.feature_name === 'chat_enabled')?.reason,
          reason_auction: userFlags.find((f) => f.feature_name === 'auction_enabled')?.reason
        })
      })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        setFlagError(err?.message || 'Gagal menyimpan flags')
        return
      }
      setModalOpen(false)
      toast.success('Berhasil menyimpan flags individu')
      window.dispatchEvent(new Event('feature-flags-updated'))
    } catch (err: any) {
      setFlagError(err?.message || 'Gagal menyimpan flags')
    } finally {
      setSavingFlags(false)
    }
  }

  const loadGlobalFlags = async () => {
    try {
      setLoadingGlobal(true)
      setGlobalError(null)
      const res = await authFetch('/api/admin/global-feature-flags')
      const data = await res.json()
      setGlobalFlags(data.flags || [])
    } catch (err: any) {
      setGlobalError(err?.message || 'Gagal memuat global flags')
    } finally {
      setLoadingGlobal(false)
    }
  }

  useEffect(() => {
    loadGlobalFlags()
  }, [])

  const saveGlobalFlags = async () => {
    setShowGlobalConfirmModal(false)
    setSavingGlobal(true)
    setGlobalError(null)
    try {
      const res = await authFetch('/api/admin/global-feature-flags', {
        method: 'PATCH',
        body: JSON.stringify({
          auction_enabled: globalFlags.find((f) => f.feature_name === 'auction_enabled')?.is_enabled,
          auction_reason: globalFlags.find((f) => f.feature_name === 'auction_enabled')?.reason,
          chat_enabled: globalFlags.find((f) => f.feature_name === 'chat_enabled')?.is_enabled,
          chat_reason: globalFlags.find((f) => f.feature_name === 'chat_enabled')?.reason,
          checkout_enabled: globalFlags.find((f) => f.feature_name === 'checkout_enabled')?.is_enabled,
          checkout_reason: globalFlags.find((f) => f.feature_name === 'checkout_enabled')?.reason
        })
      })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        setGlobalError(err?.message || 'Gagal menyimpan global flags')
        return
      }
      await loadGlobalFlags()
      toast.success('Global flags berhasil disimpan')
    } catch (err: any) {
      setGlobalError(err?.message || 'Gagal menyimpan global flags')
      toast.error(err?.message || 'Gagal menyimpan global flags')
    } finally {
      setSavingGlobal(false)
    }
  }

  const formatDate = (value: string) => {
    try {
      return new Date(value).toLocaleDateString('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric'
      })
    } catch {
      return value
    }
  }

  return (
    <div
      className="min-h-screen bg-gradient-to-b from-[#f7faf7] via-[#f1f6f2] to-[#ecf2ed]"
      style={{ fontFamily: adminFontFamily }}
    >
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <AdminHero adminName={adminName} onLogout={handleLogout} />

        {/* User Management */}
        <section className="bg-white/95 rounded-2xl shadow-[0_14px_44px_rgba(45,83,52,0.08)] border border-[#e1eadf] p-6">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 mb-5">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#57A663]">
                Dashboard Admin
              </p>
              <h2 className="text-2xl font-black text-gray-900 leading-snug">User Management</h2>
            </div>
            <div className="flex items-center gap-3">
              <span className="px-3 py-1 rounded-full bg-[#f1f7f1] text-[#2f5f36] text-xs font-semibold border border-[#d8e7d8] shadow-inner">
                Ditampilkan: {loadingUsers ? 'Memuat...' : `${users.length} user`}
              </span>
              <span className="px-3 py-1 rounded-full bg-white text-gray-600 text-xs font-semibold border border-[#e4ebdf] shadow-sm">
                Filter: {roleFilter ? roleFilter.toLowerCase() : 'semua'}
              </span>
            </div>
          </div>

          <div className="flex flex-col md:flex-row md:items-center gap-3 mb-4">
            <div className="relative w-full md:w-72">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">
                <svg className="w-4 h-4" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="9" cy="9" r="6" />
                  <path d="M14 14l4 4" strokeLinecap="round" />
                </svg>
              </span>
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama atau email..."
                className="w-full border border-[#d9e6d8] rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#57A663] bg-white/90 pl-10 shadow-inner"
              />
            </div>
            <div className="relative w-full md:w-44">
              <select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value as any)}
                className="w-full border border-[#d9e6d8] rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#57A663] bg-white/90 pr-10 appearance-none shadow-inner"
              >
                {roleOptions.map((opt) => (
                  <option key={opt.label} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-gray-400">
                <svg className="w-4 h-4" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M6 8l4 4 4-4" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </span>
            </div>
          </div>

          <div className="overflow-x-auto border border-[#e2eadf] rounded-2xl shadow-[inset_0_1px_0_rgba(255,255,255,0.9)] bg-white">
            <table className="min-w-full divide-y divide-[#eef2ec]">
              <thead className="bg-[#f6fbf7]">
                <tr className="text-left text-sm text-gray-700">
                  <th className="px-4 py-3 font-semibold">ID</th>
                  <th className="px-4 py-3 font-semibold">Nama</th>
                  <th className="px-4 py-3 font-semibold">Email</th>
                  <th className="px-4 py-3 font-semibold">Role</th>
                  <th className="px-4 py-3 font-semibold">Balance</th>
                  <th className="px-4 py-3 font-semibold">Tanggal Daftar</th>
                  <th className="px-4 py-3 font-semibold">Aksi</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-[#f1f4f0]">
                {loadingUsers ? (
                  <SkeletonRows rows={5} />
                ) : userError ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-6 text-center text-sm text-red-600">
                      {userError}{' '}
                      <button className="text-[#4CAF50]" onClick={() => loadUsers(pagination.page)}>
                        Coba lagi
                      </button>
                    </td>
                  </tr>
                ) : users.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-6 text-center text-sm text-gray-500">
                      Tidak ada pengguna
                    </td>
                  </tr>
                ) : (
                  users.map((user) => (
                    <tr key={user.id} className="hover:bg-[#f8fbf8] text-sm text-gray-800 transition-colors">
                      <td className="px-4 py-3 align-middle">{user.id}</td>
                      <td className="px-4 py-3 align-middle">{user.name}</td>
                      <td className="px-4 py-3 align-middle">{user.email}</td>
                      <td className="px-4 py-3 align-middle">
                        <span className={cn('px-2 py-1 rounded-full text-xs font-semibold shadow-sm', badgeStyles[user.role])}>
                          {user.role.toLowerCase()}
                        </span>
                      </td>
                      <td className="px-4 py-3 align-middle">Rp{user.balance.toLocaleString('id-ID')}</td>
                      <td className="px-4 py-3 align-middle">{formatDate(user.created_at)}</td>
                      <td className="px-4 py-3 align-middle">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => openFlagModal(user)}
                          className="border-[#57A663] text-[#2f5f36] hover:bg-[#eafaea] font-semibold rounded-lg"
                        >
                          Kelola Flags
                        </Button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="mt-5 pt-4 border-t border-[#eef3ec]">
            <Pagination
              page={pagination.page}
              totalPages={pagination.total_pages}
              onPageChange={(p) => loadUsers(p)}
            />
          </div>
        </section>

        {/* Global Feature Flags */}
        <section className="bg-white/95 rounded-2xl shadow-[0_12px_36px_rgba(45,83,52,0.08)] border border-[#e1eadf] p-6">
          <div className="flex items-start justify-between mb-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#57A663]">
                Pengaturan Fitur
              </p>
              <h2 className="text-xl font-black text-gray-900">Global Feature Flags</h2>
            </div>
          </div>

          {loadingGlobal ? (
            <div className="space-y-3">
              <div className="h-12 bg-[#eef3ec] rounded animate-pulse" />
              <div className="h-12 bg-[#eef3ec] rounded animate-pulse" />
              <div className="h-12 bg-[#eef3ec] rounded animate-pulse" />
            </div>
          ) : globalError ? (
            <div className="text-sm text-red-600">
              {globalError}{' '}
              <button className="text-[#4CAF50]" onClick={loadGlobalFlags}>
                Coba lagi
              </button>
            </div>
          ) : (
            <form onSubmit={(e) => { e.preventDefault(); setShowGlobalConfirmModal(true); }} className="space-y-4">
              <div className="space-y-4">
                {globalFlags.map((flag) => {
                const off = !flag.is_enabled
                return (
                  <div key={flag.feature_name} className="border border-[#dce7d8] rounded-xl p-4 bg-[#f7fbf7] shadow-inner">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-semibold text-gray-800">{featureLabels[flag.feature_name]}</p>
                        <span
                          className={cn(
                            'inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold mt-1 shadow-sm',
                            flag.is_enabled
                              ? 'bg-green-100 text-green-700 border border-green-200'
                              : 'bg-red-100 text-red-700 border border-red-200'
                          )}
                        >
                          {flag.is_enabled ? 'Aktif' : 'Nonaktif'}
                        </span>
                      </div>
                      <Toggle
                        checked={flag.is_enabled}
                        onChange={(val) =>
                          setGlobalFlags((prev) =>
                            prev.map((f) =>
                              f.feature_name === flag.feature_name ? { ...f, is_enabled: val } : f
                            )
                          )
                        }
                        label=""
                        danger
                      />
                    </div>
                    {off && (
                      <div className="mt-3">
                        <label className="text-sm text-gray-700 mb-1 block">
                          Alasan nonaktif (min 20 karakter)
                        </label>
                        <textarea
                          className="w-full border border-[#d9e6d8] rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#57A663] bg-white"
                          rows={3}
                          value={flag.reason || ''}
                          onChange={(e) =>
                            setGlobalFlags((prev) =>
                              prev.map((f) =>
                                f.feature_name === flag.feature_name ? { ...f, reason: e.target.value } : f
                              )
                            )
                          }
                          required
                          minLength={20}
                        />
                      </div>
                    )}
                  </div>
                )
              })}
              </div>

              <div className="mt-4 flex justify-end">
                <Button
                  variant="success"
                  type="submit"
                  isLoading={savingGlobal}
                  className="bg-[#57A663] hover:bg-[#4b9156] border-transparent px-5 font-semibold"
                >
                  Simpan Global Flags
                </Button>
              </div>
            </form>
          )}
        </section>
      </main>

      <FlagModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        user={selectedUser}
        flags={userFlags}
        onChange={(flag) =>
          setUserFlags((prev) => prev.map((f) => (f.feature_name === flag.feature_name ? flag : f)))
        }
        onSave={saveUserFlags}
        saving={savingFlags}
        error={flagError}
      />

      {/* Global Flags Confirmation Modal */}
      {showGlobalConfirmModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 space-y-4 border border-[#e1eadf]">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-lg font-bold text-gray-900">Konfirmasi Simpan</h3>
                <p className="text-sm text-gray-600 mt-1">
                  Apakah Anda yakin ingin menyimpan perubahan global feature flags?
                </p>
              </div>
            </div>
            <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3">
              <p className="text-sm text-yellow-800">
                Perubahan ini akan mempengaruhi semua pengguna di sistem.
              </p>
            </div>
            <div className="flex justify-end space-x-3">
              <Button
                variant="outline"
                onClick={() => setShowGlobalConfirmModal(false)}
                className="rounded-lg"
              >
                Batal
              </Button>
              <Button
                variant="success"
                onClick={saveGlobalFlags}
                isLoading={savingGlobal}
                className="bg-[#57A663] hover:bg-[#4b9156]"
              >
                Ya, Simpan
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}