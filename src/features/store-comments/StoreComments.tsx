import { useId, useState, type FormEvent } from 'react'
import { Pencil, Trash2 } from 'lucide-react'
import { useLocation } from 'react-router-dom'
import { Button, ButtonLink } from '@/components/ui/Button'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { InlineAlert } from '@/components/ui/InlineAlert'
import { getCurrentAuth } from '@/features/auth/session'
import { ApiError } from '@/lib/api/client'
import { storeCommentsService } from '@/services/storeCommentsService'
import { CommentCard } from './CommentCard'
import {
  commentButtonClass,
  commentCardClass,
  commentFieldClass,
  commentIconClass,
  commentMutedClass,
} from './commentStyles'
import { useStoreComments } from './useStoreComments'

const commentLimit = 2000

function mutationError(error: unknown, fallback: string) {
  if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
    return error.message
  }
  return fallback
}

function CommentForm({
  initialBody = '',
  editing = false,
  busy,
  disabled,
  error,
  onSave,
  onCancel,
}: {
  initialBody?: string
  editing?: boolean
  busy: boolean
  disabled: boolean
  error: string
  onSave: (body: string) => Promise<boolean>
  onCancel?: () => void
}) {
  const id = useId()
  const [draft, setDraft] = useState(initialBody)
  const body = draft.trim()
  const invalid = [...body].length > commentLimit || body.includes('\0')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (disabled || busy || !body || invalid) return
    if (await onSave(body)) setDraft('')
  }

  return (
    <form className={`flex flex-col gap-2 ${editing ? '' : commentCardClass}`} onSubmit={submit}>
      <label htmlFor={id} className="text-base leading-6 font-semibold">
        {editing ? 'ویرایش دیدگاه' : 'دیدگاه شما'}
      </label>
      <textarea
        id={id}
        className={`min-h-[84px] ${commentFieldClass}`}
        placeholder="دیدگاه خود را بنویسید…"
        aria-describedby={`${id}-help`}
        aria-invalid={invalid || undefined}
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        readOnly={busy}
        required
      />
      <p
        id={`${id}-help`}
        className={`text-xs leading-[18px] font-medium ${invalid ? 'text-error' : commentMutedClass}`}
      >
        {invalid
          ? 'متن دیدگاه باید بین ۱ تا ۲۰۰۰ نویسهٔ معتبر باشد.'
          : 'دیدگاه محترمانه و مرتبط با تجربهٔ خود بنویسید.'}
      </p>
      {error && <InlineAlert tone="error">{error}</InlineAlert>}
      <div className="flex flex-wrap gap-2">
        <Button
          type="submit"
          size="sm"
          fullWidth={!editing}
          className={commentButtonClass}
          isLoading={busy}
          disabled={disabled || invalid || !body || (editing && body === initialBody)}
        >
          {editing ? 'ذخیره تغییرات' : 'ارسال نظر'}
        </Button>
        {editing && (
          <Button
            size="sm"
            variant="tertiary"
            className={commentButtonClass}
            disabled={busy}
            onClick={onCancel}
          >
            انصراف
          </Button>
        )}
      </div>
    </form>
  )
}

export function StoreComments({ storeId, storeName }: { storeId: string; storeName: string }) {
  const location = useLocation()
  const auth = getCurrentAuth()
  const customerId = auth?.role === 'customer' && !auth.expired ? auth.userId : null
  const canInteract = Boolean(
    auth && !auth.expired && (auth.role === 'customer' || auth.role === 'vendor'),
  )
  const loginPath = `/login?returnTo=${encodeURIComponent(location.pathname + location.search)}`
  const {
    comments,
    setComments,
    updateComment,
    page,
    hasMore,
    totalCount,
    loading,
    failedPage,
    requestPage,
    refreshAfterCountChange,
  } = useStoreComments(storeId)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [pending, setPending] = useState<'create' | 'update' | 'delete' | null>(null)
  const [createError, setCreateError] = useState('')
  const [editError, setEditError] = useState('')
  const [deleteError, setDeleteError] = useState('')

  async function createComment(body: string) {
    setPending('create')
    setCreateError('')
    try {
      const comment = await storeCommentsService.create(storeId, body)
      setComments((current) => [comment, ...current])
      refreshAfterCountChange(1)
      return true
    } catch (error) {
      setCreateError(mutationError(error, 'ارسال دیدگاه ناموفق بود. دوباره تلاش کنید.'))
      return false
    } finally {
      setPending(null)
    }
  }

  async function editComment(id: string, body: string) {
    setPending('update')
    setEditError('')
    try {
      const comment = await storeCommentsService.update(storeId, id, body)
      updateComment(id, { body: comment.body, updated_at: comment.updated_at })
      setEditingId(null)
      return true
    } catch (error) {
      setEditError(mutationError(error, 'ذخیرهٔ دیدگاه ناموفق بود. دوباره تلاش کنید.'))
      return false
    } finally {
      setPending(null)
    }
  }

  async function deleteComment(id: string) {
    setPending('delete')
    setDeleteError('')
    try {
      await storeCommentsService.remove(storeId, id)
      setComments((current) => current.filter((comment) => comment.id !== id))
      setDeletingId(null)
      refreshAfterCountChange(-1)
    } catch (error) {
      setDeleteError(mutationError(error, 'حذف دیدگاه ناموفق بود. دوباره تلاش کنید.'))
    } finally {
      setPending(null)
    }
  }

  const busy = loading || pending !== null

  return (
    <section
      aria-labelledby="store-comments-title"
      className="flex w-full min-w-0 flex-col gap-4 text-[#1D2722] lg:max-w-[358px] dark:text-text-primary"
    >
      <header className="flex items-center justify-between gap-2">
        <h2 id="store-comments-title" className="text-lg leading-[26px] font-bold">
          دیدگاه‌های مشتریان
        </h2>
        {failedPage === null && !loading && (
          <span className={`text-xs leading-[18px] font-medium ${commentMutedClass}`}>
            <bdi>
              {(totalCount ?? comments.length).toLocaleString('fa-IR')}
              {totalCount === undefined && hasMore && '+'}
            </bdi>{' '}
            دیدگاه
          </span>
        )}
      </header>

      {comments.map((comment) => {
        const owned = customerId === comment.author_id
        const editing = owned && editingId === comment.id
        return (
          <CommentCard
            key={comment.id}
            comment={comment}
            storeId={storeId}
            storeName={storeName}
            owned={owned}
            canInteract={canInteract}
            busy={busy}
            onLikeChange={(result) => updateComment(comment.id, result)}
            onReported={() => updateComment(comment.id, { reported_by_viewer: true })}
            beforeReport={
              owned &&
              !editing && (
                <button
                  type="button"
                  className={commentIconClass}
                  aria-label="ویرایش دیدگاه"
                  title="ویرایش دیدگاه"
                  disabled={busy}
                  onClick={() => {
                    setEditError('')
                    setEditingId(comment.id)
                  }}
                >
                  <Pencil className="size-[18px]" aria-hidden="true" />
                </button>
              )
            }
            afterReport={
              owned &&
              !editing && (
                <button
                  type="button"
                  className={commentIconClass}
                  aria-label="حذف دیدگاه"
                  title="حذف دیدگاه"
                  disabled={busy}
                  onClick={() => {
                    setDeleteError('')
                    setDeletingId(comment.id)
                  }}
                >
                  <Trash2 className="size-[18px]" aria-hidden="true" />
                </button>
              )
            }
            bodyEditor={
              editing ? (
                <CommentForm
                  editing
                  initialBody={comment.body}
                  busy={pending === 'update'}
                  disabled={busy && pending !== 'update'}
                  error={editError}
                  onSave={(body) => editComment(comment.id, body)}
                  onCancel={() => setEditingId(null)}
                />
              ) : null
            }
          />
        )
      })}

      {loading ? (
        <p role="status" className={`text-sm ${commentMutedClass}`}>
          در حال دریافت دیدگاه‌ها…
        </p>
      ) : failedPage !== null ? (
        <InlineAlert tone="error">
          <p>دریافت دیدگاه‌ها ناموفق بود.</p>
          <Button
            size="sm"
            variant="tertiary"
            disabled={busy}
            onClick={() => requestPage(failedPage)}
          >
            تلاش دوباره
          </Button>
        </InlineAlert>
      ) : hasMore ? (
        <Button size="sm" variant="secondary" disabled={busy} onClick={() => requestPage(page + 1)}>
          دیدگاه‌های بیشتر
        </Button>
      ) : comments.length === 0 ? (
        <p className={`${commentCardClass} text-sm leading-[22px] ${commentMutedClass}`}>
          هنوز دیدگاهی ثبت نشده است.
        </p>
      ) : null}

      {customerId ? (
        <CommentForm
          busy={pending === 'create'}
          disabled={busy && pending !== 'create'}
          error={createError}
          onSave={createComment}
        />
      ) : (
        <div className={`${commentCardClass} flex flex-col gap-2`}>
          <h3 className="text-base leading-6 font-semibold">دیدگاه شما</h3>
          <ButtonLink to={loginPath} size="sm" fullWidth className={commentButtonClass}>
            ورود برای ارسال دیدگاه
          </ButtonLink>
        </div>
      )}

      <ConfirmDialog
        open={deletingId !== null && customerId !== null}
        onClose={() => setDeletingId(null)}
        onConfirm={() => {
          if (deletingId) void deleteComment(deletingId)
        }}
        title="حذف دیدگاه"
        description="آیا می‌خواهید این دیدگاه را حذف کنید؟"
        confirmLabel="حذف دیدگاه"
        tone="destructive"
        isLoading={pending === 'delete'}
        error={deleteError}
      />
    </section>
  )
}
