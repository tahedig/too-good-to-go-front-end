import { apiRequest } from '@/lib/api/client'

export type AccountPreferencesDto = {
  notifications_enabled?: boolean
  new_order_notifications_enabled?: boolean
  pickup_reminders_enabled: boolean
}

export const accountPreferencesService = {
  get(signal?: AbortSignal) {
    return apiRequest<AccountPreferencesDto>('/account/preferences', { signal })
  },
  update(update: Partial<AccountPreferencesDto>, signal?: AbortSignal) {
    return apiRequest<AccountPreferencesDto>('/account/preferences', {
      method: 'PATCH',
      body: JSON.stringify(update),
      signal,
    })
  },
}
