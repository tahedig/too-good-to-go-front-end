import { useState, type ReactNode } from 'react'
import { Flag, Heart, UserRound } from 'lucide-react'
import { ApiError } from '@/lib/api/client'
import {
  storeCommentsService,
  type StoreComment,
  type StoreCommentLike,
} from '@/services/storeCommentsService'
import { CommentReportDialog } from './CommentReportDialog'
import { commentCardClass, commentIconClass, commentMutedClass } from './commentStyles'

const commentDate = new Intl.DateTimeFormat('fa-IR', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'Asia/Tehran',
})

export function CommentCard({
  comment,
  storeId,
  storeName,
  owned = false,
  canInteract,
  busy,
  onLikeChange,
  onReported,
  beforeReport,
  afterReport,
  bodyEditor,
  replyButton,
  replyEditor,
  embedded = false,
  readOnly = false,
}: {
  comment: StoreComment
  storeId: string
  storeName: string
  owned?: boolean
  canInteract: boolean
  busy: boolean
  onLikeChange: (result: StoreCommentLike) => void
  onReported?: () => void
  beforeReport?: ReactNode
  afterReport?: ReactNode
  bodyEditor?: ReactNode
  replyButton?: ReactNode
  replyEditor?: ReactNode
  embedded?: boolean
  readOnly?: boolean
}) {
  const [liking, setLiking] = useState(false)
  const [likeError, setLikeError] = useState('')
  const [reportOpen, setReportOpen] = useState(false)
  const [reportMessage, setReportMessage] = useState('')
  const liked = comment.liked_by_viewer === true
  const reported = comment.reported_by_viewer || Boolean(reportMessage)
  const likeLabel = liked ? 'لغو پسند دیدگاه' : 'پسندیدن دیدگاه'
  const reportLabel = reported ? 'دیدگاه گزارش شده است' : 'گزارش دیدگاه'
  const signInHint = 'برای انجام این کار با حساب مشتری یا فروشنده وارد شوید.'

  async function toggleLike() {
    if (!canInteract || busy || liking) return
    setLiking(true)
    setLikeError('')
    try {
      onLikeChange(await storeCommentsService.setLike(storeId, comment.id, !liked))
    } catch (error) {
      setLikeError(
        error instanceof ApiError && (error.status === 401 || error.status === 403)
          ? error.message
          : 'به‌روزرسانی پسند دیدگاه ناموفق بود. دوباره تلاش کنید.',
      )
    } finally {
      setLiking(false)
    }
  }

  return (
    <article
      className={`${embedded ? 'py-4' : commentCardClass} flex flex-col gap-2 text-[#1D2722] dark:text-text-primary`}
    >
      <header className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span
            className={`grid size-9 shrink-0 place-items-center rounded-full bg-[#EEE8DD] dark:bg-surface-secondary ${commentMutedClass}`}
          >
            <UserRound className="size-5" strokeWidth={1.75} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h3 className="wrap-anywhere text-base leading-6 font-semibold">
              {comment.author_display_name?.trim() || (owned ? 'شما' : 'مشتری')}
            </h3>
            <time
              dateTime={comment.created_at}
              className={`block text-xs leading-[18px] font-medium ${commentMutedClass}`}
            >
              {commentDate.format(new Date(comment.created_at))}
            </time>
          </div>
        </div>
        <div className={`flex shrink-0 gap-1 ${embedded || readOnly ? 'hidden' : ''}`}>
          {beforeReport}
          <button
            type="button"
            disabled={!canInteract || busy || reported}
            className={commentIconClass}
            aria-label={reportLabel}
            title={canInteract ? reportLabel : signInHint}
            onClick={() => setReportOpen(true)}
          >
            <Flag
              className="size-[18px]"
              fill={reported ? 'currentColor' : 'none'}
              strokeWidth={1.75}
              aria-hidden="true"
            />
          </button>
          {afterReport}
        </div>
      </header>
      {bodyEditor ?? (
        <p
          dir="auto"
          className="wrap-anywhere whitespace-pre-wrap text-right text-sm leading-[22px]"
        >
          {comment.body}
        </p>
      )}
      {comment.reply && (
        <div className="space-y-1 rounded-[12px] bg-[#EEE8DD] p-2 dark:bg-surface-secondary">
          <p className="text-xs leading-[18px] font-medium">پاسخ فروشگاه · {storeName}</p>
          <p
            dir="auto"
            className={`wrap-anywhere whitespace-pre-wrap text-right text-sm leading-[22px] ${commentMutedClass}`}
          >
            {comment.reply.body}
          </p>
        </div>
      )}
      <footer
        className={`flex min-h-8 items-center ${replyButton ? 'justify-between' : 'justify-end pt-1'}`}
      >
        <div className="flex items-center gap-2">
          {replyButton}
          {embedded && !readOnly && (
            <button
              type="button"
              disabled={!canInteract || busy || reported}
              className={commentIconClass}
              aria-label={reportLabel}
              title={canInteract ? reportLabel : signInHint}
              onClick={() => setReportOpen(true)}
            >
              <Flag
                className="size-[18px]"
                fill={reported ? 'currentColor' : 'none'}
                strokeWidth={1.75}
                aria-hidden="true"
              />
            </button>
          )}
        </div>
        <button
          type="button"
          disabled={!canInteract || busy || liking}
          className={`inline-flex h-7 items-center justify-center gap-1 rounded-full border px-2 text-xs leading-[18px] font-medium focus-visible:outline-2 focus-visible:outline-focus disabled:cursor-not-allowed ${liked ? 'border-[#C93B3B] bg-[#FDECEC] text-[#C93B3B]' : `border-[#E6E0D5] enabled:hover:bg-surface-secondary dark:border-border-default ${commentMutedClass}`}`}
          aria-label={`${likeLabel}، ${comment.like_count?.toLocaleString('fa-IR') ?? '—'} پسند`}
          aria-pressed={liked}
          aria-busy={liking || undefined}
          title={readOnly ? 'تعداد پسندها' : canInteract ? likeLabel : signInHint}
          onClick={() => void toggleLike()}
        >
          <Heart
            className="size-[18px]"
            strokeWidth={1.75}
            fill={liked ? 'currentColor' : 'none'}
            aria-hidden="true"
          />
          <span>{comment.like_count?.toLocaleString('fa-IR') ?? '—'}</span>
        </button>
      </footer>
      {likeError && (
        <p role="alert" className="text-xs text-error">
          {likeError}
        </p>
      )}
      {reportMessage && (
        <p role="status" className={`text-xs ${commentMutedClass}`}>
          {reportMessage}
        </p>
      )}
      {replyEditor}
      {reportOpen && (
        <CommentReportDialog
          storeId={storeId}
          commentId={comment.id}
          onClose={() => setReportOpen(false)}
          onReported={(message) => {
            setReportMessage(message)
            setReportOpen(false)
            onReported?.()
          }}
        />
      )}
    </article>
  )
}
