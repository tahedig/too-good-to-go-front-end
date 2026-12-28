import { apiRequest } from '@/lib/api/client'

// Proposed moderation contract, pending the backend's admin endpoints.
export type CommentReportStatus = 'pending' | 'reviewed' | 'rejected'

export type AdminCommentReport = {
  id: string
  store_id: string
  store_name: string
  comment_id: string
  comment_body: string
  comment_author_display_name: string | null
  reporter_display_name: string | null
  reason: string
  status: CommentReportStatus
  review_note: string | null
  created_at: string
}

type CommentReportPage = {
  items: AdminCommentReport[]
  page: number
  has_more: boolean
  total_count: number
}

export const adminCommentReportsApi = {
  list(status: 'all' | CommentReportStatus, page: number, signal?: AbortSignal) {
    const query = new URLSearchParams({ page: String(page), limit: '20' })
    if (status !== 'all') query.set('status', status)
    return apiRequest<CommentReportPage>(`/admin/comment-reports?${query}`, { signal })
  },

  review(id: string, status: Exclude<CommentReportStatus, 'pending'>, reviewNote: string) {
    return apiRequest<AdminCommentReport>(`/admin/comment-reports/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ status, review_note: reviewNote }),
    })
  },
}
