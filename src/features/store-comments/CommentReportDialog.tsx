import { useId, useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/Button'
import { InlineAlert } from '@/components/ui/InlineAlert'
import { Modal } from '@/components/ui/Modal'
import { ApiError } from '@/lib/api/client'
import { storeCommentsService } from '@/services/storeCommentsService'
import { commentButtonClass, commentFieldClass } from './commentStyles'

export function CommentReportDialog({
  storeId,
  commentId,
  onClose,
  onReported,
}: {
  storeId: string
  commentId: string
  onClose: () => void
  onReported: (message: string) => void
}) {
  const id = useId()
  const [draft, setDraft] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const reason = draft.trim()
  const invalid = [...reason].length > 500 || reason.includes('\0')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!reason || invalid || saving) return
    setSaving(true)
    setError('')
    try {
      await storeCommentsService.report(storeId, commentId, reason)
      onReported('گزارش شما ثبت شد.')
    } catch (failure) {
      if (failure instanceof ApiError && failure.status === 409) {
        onReported('این دیدگاه را قبلاً گزارش کرده‌اید.')
        return
      }
      setError(
        failure instanceof ApiError && (failure.status === 401 || failure.status === 403)
          ? failure.message
          : 'ارسال گزارش ناموفق بود. دوباره تلاش کنید.',
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal open onClose={onClose} preventClose={saving} title="گزارش دیدگاه">
      <form className="flex flex-col gap-3" onSubmit={submit}>
        <label htmlFor={id} className="text-sm font-semibold">
          دلیل گزارش
        </label>
        <textarea
          id={id}
          className={`min-h-[84px] ${commentFieldClass}`}
          placeholder="دلیل گزارش را بنویسید…"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          readOnly={saving}
          required
          aria-describedby={`${id}-help`}
          aria-invalid={invalid || undefined}
        />
        <p id={`${id}-help`} className={`text-xs ${invalid ? 'text-error' : 'text-text-secondary'}`}>
          {invalid ? 'دلیل گزارش باید حداکثر ۵۰۰ نویسهٔ معتبر داشته باشد.' : 'حداکثر ۵۰۰ نویسه'}
        </p>
        {error && <InlineAlert tone="error">{error}</InlineAlert>}
        <Button
          type="submit"
          size="sm"
          fullWidth
          className={commentButtonClass}
          disabled={!reason || invalid}
          isLoading={saving}
        >
          ارسال گزارش
        </Button>
      </form>
    </Modal>
  )
}
