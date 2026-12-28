import { useId, useState, type FormEvent } from 'react'
import { Reply } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { InlineAlert } from '@/components/ui/InlineAlert'
import { ApiError } from '@/lib/api/client'
import { storeCommentsService, type StoreComment } from '@/services/storeCommentsService'
import { CommentCard } from './CommentCard'
import { commentFieldClass, commentMutedClass } from './commentStyles'

export function VendorReply({
  storeId,
  storeName,
  comment,
  loading,
  onChange,
  embedded = false,
}: {
  storeId: string
  storeName: string
  comment: StoreComment
  loading: boolean
  onChange: (patch: Partial<StoreComment>) => void
  embedded?: boolean
}) {
  const formId = useId()
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const body = draft.trim()
  const invalid = [...body].length > 2000 || body.includes('\0')
  const unchanged = body === comment.reply?.body
  const replyLabel = comment.reply ? 'ویرایش پاسخ فروشگاه' : 'پاسخ به دیدگاه'

  function toggleEditor() {
    if (!open) {
      setDraft(comment.reply?.body ?? '')
      setError('')
    }
    setOpen(!open)
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (loading || saving || !body || invalid || unchanged) return
    setSaving(true)
    setError('')
    try {
      onChange({ reply: await storeCommentsService.reply(storeId, comment.id, body) })
      setOpen(false)
    } catch (failure) {
      if (failure instanceof ApiError && failure.status === 403) {
        setError('فقط فروشندهٔ مالک فروشگاه می‌تواند پاسخ را ثبت کند.')
      } else {
        setError(
          failure instanceof ApiError && failure.status === 401
            ? failure.message
            : 'ذخیرهٔ پاسخ ناموفق بود. دوباره تلاش کنید.',
        )
      }
    } finally {
      setSaving(false)
    }
  }

  return (
    <CommentCard
      comment={comment}
      embedded={embedded}
      storeId={storeId}
      storeName={storeName}
      canInteract
      busy={loading || saving}
      onLikeChange={onChange}
      onReported={() => onChange({ reported_by_viewer: true })}
      replyButton={
        <button
          type="button"
          aria-label={replyLabel}
          title={replyLabel}
          aria-controls={formId}
          aria-expanded={open}
          className={`grid size-9 place-items-center rounded-full text-[#263D32] hover:bg-surface-secondary focus-visible:outline-2 focus-visible:outline-focus dark:text-text-primary ${embedded ? '' : 'border border-[#E6E0D5] dark:border-border-default'}`}
          disabled={loading || saving}
          onClick={toggleEditor}
        >
          <Reply className="size-[18px]" strokeWidth={1.75} aria-hidden="true" />
        </button>
      }
      replyEditor={
        <div id={formId} hidden={!open}>
          <form
            className="flex flex-col gap-2 border-t border-[#E6E0D5] pt-2 dark:border-border-default"
            onSubmit={submit}
          >
            <label
              htmlFor={`${formId}-body`}
              className={`text-xs leading-[18px] font-medium ${commentMutedClass}`}
            >
              پاسخ فروشگاه
            </label>
            <textarea
              id={`${formId}-body`}
              placeholder="پاسخ خود را بنویسید…"
              aria-describedby={invalid ? `${formId}-error` : undefined}
              aria-invalid={invalid || undefined}
              className={`min-h-[62px] ${commentFieldClass}`}
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              readOnly={saving}
              required
            />
            {invalid && (
              <p id={`${formId}-error`} className="text-xs text-error">
                متن پاسخ باید حداکثر ۲۰۰۰ نویسهٔ معتبر داشته باشد.
              </p>
            )}
            {error && <InlineAlert tone="error">{error}</InlineAlert>}
            <Button
              type="submit"
              size="sm"
              disabled={loading || !body || invalid || unchanged}
              isLoading={saving}
              className="h-10! self-end rounded-[12px]! px-6"
            >
              {comment.reply ? 'ذخیرهٔ پاسخ' : 'ارسال پاسخ'}
            </Button>
          </form>
        </div>
      }
    />
  )
}
