import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { MapPin, Store } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { sanitizeImageUrl, sanitizeTelHref } from '@/lib/sanitize'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { InlineAlert } from '@/components/ui/InlineAlert'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { TextArea } from '@/components/ui/TextArea'
import {
  adminManagedStoresApi,
  type AdminManagedStore,
  type AdminStoreOfferItem,
  type AdminStoreOrderItem,
  type AdminStoreSubscription,
} from '@/features/admin/api/adminManagedStoresApi'
import { formatPhone, formatVendorDate } from '@/features/vendor-approval/constants'
import { describeError, type DescribedError } from '@/features/vendor-approval/errors'
import { BackToListLink, StateCard } from '@/features/vendor-approval/components/VendorUi'
import { linkButtonClass } from '@/features/vendor-approval/components/linkButtonClass'
import { toPersianDigits } from '@/lib/digits'
import { formatNumber } from '@/lib/format'
import { VendorStoreFeedback } from '@/features/store-comments/VendorStoreFeedback'

function DetailRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="shrink-0 text-caption text-text-secondary">{label}</dt>
      <dd className="text-end text-label-md text-primary">{children}</dd>
    </div>
  )
}

function StatusPill({ active, labels }: { active: boolean; labels?: [string, string] }) {
  const [activeLabel, inactiveLabel] = labels ?? ['فعال', 'غیرفعال']
  return (
    <span
      className={`inline-flex h-7 w-full items-center justify-center rounded-sm px-2 text-caption whitespace-nowrap ${
        active ? 'bg-surface-sage text-success' : 'bg-error-subtle text-error'
      }`}
    >
      {active ? activeLabel : inactiveLabel}
    </span>
  )
}

function formatWorkingHours(store: AdminManagedStore): { label: string; value: string }[] {
  if (!store.workingHours.length) return []
  return store.workingHours.map((wh) => ({
    label: wh.dayName || `روز ${toPersianDigits(wh.dayOfWeek)}`,
    value: wh.isClosed
      ? 'تعطیل'
      : `${toPersianDigits(wh.openTime ?? '—')}–${toPersianDigits(wh.closeTime ?? '—')}`,
  }))
}

export default function StoreDetailsPage() {
  const { vendorId = '' } = useParams()
  const location = useLocation()
  const loginReturnTo = encodeURIComponent(location.pathname + location.search)

  const [reloadCount, setReloadCount] = useState(0)
  const [store, setStore] = useState<AdminManagedStore | null>(null)
  const [loadError, setLoadError] = useState<DescribedError | null>(null)
  const [subscription, setSubscription] = useState<AdminStoreSubscription | null>(null)
  const [offers, setOffers] = useState<AdminStoreOfferItem[]>([])
  const [orders, setOrders] = useState<AdminStoreOrderItem[]>([])

  const [banner, setBanner] = useState<{ tone: 'success' | 'error'; message: string } | null>(null)
  const [confirmStoreToggle, setConfirmStoreToggle] = useState(false)
  const [storeToggling, setStoreToggling] = useState(false)
  const [storeToggleError, setStoreToggleError] = useState('')

  const [pendingOfferToggle, setPendingOfferToggle] = useState<AdminStoreOfferItem | null>(null)
  const [offerToggling, setOfferToggling] = useState(false)
  const [offerToggleError, setOfferToggleError] = useState('')

  const [editOpen, setEditOpen] = useState(false)
  const [editName, setEditName] = useState('')
  const [editPhone, setEditPhone] = useState('')
  const [editAddress, setEditAddress] = useState('')
  const [editBio, setEditBio] = useState('')
  const [savingEdit, setSavingEdit] = useState(false)
  const [editError, setEditError] = useState('')

  useEffect(() => {
    const previousTitle = document.title
    document.title = 'مشخصات فروشگاه | ته‌دیگ'
    return () => {
      document.title = previousTitle
    }
  }, [])

  useEffect(() => {
    let active = true
    adminManagedStoresApi
      .getStore(vendorId)
      .then((loaded) => {
        if (!active) return
        setLoadError(null)
        setStore(loaded)
        setEditName(loaded.name)
        setEditPhone(loaded.phone)
        setEditAddress(loaded.addressLine)
        setEditBio(loaded.biography)
      })
      .catch((caught) => {
        if (!active) return
        setLoadError(describeError(caught, 'اتصال اینترنت را بررسی و دوباره تلاش کنید.'))
      })

    adminManagedStoresApi
      .getSubscription(vendorId)
      .then((sub) => active && setSubscription(sub))
      .catch(() => active && setSubscription(null))

    adminManagedStoresApi
      .getOffers(vendorId)
      .then((list) => active && setOffers(list))
      .catch(() => active && setOffers([]))

    adminManagedStoresApi
      .getOrders(vendorId)
      .then((list) => active && setOrders(list))
      .catch(() => active && setOrders([]))

    return () => {
      active = false
    }
  }, [vendorId, reloadCount])

  async function handleToggleStoreStatus() {
    if (!store) return
    const nextActive = !store.isActive
    setStoreToggling(true)
    setStoreToggleError('')
    try {
      const updated = await adminManagedStoresApi.updateStatus(store.id, nextActive)
      setStore(updated)
      setConfirmStoreToggle(false)
      setBanner({
        tone: 'success',
        message: nextActive ? 'فروشگاه فعال شد.' : 'فروشگاه غیرفعال شد.',
      })
    } catch (caught) {
      const described = describeError(caught, 'تغییر وضعیت فروشگاه انجام نشد. دوباره تلاش کنید.')
      setStoreToggleError(described.message)
      setBanner({ tone: 'error', message: described.message })
    } finally {
      setStoreToggling(false)
    }
  }

  async function handleToggleOfferStatus() {
    if (!pendingOfferToggle) return
    const nextActive = !pendingOfferToggle.isActive
    setOfferToggling(true)
    setOfferToggleError('')
    try {
      const updated = await adminManagedStoresApi.updateOfferStatus(
        pendingOfferToggle.id,
        nextActive,
      )
      setOffers((prev) => prev.map((offer) => (offer.id === updated.id ? updated : offer)))
      setPendingOfferToggle(null)
      setBanner({
        tone: 'success',
        message: nextActive ? 'محصول فعال شد.' : 'محصول غیرفعال شد.',
      })
    } catch (caught) {
      const described = describeError(caught, 'تغییر وضعیت محصول انجام نشد. دوباره تلاش کنید.')
      setOfferToggleError(described.message)
    } finally {
      setOfferToggling(false)
    }
  }

  async function handleSaveEdit(event: FormEvent) {
    event.preventDefault()
    if (!store) return
    setSavingEdit(true)
    setEditError('')
    try {
      const updated = await adminManagedStoresApi.updateStore(store.id, {
        name: editName.trim(),
        phone: editPhone.trim(),
        address_line: editAddress.trim(),
        biography: editBio.trim(),
      })
      setStore(updated)
      setEditOpen(false)
      setBanner({ tone: 'success', message: 'اطلاعات فروشگاه به‌روزرسانی شد.' })
    } catch (caught) {
      setEditError(describeError(caught, 'ذخیره تغییرات انجام نشد.').message)
    } finally {
      setSavingEdit(false)
    }
  }

  if (loadError) {
    return (
      <div className="mx-auto flex w-full max-w-160 flex-col gap-4">
        <StateCard
          tone="error"
          title={loadError.notFound ? 'فروشگاه پیدا نشد' : 'اطلاعات فروشگاه بارگذاری نشد'}
          action={
            loadError.unauthorized || loadError.forbidden ? (
              <div className="flex flex-col gap-3 sm:flex-row">
                <Link
                  to={`/admin/login?returnTo=${loginReturnTo}`}
                  className={linkButtonClass('primary', 'w-full')}
                >
                  ورود به پنل مدیریت
                </Link>
                <Button
                  variant="secondary"
                  fullWidth
                  size="md"
                  onClick={() => {
                    setLoadError(null)
                    setReloadCount((c) => c + 1)
                  }}
                >
                  تلاش دوباره
                </Button>
              </div>
            ) : (
              !loadError.notFound && (
                <Button
                  fullWidth
                  size="md"
                  onClick={() => {
                    setLoadError(null)
                    setReloadCount((c) => c + 1)
                  }}
                >
                  تلاش دوباره
                </Button>
              )
            )
          }
        >
          {loadError.message}
        </StateCard>
        <BackToListLink to="/admin/stores" label="بازگشت به فروشگاه‌ها" />
      </div>
    )
  }

  if (!store) {
    return (
      <div role="status" aria-label="در حال بارگذاری" className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="h-96 animate-pulse rounded-lg bg-surface-secondary motion-reduce:animate-none" />
        <div className="h-96 animate-pulse rounded-lg bg-surface-secondary motion-reduce:animate-none" />
      </div>
    )
  }

  const hours = formatWorkingHours(store)
  const activeOrdersTotal = orders.reduce((sum, order) => sum + order.totalAmount, 0)

  return (
    <div className="flex flex-col gap-4">
      {banner && <InlineAlert tone={banner.tone}>{banner.message}</InlineAlert>}

      <div className="flex flex-wrap items-center justify-end gap-3">
        <Button
          variant="secondary"
          size="md"
          onClick={() => {
            setEditError('')
            setEditOpen(true)
          }}
        >
          ویرایش اطلاعات
        </Button>
        <Button
          variant={store.isActive ? 'destructive' : 'primary'}
          size="md"
          onClick={() => {
            setStoreToggleError('')
            setConfirmStoreToggle(true)
          }}
        >
          {store.isActive ? 'غیرفعال‌سازی فروشگاه' : 'فعال‌سازی فروشگاه'}
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:items-start">
        <div className="flex flex-col gap-4">
          <section className="flex flex-col gap-4 rounded-lg border border-border-default bg-surface p-4 lg:p-5">
            <h1 className="text-title-lg text-primary">{store.name}</h1>

            <div className="overflow-hidden rounded-lg border border-border-default bg-surface-secondary">
              {sanitizeImageUrl(store.imageUrl) ? (
                <img
                  src={sanitizeImageUrl(store.imageUrl)}
                  alt={`نمای فروشگاه ${store.name}`}
                  className="aspect-[16/9] w-full object-cover"
                />
              ) : (
                <div className="grid aspect-[16/9] w-full place-items-center text-text-secondary">
                  <Store className="size-10" strokeWidth={1.5} />
                </div>
              )}
            </div>

            <StatusPill active={store.isActive} />

            <dl className="flex flex-col gap-3">
              <DetailRow label="مالک">{store.ownerName}</DetailRow>
              <DetailRow label="دسته‌بندی">{store.category}</DetailRow>
              <DetailRow label="نشانی">{store.addressLine}</DetailRow>
              <DetailRow label="تماس">
                {sanitizeTelHref(store.phone) ? (
                  <a href={sanitizeTelHref(store.phone)} dir="ltr" className="hover:underline">
                    {toPersianDigits(formatPhone(store.phone))}
                  </a>
                ) : (
                  <span dir="ltr">{toPersianDigits(formatPhone(store.phone))}</span>
                )}
              </DetailRow>
              <DetailRow label="ثبت فروشگاه">{formatVendorDate(store.createdAt)}</DetailRow>
            </dl>
          </section>

          <section className="flex flex-col gap-4 rounded-lg border border-border-default bg-surface p-4 lg:p-5">
            <h2 className="text-title-md text-primary">ساعت کاری</h2>
            {hours.length === 0 ? (
              <p className="text-body-md text-text-secondary">ساعت کاری ثبت نشده است.</p>
            ) : (
              <dl className="flex flex-col gap-3">
                {hours.map((row) => (
                  <DetailRow key={row.label} label={row.label}>
                    {row.value}
                  </DetailRow>
                ))}
              </dl>
            )}
          </section>

          <section className="flex flex-col gap-4 rounded-lg border border-border-default bg-surface p-4 lg:p-5">
            <h2 className="text-title-md text-primary">موقعیت فروشگاه</h2>
            <div className="flex flex-col gap-2 rounded-lg border border-border-default bg-surface-sage/50 p-4">
              <div className="flex items-center gap-2 text-primary">
                <MapPin className="size-5 shrink-0" strokeWidth={1.75} />
                <span className="text-label-md">{store.city || 'تهران'}</span>
              </div>
              <p className="text-body-md text-text-secondary">{store.addressLine}</p>
              {store.location.latitude !== 0 && store.location.longitude !== 0 && (
                <p dir="ltr" className="text-caption text-text-secondary">
                  {store.location.latitude.toFixed(4)}, {store.location.longitude.toFixed(4)}
                </p>
              )}
            </div>
          </section>
        </div>

        <div className="flex flex-col gap-4">
          <section className="flex flex-col gap-4 rounded-lg border border-border-default bg-surface-sage/45 p-4 lg:p-5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-title-md text-primary">اشتراک فروشنده</h2>
              <span className="rounded-sm bg-warning-subtle px-2.5 py-1 text-caption text-warning">
                {subscription?.status === 'pending' ? 'در انتظار بررسی' : 'فعال'}
              </span>
            </div>
            <dl className="flex flex-col gap-3">
              <DetailRow label="پلن فعلی">{subscription?.planName ?? 'پایه'}</DetailRow>
              <DetailRow label="کمیسیون">
                {subscription?.commissionRate !== null && subscription?.commissionRate !== undefined
                  ? `${toPersianDigits(subscription.commissionRate)}٪`
                  : '—'}
              </DetailRow>
              <DetailRow label="دوره">{subscription?.periodLabel ?? '—'}</DetailRow>
              <DetailRow label="باقی‌مانده">
                {subscription?.remainingDays !== null && subscription?.remainingDays !== undefined
                  ? `${formatNumber(subscription.remainingDays)} روز`
                  : '—'}
              </DetailRow>
              {subscription?.upgradeRequest && (
                <DetailRow label="درخواست ارتقا">{subscription.upgradeRequest}</DetailRow>
              )}
            </dl>
          </section>

          {offers.length === 0 ? (
            <section className="flex flex-col gap-2 rounded-lg border border-border-default bg-surface p-4 lg:p-5">
              <h2 className="text-title-md text-primary">محصولات فروشگاه</h2>
              <p className="text-body-md text-text-secondary">
                هنوز محصولی برای این فروشگاه ثبت نشده است.
              </p>
            </section>
          ) : (
            offers.map((offer) => (
              <section
                key={offer.id}
                className="flex flex-col gap-4 rounded-lg border border-border-default bg-surface p-4 lg:p-5"
              >
                <h2 className="text-title-md text-primary">{offer.title}</h2>
                {sanitizeImageUrl(offer.imageUrl) && (
                  <img
                    src={sanitizeImageUrl(offer.imageUrl)}
                    alt={offer.title}
                    className="aspect-[16/9] w-full rounded-lg object-cover"
                  />
                )}
                <StatusPill active={offer.isActive} />
                <dl className="flex flex-col gap-3">
                  <DetailRow label="فروشگاه">{offer.storeName || store.name}</DetailRow>
                  <DetailRow label="فروشنده">{offer.ownerName || store.ownerName}</DetailRow>
                  <DetailRow label="دسته‌بندی">{offer.category || store.category}</DetailRow>
                  <DetailRow label="قیمت">{formatNumber(offer.price)} تومان</DetailRow>
                  <DetailRow label="موجودی">{formatNumber(offer.quantityAvailable)} بسته</DetailRow>
                </dl>
                <div className="grid grid-cols-2 gap-3">
                  <Button
                    variant={offer.isActive ? 'destructive' : 'primary'}
                    size="md"
                    onClick={() => {
                      setOfferToggleError('')
                      setPendingOfferToggle(offer)
                    }}
                  >
                    {offer.isActive ? 'غیرفعال‌سازی محصول' : 'فعال‌سازی محصول'}
                  </Button>
                  <Link
                    to={`/admin/products/${encodeURIComponent(offer.id)}`}
                    state={{ offer }}
                    className={linkButtonClass('outline', 'w-full')}
                  >
                    جزئیات
                  </Link>
                </div>
              </section>
            ))
          )}

          <section className="flex flex-col gap-4 rounded-lg border border-border-default bg-surface p-4 lg:p-5">
            <h2 className="text-title-md text-primary">سفارشات فعال</h2>
            {orders.length === 0 ? (
              <p className="text-body-md text-text-secondary">سفارش فعالی وجود ندارد.</p>
            ) : (
              <dl className="flex flex-col gap-3">
                {orders.slice(0, 5).map((order) => (
                  <DetailRow key={order.id} label={order.customerName}>
                    {formatNumber(order.quantity)} بسته · {formatNumber(order.totalAmount)} تومان
                  </DetailRow>
                ))}
                <DetailRow label="ارزش رزروها">{formatNumber(activeOrdersTotal)} تومان</DetailRow>
              </dl>
            )}
            <Link to="/admin/orders" className={linkButtonClass('outline', 'w-full')}>
              سفارشات
            </Link>
          </section>
        </div>
      </div>

      {store.status === 'approved' ? (
        <VendorStoreFeedback key={store.id} storeId={store.id} storeName={store.name} admin />
      ) : (
        <InlineAlert>آمار امتیازات و دیدگاه‌های این فروشگاه در حال حاضر در دسترس نیست.</InlineAlert>
      )}

      <BackToListLink to="/admin/stores" label="بازگشت به فروشگاه‌ها" />

      <ConfirmDialog
        open={confirmStoreToggle}
        onClose={() => !storeToggling && setConfirmStoreToggle(false)}
        onConfirm={handleToggleStoreStatus}
        title={store.isActive ? 'فروشگاه غیرفعال شود؟' : 'فروشگاه فعال شود؟'}
        description={
          <>
            {store.name}
            <br />
            {store.isActive
              ? 'با غیرفعال‌سازی، پیشنهادهای این فروشگاه از دید مشتریان پنهان می‌شود.'
              : 'پس از فعال‌سازی، فروشگاه دوباره در فهرست مشتریان نمایش داده می‌شود.'}
          </>
        }
        cancelLabel="لغو"
        confirmLabel={store.isActive ? 'غیرفعال‌سازی' : 'فعال‌سازی'}
        isLoading={storeToggling}
        error={storeToggleError}
      />

      <ConfirmDialog
        open={Boolean(pendingOfferToggle)}
        onClose={() => !offerToggling && setPendingOfferToggle(null)}
        onConfirm={handleToggleOfferStatus}
        title={pendingOfferToggle?.isActive ? 'محصول غیرفعال شود؟' : 'محصول فعال شود؟'}
        description={pendingOfferToggle?.title ?? ''}
        cancelLabel="لغو"
        confirmLabel={pendingOfferToggle?.isActive ? 'غیرفعال‌سازی' : 'فعال‌سازی'}
        isLoading={offerToggling}
        error={offerToggleError}
      />

      <Modal
        open={editOpen}
        onClose={() => !savingEdit && setEditOpen(false)}
        title="ویرایش اطلاعات فروشگاه"
        description={store.name}
        preventClose={savingEdit}
        footer={
          <>
            <Button type="submit" form="edit-store-form" fullWidth isLoading={savingEdit}>
              ذخیره تغییرات
            </Button>
            <Button
              variant="secondary"
              fullWidth
              disabled={savingEdit}
              onClick={() => setEditOpen(false)}
            >
              لغو
            </Button>
          </>
        }
      >
        {editError && <InlineAlert tone="error">{editError}</InlineAlert>}
        <form id="edit-store-form" onSubmit={handleSaveEdit} className="flex flex-col gap-4">
          <Input
            label="نام فروشگاه"
            required
            value={editName}
            onChange={(event) => setEditName(event.target.value)}
          />
          <Input
            label="شماره تماس"
            dir="ltr"
            required
            value={editPhone}
            onChange={(event) => setEditPhone(event.target.value)}
          />
          <Input
            label="نشانی"
            required
            value={editAddress}
            onChange={(event) => setEditAddress(event.target.value)}
          />
          <TextArea
            label="توضیحات"
            rows={3}
            value={editBio}
            onChange={(event) => setEditBio(event.target.value)}
          />
        </form>
      </Modal>
    </div>
  )
}
