import { useCallback, useEffect, useState } from 'react'
import { storeCommentsService, type StoreComment } from '@/services/storeCommentsService'

export function useStoreComments(storeId: string) {
  const [comments, setComments] = useState<StoreComment[]>([])
  const [page, setPage] = useState(1)
  const [hasMore, setHasMore] = useState(false)
  const [totalCount, setTotalCount] = useState<number>()
  const [loading, setLoading] = useState(true)
  const [failedPage, setFailedPage] = useState<number | null>(null)

  const loadPage = useCallback(
    (nextPage: number, signal?: AbortSignal) =>
      storeCommentsService
        .list(storeId, nextPage, signal)
        .then((result) => {
          if (signal?.aborted) return
          setComments((current) => {
            if (nextPage === 1) return result.items
            const ids = new Set(current.map(({ id }) => id))
            return [...current, ...result.items.filter(({ id }) => !ids.has(id))]
          })
          setPage(result.page)
          setHasMore(result.has_more)
          setTotalCount(result.total_count)
          setFailedPage(null)
        })
        .catch(() => {
          if (!signal?.aborted) setFailedPage(nextPage)
        })
        .finally(() => {
          if (!signal?.aborted) setLoading(false)
        }),
    [storeId],
  )

  useEffect(() => {
    const controller = new AbortController()
    void loadPage(1, controller.signal)
    return () => controller.abort()
  }, [loadPage])

  function requestPage(nextPage: number) {
    setLoading(true)
    void loadPage(nextPage)
  }

  function refreshAfterCountChange(delta: number) {
    setTotalCount((count) => (count === undefined ? undefined : count + delta))
    // A mutation shifts the offsets for any pages that haven't been loaded yet.
    if (hasMore || failedPage === 1) requestPage(1)
  }

  function updateComment(id: string, patch: Partial<StoreComment>) {
    setComments((current) =>
      current.map((comment) => (comment.id === id ? { ...comment, ...patch } : comment)),
    )
  }

  return {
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
  }
}
