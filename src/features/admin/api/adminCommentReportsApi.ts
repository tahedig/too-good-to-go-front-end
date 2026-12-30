import { apiRequest } from '@/lib/api/client'
import { buildAdminQuery } from './../utils/adminFormat'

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
  reviewed_at?: string | null
  delete_comment: boolean
  comment_deleted: boolean
}

type CommentReportPage = {
  items: AdminCommentReport[]
  page: number
  has_more: boolean
  total_count: number
}

export const adminCommentReportsApi = {
  listForStore(storeId: string, page: number, admin: boolean, signal?: AbortSignal) {
    const query = buildAdminQuery({
      page,
      limit: 50,
      store_id: admin && storeId ? storeId : undefined,
    })
    const path = admin
      ? '/admin/comment-reports'
      : `/vendor/stores/${encodeURIComponent(storeId)}/comment-reports`
    return apiRequest<CommentReportPage>(`${path}${query}`, { signal })
  },
  list(status: 'all' | CommentReportStatus, page: number, signal?: AbortSignal) {
    const query = buildAdminQuery({
      page,
      limit: 20,
      status: status !== 'all' ? status : undefined,
    })
    return apiRequest<CommentReportPage>(`/admin/comment-reports${query}`, { signal })
  },

  review(
    id: string,
    status: Exclude<CommentReportStatus, 'pending'>,
    reviewNote: string,
    deleteComment = false,
  ) {
    return apiRequest<AdminCommentReport>(`/admin/comment-reports/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ status, review_note: reviewNote, delete_comment: deleteComment }),
    })
  },
}
