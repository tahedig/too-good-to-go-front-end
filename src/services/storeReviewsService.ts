import { apiRequest } from '@/lib/api/client'

export type StoreReview = {
  id: string
  rating: number
  body: string
  created_at: string
  updated_at: string
}

export type StoreRating = {
  rating_avg: number
  rating_count: number
}

export type StoreReviewPage = StoreRating & {
  items: StoreReview[]
  page: number
  has_more: boolean
}

function orderReviewPath(orderId: string) {
  return `/orders/${encodeURIComponent(orderId)}/review`
}

export const storeReviewsService = {
  list(storeId: string, page: number, signal?: AbortSignal, limit = 20) {
    return apiRequest<StoreReviewPage>(
      `/stores/${encodeURIComponent(storeId)}/reviews?page=${page}&limit=${limit}`,
      { signal },
    )
  },

  listForAdmin(storeId: string, page: number, signal?: AbortSignal, limit = 20) {
    return apiRequest<StoreReviewPage>(
      `/admin/stores/${encodeURIComponent(storeId)}/reviews?page=${page}&limit=${limit}`,
      { signal },
    )
  },

  getForOrder(orderId: string, signal?: AbortSignal) {
    return apiRequest<StoreReview>(orderReviewPath(orderId), { signal })
  },

  submit(orderId: string, rating: number, body: string) {
    return apiRequest<StoreReview>(orderReviewPath(orderId), {
      method: 'POST',
      body: JSON.stringify({ rating, body }),
    })
  },
}
