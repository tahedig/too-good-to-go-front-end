import { apiRequest } from '@/lib/api/client'

export type AdminProfile = {
  user_id: string
  display_name: string
  phone: string
  role: string
}

export const adminProfileApi = {
  get(signal?: AbortSignal) {
    return apiRequest<AdminProfile>('/admin/profile', { signal })
  },
  update(displayName: string, signal?: AbortSignal) {
    return apiRequest<AdminProfile>('/admin/profile', {
      method: 'PATCH',
      body: JSON.stringify({ display_name: displayName }),
      signal,
    })
  },
}
