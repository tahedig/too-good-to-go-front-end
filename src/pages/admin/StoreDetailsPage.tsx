import { useCallback, useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { ImageIcon, X } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { adminStoreApi } from '@/features/admin-stores/api'
import type {
  AdminStore,
  AdminStoreOffer,
  AdminStoreOrder,
  AdminStoreSubscription,
  AdminStoreWorkingHour,
} from '@/features/admin-stores/api'
import { StateCard } from '@/features/vendor-approval/components/VendorUi'
import { linkButtonClass } from '@/features/vendor-approval/components/linkButtonClass'
import { formatPhone, formatVendorDate } from '@/features/vendor-approval/constants'
import { describeError } from '@/features/vendor-approval/errors'
import { toPersianDigits } from '@/lib/digits'
import { formatPrice } from '@/lib/format'

const weekdays = ['شنبه', 'یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنج‌شنبه', 'جمعه']
const numberFormat = new Intl.NumberFormat('fa-IR')
const pickupFormat = new Intl.DateTimeFormat('fa-IR', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Asia/Tehran',
})
const periodFormat = new Intl.DateTimeFormat('fa-IR', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'Asia/Tehran',
})
const subscriptionStatuses = {
  active: { label: 'فعال', tone: 'bg-success-subtle text-success' },
  pending_review: { label: 'در انتظار بررسی', tone: 'bg-warning-subtle text-warning' },
  expired: { label: 'منقضی‌شده', tone: 'bg-error-subtle text-error' },
  rejected: { label: 'ردشده', tone: 'bg-error-subtle text-error' },
  cancelled: { label: 'لغوشده', tone: 'bg-error-subtle text-error' },
}
const orderStatuses: Record<string, string> = {
  pending_payment: 'در انتظار پرداخت',
  paid: 'پرداخت‌شده',
  ready: 'آمادهٔ تحویل',
  completed: 'تکمیل‌شده',
  cancelled: 'لغوشده',
  expired: 'منقضی‌شده',
  no_show: 'مراجعه‌نشده',
}

type QueryResult<T> =
  | { version: number; status: 'ready'; data: T }
  | { version: number; status: 'error'; error: ReturnType<typeof describeError> }

function useAdminQuery<T>(load: (signal: AbortSignal) => Promise<T>) {
  const [version, setVersion] = useState(0)
  const [result, setResult] = useState<(QueryResult<T> & { load: typeof load }) | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    load(controller.signal).then(
      (data) => {
        if (!controller.signal.aborted) setResult({ load, version, status: 'ready', data })
      },
      (error: unknown) => {
        if (!controller.signal.aborted) {
          setResult({
            load,
            version,
            status: 'error',
            error: describeError(error, 'دوباره تلاش کنید.'),
          })
        }
      },
    )
    return () => controller.abort()
  }, [load, version])

  const current = result?.load === load && result.version === version ? result : null
  return {
    data: current?.status === 'ready' ? current.data : undefined,
    error: current?.status === 'error' ? current.error : undefined,
    retry: () => setVersion((value) => value + 1),
    update: (update: (data: T) => T) =>
      setResult((previous) =>
        previous?.status === 'ready' && previous.load === load && previous.version === version
          ? { ...previous, data: update(previous.data) }
          : previous,
      ),
  }
}

function Panel({
  title,
  children,
  sage = false,
  badge,
}: {
  title: string
  children: ReactNode
  sage?: boolean
  badge?: ReactNode
}) {
  return (
    <section
      className={`space-y-4 rounded-lg border p-5 ${sage ? 'border-transparent bg-surface-sage' : 'border-border-default bg-surface'}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg leading-7 font-semibold">{title}</h2>
        {badge}
      </div>
      {children}
    </section>
  )
}

function DetailRow({ label, children }: { label: string; children?: ReactNode }) {
  return (
    <div className="grid grid-cols-2 items-baseline gap-3">
      <dt className="text-caption font-normal text-text-secondary">{label}</dt>
      <dd className="min-w-0 text-label-md wrap-break-word">{children ?? '—'}</dd>
    </div>
  )
}

function ListingImage({ src, alt, className }: { src?: string; alt: string; className: string }) {
  const [unavailableSrc, setUnavailableSrc] = useState<string>()
  return src && src !== unavailableSrc ? (
    <img
      src={src}
      alt={alt}
      className={`w-full rounded-md object-cover ${className}`}
      onError={() => setUnavailableSrc(src)}
    />
  ) : (
    <div
      aria-hidden="true"
      className={`grid place-items-center rounded-md bg-surface-secondary text-text-secondary ${className}`}
    >
      <ImageIcon className="size-8" strokeWidth={1.5} />
    </div>
  )
}

function ActiveBadge({ active }: { active: boolean }) {
  return (
    <p
      className={`rounded-sm px-2 py-2 text-caption font-semibold ${active ? 'bg-success-subtle text-success' : 'bg-error-subtle text-error'}`}
    >
      {active ? 'فعال' : 'غیرفعال'}
    </p>
  )
}

function QueryFeedback({
  error,
  retry,
}: {
  error?: ReturnType<typeof describeError>
  retry: () => void
}) {
  if (!error)
    return (
      <p role="status" className="text-body-md text-text-secondary">
        در حال بارگذاری…
      </p>
    )
  return (
    <div role="alert" className="space-y-3">
      <p className="text-body-md text-error">{error.message}</p>
      <Button variant="secondary" size="sm" onClick={retry}>
        تلاش دوباره
      </Button>
    </div>
  )
}

function WorkingHours({ hours }: { hours: AdminStoreWorkingHour[] }) {
  const groups: Array<{ firstDay: number; lastDay: number; schedule: string }> = []
  for (const hour of [...hours].sort((first, second) => first.day_of_week - second.day_of_week)) {
    if (!weekdays[hour.day_of_week]) continue
    const schedule = hour.is_closed
      ? 'تعطیل'
      : hour.open_time && hour.close_time
        ? toPersianDigits(`${hour.open_time}–${hour.close_time}`)
        : 'ساعت ثبت نشده'
    const previous = groups.at(-1)
    if (previous && previous.lastDay + 1 === hour.day_of_week && previous.schedule === schedule) {
      previous.lastDay = hour.day_of_week
    } else {
      groups.push({ firstDay: hour.day_of_week, lastDay: hour.day_of_week, schedule })
    }
  }

  return (
    <Panel title="ساعت کاری">
      {groups.length ? (
        <dl className="space-y-4">
          {groups.map(({ firstDay, lastDay, schedule }) => (
            <DetailRow
              key={firstDay}
              label={
                firstDay === lastDay
                  ? weekdays[firstDay]
                  : `${weekdays[firstDay]} ${lastDay === firstDay + 1 ? 'و' : 'تا'} ${weekdays[lastDay]}`
              }
            >
              <bdi>{schedule}</bdi>
            </DetailRow>
          ))}
        </dl>
      ) : (
        <p className="text-body-md text-text-secondary">ساعت کاری ثبت نشده است.</p>
      )}
    </Panel>
  )
}

function StoreLocation({ location }: { location: AdminStore['location'] }) {
  const { city, district, address_line: street, latitude, longitude } = location
  const districtLabel = district && !street.includes(district) ? district : undefined
  const address = [city, districtLabel, street].filter(Boolean).join(' · ')
  const hasCoordinates =
    Number.isFinite(latitude) &&
    Math.abs(latitude) <= 90 &&
    Number.isFinite(longitude) &&
    Math.abs(longitude) <= 180
  const mapUrl = `https://www.openstreetmap.org/?mlat=${latitude}&mlon=${longitude}#map=17/${latitude}/${longitude}`
  const preview = (
    <>
      <div
        aria-hidden="true"
        className="flex justify-between gap-2 text-caption text-text-secondary"
      >
        <span>{district}</span>
        <span>{city}</span>
      </div>
      <div aria-hidden="true" className="relative ms-0 me-auto h-12 w-3/5">
        <div className="absolute start-6 end-0 top-2.5 h-px bg-primary/70" />
        <div className="absolute start-0 end-5 bottom-3 h-px bg-primary/70" />
        <div className="absolute start-0 top-1 size-3.5 rounded-full border-2 border-background bg-primary" />
      </div>
      <p className="text-label-md">{address || 'نشانی ثبت نشده است.'}</p>
    </>
  )
  const classes = 'block space-y-4 rounded-md bg-background p-4 sm:p-5'

  return (
    <Panel title="موقعیت فروشگاه" sage>
      {hasCoordinates ? (
        <a
          href={mapUrl}
          target="_blank"
          rel="noreferrer"
          className={`${classes} hover:bg-surface-secondary`}
          aria-label={`مشاهدهٔ موقعیت روی نقشه، ${address}`}
        >
          {preview}
        </a>
      ) : (
        <div className={classes}>{preview}</div>
      )}
    </Panel>
  )
}

function Subscription({ subscription }: { subscription: AdminStoreSubscription }) {
  const { label, tone } = subscriptionStatuses[subscription.status]
  const periodStart = subscription.period_start ? new Date(subscription.period_start) : null
  const periodEnd = subscription.period_end ? new Date(subscription.period_end) : null
  const period =
    periodStart && periodEnd && periodStart <= periodEnd
      ? periodFormat.formatRange(periodStart, periodEnd)
      : '—'
  return (
    <Panel
      title="اشتراک فروشنده"
      sage
      badge={<span className={`rounded-sm px-2 py-2 text-caption ${tone}`}>{label}</span>}
    >
      <dl className="space-y-4">
        <DetailRow label="پلن فعلی">{subscription.current_plan}</DetailRow>
        <DetailRow label="کمیسیون">{numberFormat.format(subscription.commission_rate)}٪</DetailRow>
        <DetailRow label="دوره">{period}</DetailRow>
        <DetailRow label="باقی‌مانده">
          {periodEnd ? `${numberFormat.format(subscription.remaining_days)} روز` : '—'}
        </DetailRow>
        {subscription.upgrade_request && (
          <DetailRow label="درخواست ارتقا">{subscription.upgrade_request}</DetailRow>
        )}
      </dl>
    </Panel>
  )
}

function OfferCard({
  offer,
  onDetails,
  onStatus,
}: {
  offer: AdminStoreOffer
  onDetails: () => void
  onStatus: () => void
}) {
  return (
    <Panel title={offer.title}>
      <ListingImage src={offer.image_url} alt={offer.title} className="h-35 sm:h-52" />
      <ActiveBadge active={offer.is_active} />
      <dl className="space-y-4">
        <DetailRow label="فروشگاه">{offer.store_name}</DetailRow>
        <DetailRow label="فروشنده">{offer.owner_name}</DetailRow>
        <DetailRow label="دسته‌بندی">{offer.category}</DetailRow>
        <div className="grid grid-cols-2 items-baseline gap-3">
          <dt className="sr-only">قیمت</dt>
          <dd className="contents">
            <del className="text-caption text-text-secondary">
              {formatPrice(offer.original_price)}
            </del>
            <span className="text-title-md font-bold">{formatPrice(offer.discount_price)}</span>
          </dd>
        </div>
        <DetailRow label="موجودی">{numberFormat.format(offer.quantity_available)} بسته</DetailRow>
      </dl>
      <div className="grid grid-cols-2 gap-2.5">
        <Button
          variant={offer.is_active ? 'destructive' : 'primary'}
          size="md"
          className="px-2!"
          onClick={onStatus}
        >
          {offer.is_active ? 'غیرفعال‌سازی محصول' : 'فعال‌سازی محصول'}
        </Button>
        <Button
          variant="secondary"
          size="md"
          className="border-border-default!"
          onClick={onDetails}
        >
          جزئیات
        </Button>
      </div>
    </Panel>
  )
}

function OrderRow({ order, showStatus = false }: { order: AdminStoreOrder; showStatus?: boolean }) {
  return (
    <DetailRow label={order.customer_name}>
      {numberFormat.format(order.quantity)} بسته · {formatPrice(order.total_amount)}
      {showStatus && orderStatuses[order.status] && (
        <span className="mt-1 block text-caption text-text-secondary">
          {orderStatuses[order.status]}
        </span>
      )}
    </DetailRow>
  )
}

function OfferDetails({ id, onClose }: { id: string; onClose: () => void }) {
  const load = useCallback((signal: AbortSignal) => adminStoreApi.getOffer(id, signal), [id])
  const { data: offer, error, retry } = useAdminQuery(load)

  return (
    <Modal open onClose={onClose} title={offer?.title ?? 'جزئیات محصول'}>
      {offer ? (
        <>
          <ListingImage src={offer.image_url} alt={offer.title} className="h-35" />
          <ActiveBadge active={offer.is_active} />
          {offer.description && <p>{offer.description}</p>}
          <dl className="space-y-4">
            <DetailRow label="موجودی">
              {numberFormat.format(offer.quantity_available)} از{' '}
              {numberFormat.format(offer.quantity_total)} بسته
            </DetailRow>
            <DetailRow label="قیمت">{formatPrice(offer.discount_price)}</DetailRow>
            <DetailRow label="شروع تحویل">
              {pickupFormat.format(new Date(offer.pickup_start))}
            </DetailRow>
            <DetailRow label="پایان تحویل">
              {pickupFormat.format(new Date(offer.pickup_end))}
            </DetailRow>
          </dl>
        </>
      ) : (
        <QueryFeedback error={error} retry={retry} />
      )}
    </Modal>
  )
}

const orderPageSize = 20

function StoreOrders({ id, onClose }: { id: string; onClose: () => void }) {
  const [page, setPage] = useState(1)
  const load = useCallback(
    (signal: AbortSignal) => adminStoreApi.getOrders(id, { page, pageSize: orderPageSize }, signal),
    [id, page],
  )
  const { data, error, retry } = useAdminQuery(load)
  const totalPages = Math.max(1, Math.ceil((data?.total ?? 0) / orderPageSize))

  return (
    <Modal
      open
      onClose={onClose}
      title="سفارشات فروشگاه"
      footer={
        (page > 1 || totalPages > 1) && (
          <div className="flex items-center justify-between gap-2">
            <Button
              size="sm"
              variant="secondary"
              disabled={page <= 1}
              onClick={() => setPage((value) => value - 1)}
            >
              قبلی
            </Button>
            <span className="text-caption">صفحهٔ {numberFormat.format(page)}</span>
            <Button
              size="sm"
              variant="secondary"
              disabled={!data || page >= totalPages}
              onClick={() => setPage((value) => value + 1)}
            >
              بعدی
            </Button>
          </div>
        )
      }
    >
      {data ? (
        data.items.length ? (
          <dl className="divide-y divide-border-default [&>div]:py-3">
            {data.items.map((order) => (
              <OrderRow key={order.id} order={order} showStatus />
            ))}
          </dl>
        ) : (
          <p className="text-body-md text-text-secondary">سفارشی ثبت نشده است.</p>
        )
      ) : (
        <QueryFeedback error={error} retry={retry} />
      )}
    </Modal>
  )
}

type StatusAction =
  { subject: 'store'; active: boolean } | { subject: 'offer'; active: boolean; id: string }

type Notice = { message: string; error?: boolean }

function StatusNotice({ notice, onClose }: { notice: Notice; onClose: () => void }) {
  return (
    <div
      className={`fixed inset-x-4 bottom-6 z-40 mx-auto flex max-w-160 items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-on-primary ${notice.error ? 'bg-error' : 'bg-primary'}`}
    >
      <p role={notice.error ? 'alert' : 'status'} className="px-1 text-body-md">
        {notice.message}
      </p>
      <button
        type="button"
        className="grid size-11 shrink-0 place-items-center rounded-md border border-border-default bg-surface text-primary"
        onClick={onClose}
        aria-label="بستن اعلان"
      >
        <X size={20} strokeWidth={1.75} />
      </button>
    </div>
  )
}

function StoreDetails({
  store,
  onStoreChange,
}: {
  store: AdminStore
  onStoreChange: (store: AdminStore) => void
}) {
  const { id } = store
  const loadSubscription = useCallback(
    (signal: AbortSignal) => adminStoreApi.getSubscription(id, signal),
    [id],
  )
  const loadOffers = useCallback((signal: AbortSignal) => adminStoreApi.getOffers(id, signal), [id])
  const loadOrders = useCallback(
    (signal: AbortSignal) =>
      adminStoreApi.getOrders(id, { page: 1, pageSize: 2, activeOnly: true }, signal),
    [id],
  )
  const subscription = useAdminQuery(loadSubscription)
  const offers = useAdminQuery(loadOffers)
  const orders = useAdminQuery(loadOrders)

  const [action, setAction] = useState<StatusAction>()
  const [submitting, setSubmitting] = useState(false)
  const [notice, setNotice] = useState<Notice>()
  const [selectedOfferId, setSelectedOfferId] = useState<string>()
  const [showOrders, setShowOrders] = useState(false)
  const address = store.location.address_line
  const subject = action?.subject === 'offer' ? 'محصول' : 'فروشگاه'
  const actionLabel = action?.active ? 'فعال‌سازی' : 'غیرفعال‌سازی'

  async function changeStatus() {
    if (!action || submitting) return
    setNotice(undefined)
    setSubmitting(true)
    try {
      if (action.subject === 'store') {
        const updated = await adminStoreApi.updateStoreStatus(id, action.active)
        onStoreChange(updated)
        setNotice({ message: updated.is_active ? 'فروشگاه فعال شد' : 'فروشگاه غیرفعال شد' })
      } else {
        const updated = await adminStoreApi.updateOfferStatus(action.id, action.active)
        offers.update((items) => items.map((item) => (item.id === updated.id ? updated : item)))
        setNotice({ message: updated.is_active ? 'محصول فعال شد' : 'محصول غیرفعال شد' })
      }
    } catch {
      setNotice({ message: `تغییر وضعیت ${subject} انجام نشد. دوباره تلاش کنید.`, error: true })
    } finally {
      setSubmitting(false)
      setAction(undefined)
    }
  }

  return (
    <div className="mx-auto max-w-160 space-y-4">
      <div className="space-y-2.5">
        <Button
          fullWidth
          size="md"
          className="h-11! font-normal!"
          variant={store.is_active ? 'destructive' : 'primary'}
          onClick={() => setAction({ subject: 'store', active: !store.is_active })}
        >
          {store.is_active ? 'غیرفعال‌سازی فروشگاه' : 'فعال‌سازی فروشگاه'}
        </Button>
        <Panel title={store.name}>
          <ListingImage
            src={store.image_url}
            alt={`نمای فروشگاه ${store.name}`}
            className="h-50 sm:h-64"
          />
          <ActiveBadge active={store.is_active} />
          <dl className="space-y-4">
            <DetailRow label="مالک">{store.owner_name || undefined}</DetailRow>
            <DetailRow label="دسته‌بندی">{store.category || undefined}</DetailRow>
            <DetailRow label="نشانی">{address || undefined}</DetailRow>
            <DetailRow label="تماس">
              {store.phone && (
                <a className="hover:underline" href={`tel:${store.phone}`}>
                  <bdi>{toPersianDigits(formatPhone(store.phone).replaceAll(' ', ''))}</bdi>
                </a>
              )}
            </DetailRow>
            <DetailRow label="ثبت فروشگاه">{formatVendorDate(store.created_at)}</DetailRow>
          </dl>
        </Panel>
      </div>

      <WorkingHours hours={store.working_hours} />
      <StoreLocation location={store.location} />

      {subscription.data ? (
        <Subscription subscription={subscription.data} />
      ) : (
        <Panel title="اشتراک فروشنده" sage>
          {subscription.data === null ? (
            <p className="text-body-md text-text-secondary">
              اشتراکی برای این فروشگاه ثبت نشده است.
            </p>
          ) : (
            <QueryFeedback error={subscription.error} retry={subscription.retry} />
          )}
        </Panel>
      )}

      {offers.data?.length ? (
        offers.data.map((offer) => (
          <OfferCard
            key={offer.id}
            offer={offer}
            onDetails={() => setSelectedOfferId(offer.id)}
            onStatus={() => setAction({ subject: 'offer', id: offer.id, active: !offer.is_active })}
          />
        ))
      ) : (
        <Panel title="محصولات">
          {offers.data ? (
            <p className="text-body-md text-text-secondary">
              محصولی برای این فروشگاه ثبت نشده است.
            </p>
          ) : (
            <QueryFeedback error={offers.error} retry={offers.retry} />
          )}
        </Panel>
      )}

      <Panel title="سفارشات فعال">
        {orders.data ? (
          <>
            {orders.data.items.length > 0 ? (
              <dl className="space-y-4">
                {orders.data.items.map((order) => (
                  <OrderRow key={order.id} order={order} />
                ))}
                <DetailRow
                  label={
                    orders.data.total > orders.data.items.length
                      ? 'ارزش سفارش‌های نمایش‌داده‌شده'
                      : 'ارزش رزروها'
                  }
                >
                  {formatPrice(
                    orders.data.items.reduce((total, order) => total + order.total_amount, 0),
                  )}
                </DetailRow>
              </dl>
            ) : (
              <p className="text-body-md text-text-secondary">سفارش فعالی وجود ندارد.</p>
            )}
            <Button
              variant="secondary"
              size="md"
              fullWidth
              className="border-border-default!"
              onClick={() => setShowOrders(true)}
            >
              سفارشات
            </Button>
          </>
        ) : (
          <QueryFeedback error={orders.error} retry={orders.retry} />
        )}
      </Panel>

      <Modal
        open={Boolean(action)}
        onClose={() => setAction(undefined)}
        title={`${actionLabel} ${subject}؟`}
        description={
          action?.active
            ? 'پس از تأیید، رزروهای جدید فعال می‌شوند.'
            : `پس از تأیید، رزرو جدید برای این ${subject} متوقف می‌شود.`
        }
        preventClose={submitting}
        hideCloseButton
        className="mt-[min(180px,22dvh)]! rounded-lg! border-2! border-border-default shadow-none! backdrop:bg-primary/25! backdrop:backdrop-blur-none! sm:mt-auto! [&>div]:gap-4 [&>div]:p-5 [&_h2]:text-lg! [&_h2]:leading-7! [&_p]:text-sm! [&_p]:leading-5!"
        footer={
          <div className="grid grid-cols-2 gap-4">
            <Button
              size="md"
              isLoading={submitting}
              variant={action?.active ? 'primary' : 'destructive'}
              onClick={changeStatus}
            >
              {actionLabel}
            </Button>
            <Button
              size="md"
              variant="secondary"
              className="border-border-default!"
              disabled={submitting}
              onClick={() => setAction(undefined)}
            >
              لغو
            </Button>
          </div>
        }
      />
      {selectedOfferId && (
        <OfferDetails id={selectedOfferId} onClose={() => setSelectedOfferId(undefined)} />
      )}
      {showOrders && <StoreOrders id={id} onClose={() => setShowOrders(false)} />}
      {notice && <StatusNotice notice={notice} onClose={() => setNotice(undefined)} />}
    </div>
  )
}

function StoreDetailsRoute({ id }: { id: string }) {
  const load = useCallback((signal: AbortSignal) => adminStoreApi.getStore(id, signal), [id])
  const { data, error, retry, update } = useAdminQuery(load)

  if (data) return <StoreDetails store={data} onStoreChange={(updated) => update(() => updated)} />

  return (
    <div className="mx-auto max-w-160">
      {error ? (
        <StateCard
          tone="error"
          title={error.notFound ? 'فروشگاه پیدا نشد' : 'جزئیات فروشگاه بارگذاری نشد'}
          action={
            error.unauthorized ? (
              <Link
                to={`/login?returnTo=${encodeURIComponent(`/admin/stores/${encodeURIComponent(id)}`)}`}
                className={linkButtonClass('primary', 'w-full')}
              >
                ورود دوباره
              </Link>
            ) : error.notFound ? (
              <Link to="/admin/stores" className={linkButtonClass('secondary', 'w-full')}>
                بازگشت به فروشگاه‌ها
              </Link>
            ) : (
              <Button size="md" fullWidth onClick={retry}>
                تلاش دوباره
              </Button>
            )
          }
        >
          {error.message}
        </StateCard>
      ) : (
        <div role="status" aria-label="در حال بارگذاری مشخصات فروشگاه" className="space-y-4">
          <div className="h-11 animate-pulse rounded-md bg-surface-secondary motion-reduce:animate-none" />
          <div className="h-96 animate-pulse rounded-lg bg-surface-secondary motion-reduce:animate-none" />
        </div>
      )}
    </div>
  )
}

export default function StoreDetailsPage() {
  const { vendorId: storeId = '' } = useParams()
  return <StoreDetailsRoute key={storeId} id={storeId} />
}
