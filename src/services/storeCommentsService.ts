import { apiRequest } from '@/lib/api/client'

export type StoreComment = {
  id: string
  author_id: string
  body: string
  created_at: string
  updated_at: string
  author_display_name?: string | null
  like_count?: number
  liked_by_viewer?: boolean
  reply?: { body: string; created_at: string; updated_at: string } | null
}

type StoreCommentPage = {
  items: StoreComment[]
  page: number
  has_more: boolean
  total_count?: number
}

function commentsPath(storeId: string) {
  return `/stores/${encodeURIComponent(storeId)}/comments`
}

function commentPath(storeId: string, commentId: string) {
  return `${commentsPath(storeId)}/${encodeURIComponent(commentId)}`
}

export const storeCommentsService = {
  list(storeId: string, page: number, signal?: AbortSignal) {
    return apiRequest<StoreCommentPage>(`${commentsPath(storeId)}?page=${page}`, { signal })
  },

  create(storeId: string, body: string) {
    return apiRequest<StoreComment>(commentsPath(storeId), {
      method: 'POST',
      body: JSON.stringify({ body }),
    })
  },

  update(storeId: string, commentId: string, body: string) {
    return apiRequest<StoreComment>(commentPath(storeId, commentId), {
      method: 'PATCH',
      body: JSON.stringify({ body }),
    })
  },

  remove(storeId: string, commentId: string) {
    return apiRequest<void>(commentPath(storeId, commentId), { method: 'DELETE' })
  },
}
