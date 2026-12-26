import type { ReactNode } from 'react'
import { Flag, Heart, UserRound } from 'lucide-react'
import type { StoreComment } from '@/services/storeCommentsService'

export const commentCardClass =
  'rounded-[16px] border border-[#E6E0D5] bg-[#FFFFFF] p-4 dark:border-border-default dark:bg-surface'
export const commentMutedClass = 'text-[#5C6760] dark:text-text-secondary'
export const commentIconClass = `grid size-8 shrink-0 place-items-center rounded-[12px] ${commentMutedClass} enabled:hover:bg-surface-secondary focus-visible:outline-2 focus-visible:outline-focus disabled:cursor-not-allowed`
export const commentFieldClass = `w-full resize-y rounded-[12px] border border-[#E6E0D5] bg-[#FAF6EE] p-2 text-sm leading-[22px] placeholder:text-[#5C6760] focus-visible:outline-2 focus-visible:outline-focus dark:border-border-default dark:bg-background dark:placeholder:text-text-secondary`
export const commentButtonClass = 'h-11! rounded-[12px]!'

const commentDate = new Intl.DateTimeFormat('fa-IR', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'Asia/Tehran',
})

export function CommentCard({
  comment,
  storeName,
  owned = false,
  beforeReport,
  afterReport,
  bodyEditor,
  replyButton,
  replyEditor,
}: {
  comment: StoreComment
  storeName: string
  owned?: boolean
  beforeReport?: ReactNode
  afterReport?: ReactNode
  bodyEditor?: ReactNode
  replyButton?: ReactNode
  replyEditor?: ReactNode
}) {
  const liked = comment.liked_by_viewer === true

  return (
    <article
      className={`${commentCardClass} flex flex-col gap-2 text-[#1D2722] dark:text-text-primary`}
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
        <div className="flex shrink-0 gap-1">
          {beforeReport}
          <button
            type="button"
            disabled
            className={commentIconClass}
            aria-label="گزارش دیدگاه"
            title="گزارش دیدگاه فعلاً در دسترس نیست"
          >
            <Flag className="size-[18px]" strokeWidth={1.75} aria-hidden="true" />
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
        {replyButton}
        <button
          type="button"
          disabled
          className={`inline-flex h-7 cursor-not-allowed items-center justify-center gap-1 rounded-full border px-2 text-xs leading-[18px] font-medium ${liked ? 'border-[#C93B3B] bg-[#FDECEC] text-[#C93B3B]' : `border-[#E6E0D5] dark:border-border-default ${commentMutedClass}`}`}
          aria-label={liked ? 'لغو پسند دیدگاه' : 'پسندیدن دیدگاه'}
          aria-pressed={liked}
          title="پسندیدن دیدگاه فعلاً در دسترس نیست"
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
      {replyEditor}
    </article>
  )
}
