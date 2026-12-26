import { useCallback, useEffect, useRef, useState } from 'react'
import { storeReviewsService, type StoreReviewPage } from '@/services/storeReviewsService'

type ReviewFeed = {
  storeId: string
  result?: StoreReviewPage
  pending: boolean
  failedPage?: number
}

export function useStoreReviews(storeId: string) {
  const [feed, setFeed] = useState<ReviewFeed>()
  const activeRequest = useRef<AbortController | null>(null)

  const loadPage = useCallback(
    (page: number, signal?: AbortSignal) =>
      storeReviewsService
        .list(storeId, page, signal)
        .then((result) => {
          if (signal?.aborted) return
          setFeed((previous) => {
            const items =
              page > 1 && previous?.storeId === storeId ? previous.result?.items ?? [] : []
            const existingIds = new Set(items.map(({ id }) => id))
            return {
              storeId,
              pending: false,
              result: {
                ...result,
                items: [...items, ...result.items.filter(({ id }) => !existingIds.has(id))],
              },
            }
          })
        })
        .catch(() => {
          if (signal?.aborted) return
          setFeed((previous) => ({
            storeId,
            result: previous?.storeId === storeId ? previous.result : undefined,
            pending: false,
            failedPage: page,
          }))
        }),
    [storeId],
  )

  useEffect(() => {
    if (!storeId) return
    const controller = new AbortController()
    activeRequest.current = controller
    void loadPage(1, controller.signal)
    return () => {
      controller.abort()
      activeRequest.current = null
    }
  }, [storeId, loadPage])

  const current = feed?.storeId === storeId ? feed : undefined

  function requestPage(page: number) {
    const signal = activeRequest.current?.signal
    if (!signal || signal.aborted) return
    setFeed({ storeId, result: current?.result, pending: true })
    void loadPage(page, signal)
  }

  return {
    result: current?.result,
    loading: current?.pending ?? Boolean(storeId),
    failedPage: current?.failedPage,
    requestPage,
  }
}
