import { useEffect, useId, useState } from 'react'
import { ArrowRight, Reply } from 'lucide-react'
import { Link, Navigate, useLocation, useParams } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { InlineAlert } from '@/components/ui/InlineAlert'
import { getCurrentAuth } from '@/features/auth/session'
import {
  CommentCard,
  commentFieldClass,
  commentMutedClass,
} from '@/features/store-comments/CommentCard'
import { useStoreComments } from '@/features/store-comments/useStoreComments'
import type { StoreComment } from '@/services/storeCommentsService'
import { storeService } from '@/services/storeService'

function VendorReply({ storeName, comment }: { storeName: string; comment: StoreComment }) {
  const formId = useId()
  const [open, setOpen] = useState(false)

  return (
    <CommentCard
      comment={comment}
      storeName={storeName}
      replyButton={
        <button
          type="button"
          aria-label="پاسخ به دیدگاه"
          aria-controls={formId}
          aria-expanded={open}
          className="grid size-9 place-items-center rounded-full border border-[#E6E0D5] text-[#263D32] hover:bg-surface-secondary focus-visible:outline-2 focus-visible:outline-focus dark:border-border-default dark:text-text-primary"
          onClick={() => setOpen((value) => !value)}
        >
          <Reply className="size-[18px]" strokeWidth={1.75} aria-hidden="true" />
        </button>
      }
      replyEditor={
        <div id={formId} hidden={!open}>
          <div className="flex flex-col gap-2 border-t border-[#E6E0D5] pt-2 dark:border-border-default">
            <label
              htmlFor={`${formId}-body`}
              className={`text-xs leading-[18px] font-medium ${commentMutedClass}`}
            >
              پاسخ فروشگاه
            </label>
            <textarea
              id={`${formId}-body`}
              placeholder="پاسخ خود را بنویسید…"
              aria-describedby={`${formId}-status`}
              className={`min-h-[62px] ${commentFieldClass}`}
              defaultValue={comment.reply?.body}
            />
            <Button
              size="sm"
              disabled
              className="h-10! self-end rounded-[12px]! bg-primary! px-6 text-on-primary!"
            >
              ارسال پاسخ
            </Button>
            <p id={`${formId}-status`} className={`text-xs ${commentMutedClass}`}>
              ارسال پاسخ فعلاً در دسترس نیست.
            </p>
          </div>
        </div>
      }
    />
  )
}

function VendorCommentList({ storeId, storeName }: { storeId: string; storeName: string }) {
  const { comments, page, hasMore, loading, failedPage, requestPage } = useStoreComments(storeId)

  return (
    <section aria-labelledby="vendor-comment-list" className="flex flex-col gap-4">
      <h2 id="vendor-comment-list" className="sr-only">
        دیدگاه‌های فروشگاه
      </h2>
      {comments.map((comment) => (
        <VendorReply key={comment.id} storeName={storeName} comment={comment} />
      ))}
      {loading ? (
        <p role="status" className={`text-sm ${commentMutedClass}`}>
          در حال دریافت دیدگاه‌ها…
        </p>
      ) : failedPage !== null ? (
        <InlineAlert tone="error">
          <p>دریافت دیدگاه‌ها ناموفق بود.</p>
          <Button variant="tertiary" size="sm" onClick={() => requestPage(failedPage)}>
            تلاش دوباره
          </Button>
        </InlineAlert>
      ) : hasMore ? (
        <Button variant="secondary" size="sm" onClick={() => requestPage(page + 1)}>
          دیدگاه‌های بیشتر
        </Button>
      ) : comments.length === 0 ? (
        <p className={`text-sm ${commentMutedClass}`}>هنوز دیدگاهی ثبت نشده است.</p>
      ) : null}
    </section>
  )
}

function VendorStoreComments({ storeId }: { storeId: string }) {
  const [storeName, setStoreName] = useState('')
  const [error, setError] = useState('')
  const storePath = `/vendor/stores/${encodeURIComponent(storeId)}`

  useEffect(() => {
    const controller = new AbortController()
    void storeService
      .get(storeId, controller.signal)
      .then(({ store, source }) => {
        if (controller.signal.aborted) return
        if (source === 'store' && store.status === 'approved') {
          setStoreName(store.name)
        } else {
          setError('دیدگاه‌ها برای این فروشگاه در دسترس نیستند.')
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setError('دریافت اطلاعات فروشگاه ناموفق بود.')
      })
    return () => controller.abort()
  }, [storeId])

  return (
    <div dir="rtl" className="min-h-dvh bg-background text-[#1D2722] dark:text-text-primary">
      <header className="border-b border-[#E6E0D5] dark:border-border-default">
        <div className="mx-auto flex min-h-[60px] max-w-[1024px] items-center gap-2 px-4">
          <Link
            to={storePath}
            aria-label="بازگشت به مشخصات فروشگاه"
            className="grid size-10 shrink-0 place-items-center rounded-full border border-[#E6E0D5] bg-white hover:bg-surface-secondary dark:border-border-default dark:bg-surface"
          >
            <ArrowRight className="size-5" strokeWidth={1.75} aria-hidden="true" />
          </Link>
          <div className="min-w-0 flex-1">
            <h1 className="text-lg leading-[26px] font-bold">دیدگاه‌های مشتریان</h1>
            {storeName && (
              <p className={`text-xs leading-[18px] font-medium ${commentMutedClass}`}>
                پنل فروشنده · {storeName}
              </p>
            )}
          </div>
          <span className="shrink-0 rounded-full bg-[#E1E7D8] px-2 py-1 text-xs leading-[18px] font-medium dark:bg-surface-sage">
            فروشنده
          </span>
        </div>
      </header>
      <main className="mx-auto max-w-[1024px] px-4 py-4">
        {error ? (
          <InlineAlert tone="error">{error}</InlineAlert>
        ) : storeName ? (
          <VendorCommentList storeId={storeId} storeName={storeName} />
        ) : (
          <p role="status" className={`text-sm ${commentMutedClass}`}>
            در حال دریافت اطلاعات فروشگاه…
          </p>
        )}
      </main>
    </div>
  )
}

export default function StoreCommentsPage() {
  const { id = '' } = useParams()
  const { pathname, search } = useLocation()
  const auth = getCurrentAuth()
  if (!auth || auth.expired) {
    return (
      <Navigate replace to={`/vendor/login?returnTo=${encodeURIComponent(pathname + search)}`} />
    )
  }
  if (auth.role !== 'vendor') return <Navigate replace to="/" />
  return <VendorStoreComments key={id} storeId={id} />
}
