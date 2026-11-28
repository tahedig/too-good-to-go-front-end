import type { VendorProduct, VendorProductStatus } from '@/components/vendor/VendorProductCard'
import { ApiError, apiRequest } from '@/lib/api/client'
import { toPickupWindowFromTimestamps } from '@/lib/vendorReservations'
import { storeService } from '@/services/storeService'
import type { StoreCategoryOption } from '@/services/storeService'
import type { VendorStore } from '@/types/storeTypes'

export type ProductDetails = {
  description: string
  pickupDate: string // ISO date, local to the store
  startTime: string
  endTime: string
  cancellationTime: string
  allergens: string
  images: string[]
}

export type StoredProduct = VendorProduct & ProductDetails
export type ProductInput = Omit<StoredProduct, 'id' | 'inventory'> & {
  quantity: number
  /** Public id of the store that owns the offer; required for live writes. */
  storeId?: string
}

export type VendorProductStoreSummary = {
  id: string
  name: string
  status: VendorStore['status']
  statusLabel: string
  category: string
}

export type VendorProductsLoadResult = {
  products: StoredProduct[]
  stores: VendorProductStoreSummary[]
  pendingRequests: VendorProductStoreSummary[]
  catalogueSupported: boolean
  canManageProducts: boolean
  /** True when the vendor offer write endpoints answered (create/edit/delete/publish work). */
  mutationsSupported: boolean
}

type CatalogueOfferCardDto = {
  id: string
  title: string
  image_url?: string | null
  price: number
  original_price: number
  quantity_available: number
  pickup_start: string
  pickup_end: string
  category_name?: string
  store?: { id?: string; name?: string }
}

type CatalogueOfferListDto = {
  items: CatalogueOfferCardDto[]
  has_more: boolean
  next_cursor?: string | null
}

type OfferDetailDto = {
  id: string
  title?: string
  description?: string
  image_url?: string | null
  image_urls?: string[] | null
  price?: number
  original_price?: number
  quantity_available?: number
  quantity_total?: number
  pickup_start?: string
  pickup_end?: string
  cancellation_deadline?: string | null
  category_name?: string
  status?: string
  is_active?: boolean
  allergens?: Array<{ value: string; label: string }>
  allergens_declared?: boolean
  store?: { id?: string; name?: string }
}

/** Vendor offer resource returned by the write endpoints. Backends return either the
 * offer object itself or a wrapper such as `{ offer: ... }` / `{ data: ... }`. */
type VendorOfferDto = OfferDetailDto

type VendorOfferListDto = {
  items?: VendorOfferDto[]
  offers?: VendorOfferDto[]
  has_more?: boolean
  next_cursor?: string | null
}

/** Path of the vendor offer write API. Used in messages when the backend has not shipped it yet. */
export const VENDOR_OFFER_WRITE_API = 'POST/PATCH/DELETE /vendor/offers'

/** Message shown when neither the flat nor the store-nested vendor offer route answers. */
export function vendorOfferApiMissingMessage(method: string, path: string, status: number): string {
  return `سرویس مدیریت محصول روی سرور در دسترس نیست (${method} ${path.replace(/\?.*$/, '')} → ${status}). این مسیر باید در بک‌اند فعال شود.`
}

const STORAGE_KEY = 'tahedig.vendor.products.v1'
const PREVIEW_IMAGE = '/vendor-bakery.jpg'

const tehranTime = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Tehran',
  hourCycle: 'h23',
  hour: '2-digit',
  minute: '2-digit',
})

function isUnavailableStatus(error: unknown): error is ApiError {
  return error instanceof ApiError && [404, 405, 501].includes(error.status)
}

function buildDemoProducts(): StoredProduct[] {
  const now = new Date()
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  const seeds: Pick<StoredProduct, 'id' | 'name' | 'status' | 'inventory'>[] = [
    {
      id: '1',
      name: 'بستهٔ غافلگیری نانوایی',
      status: 'active',
      inventory: { total: 6, reserved: 3, available: 3 },
    },
    {
      id: '2',
      name: 'گلچین نان خمیرترش با تخمیر آرام و شیرینی صبحانه',
      status: 'draft',
      inventory: { total: 8, reserved: 0, available: 8 },
    },
    {
      id: '3',
      name: 'بستهٔ غافلگیری نانوایی',
      status: 'ended',
      inventory: { total: 0, reserved: 0, available: 0 },
    },
  ]

  return seeds.map((product) => ({
    ...product,
    store: 'نان صبحگاهی',
    category: 'نانوایی',
    price: 40000,
    originalPrice: 115000,
    imageSrc: PREVIEW_IMAGE,
    description:
      'ترکیبی از نان‌ها و شیرینی‌های باقی‌ماندهٔ پخت امروز. محتویات دقیق ممکن است متفاوت باشد.',
    pickupDate: today,
    startTime: '18:00',
    endTime: '19:00',
    cancellationTime: '16:00',
    allergens: 'unknown',
    images: [PREVIEW_IMAGE, PREVIEW_IMAGE],
  }))
}

function readDemoProducts(): StoredProduct[] {
  const saved = localStorage.getItem(STORAGE_KEY)
  if (saved === null) return buildDemoProducts()

  try {
    const parsed: unknown = JSON.parse(saved)
    if (Array.isArray(parsed)) return parsed as StoredProduct[]
  } catch {
    // Keep invalid local data visible as an error rather than silently overwriting it.
  }

  throw new Error('خواندن اطلاعات آزمایشی محصولات ممکن نیست.')
}

function writeDemoProducts(products: StoredProduct[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(products))
  } catch {
    throw new Error(
      'ذخیره محصول ممکن نیست. فضای ذخیره‌سازی مرورگر کافی نیست؛ تصویر کوچک‌تری انتخاب کنید.',
    )
  }
}

function makeId() {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `product-${Date.now()}-${Math.random().toString(36).slice(2)}`
}

function persistDemo(input: ProductInput, existing: StoredProduct | undefined): StoredProduct {
  const { quantity, ...fields } = input
  delete fields.storeId
  const reserved = existing?.inventory.reserved ?? 0

  if (!Number.isSafeInteger(quantity) || quantity < reserved) {
    throw new Error('تعداد بسته‌ها نمی‌تواند کمتر از تعداد رزرو باشد.')
  }

  return {
    ...fields,
    id: existing?.id ?? makeId(),
    inventory: {
      total: quantity,
      reserved,
      available: Math.max(0, quantity - reserved),
    },
  }
}

function formatCancellationTime(deadline: string | null | undefined, fallback: string): string {
  if (!deadline) return fallback
  const ms = Date.parse(deadline)
  if (!Number.isFinite(ms)) return fallback
  return tehranTime.format(ms)
}

function resolveAllergenValue(detail: OfferDetailDto | null): string {
  if (!detail?.allergens_declared) return 'unknown'
  if (!Array.isArray(detail.allergens) || detail.allergens.length === 0) return 'none'
  return detail.allergens[0]?.value || 'unknown'
}

function mapOfferToProduct(
  card: CatalogueOfferCardDto,
  storeFallback: VendorProductStoreSummary,
  detail: OfferDetailDto | null,
): StoredProduct {
  const pickupStart = detail?.pickup_start ?? card.pickup_start
  const pickupEnd = detail?.pickup_end ?? card.pickup_end
  const window = toPickupWindowFromTimestamps(pickupStart, pickupEnd, pickupStart)
  const available = Math.max(0, detail?.quantity_available ?? card.quantity_available)
  const image = detail?.image_url ?? card.image_url ?? undefined

  return {
    id: card.id,
    name: detail?.title ?? card.title,
    store: detail?.store?.name ?? card.store?.name ?? storeFallback.name,
    category: detail?.category_name ?? card.category_name ?? (storeFallback.category || 'نامشخص'),
    price: detail?.price ?? card.price,
    originalPrice: detail?.original_price ?? card.original_price,
    imageSrc: image,
    status: available > 0 ? 'active' : 'ended',
    inventory: {
      total: available,
      reserved: 0,
      available,
    },
    description: detail?.description ?? '',
    pickupDate: window.pickupDate,
    startTime: window.startTime,
    endTime: window.endTime,
    cancellationTime: formatCancellationTime(detail?.cancellation_deadline, window.startTime),
    allergens: resolveAllergenValue(detail),
    images: image ? [image] : [],
  }
}

async function fetchOfferDetail(
  offerId: string,
  signal?: AbortSignal,
): Promise<OfferDetailDto | null> {
  try {
    return await apiRequest<OfferDetailDto>(`/offers/${encodeURIComponent(offerId)}`, { signal })
  } catch (error) {
    if (isUnavailableStatus(error)) return null
    throw error
  }
}

async function listStoreOffers(
  store: VendorProductStoreSummary,
  signal?: AbortSignal,
): Promise<{ offers: StoredProduct[]; supported: boolean }> {
  const cards = new Map<string, CatalogueOfferCardDto>()
  const seenCursors = new Set<string>()
  let cursor: string | null = null

  try {
    while (true) {
      const params = new URLSearchParams({ limit: '50' })
      if (cursor) params.set('cursor', cursor)
      const page = await apiRequest<CatalogueOfferListDto>(
        `/stores/${encodeURIComponent(store.id)}/offers?${params}`,
        { signal },
      )
      if (!Array.isArray(page?.items)) {
        throw new Error('ساختار پاسخ محصولات فروشگاه از سرور معتبر نیست.')
      }
      for (const item of page.items) {
        if (!item?.id) continue
        cards.set(item.id, item)
      }
      if (!page.has_more) break
      if (!page.next_cursor || seenCursors.has(page.next_cursor)) {
        throw new Error('صفحه‌بندی محصولات فروشگاه از سرور معتبر نیست.')
      }
      seenCursors.add(page.next_cursor)
      cursor = page.next_cursor
    }
  } catch (error) {
    if (isUnavailableStatus(error)) {
      return { offers: [], supported: false }
    }
    throw error
  }

  const cardList = [...cards.values()]
  const details = await Promise.all(cardList.map((card) => fetchOfferDetail(card.id, signal)))

  return {
    offers: cardList.map((card, index) => mapOfferToProduct(card, store, details[index] ?? null)),
    supported: true,
  }
}

function toSummary(store: VendorStore): VendorProductStoreSummary {
  return {
    id: store.id,
    name: store.name,
    status: store.status,
    statusLabel: store.statusLabel,
    category: store.category,
  }
}

async function loadLiveContext(signal?: AbortSignal): Promise<{
  stores: VendorProductStoreSummary[]
  pendingRequests: VendorProductStoreSummary[]
}> {
  const all = await storeService.list(signal)
  const stores = all.filter((item) => item.source === 'store').map(toSummary)
  const pendingRequests = all.filter((item) => item.source === 'request').map(toSummary)
  return { stores, pendingRequests }
}

/* -------------------------------------------------------------------------- */
/* Live vendor offer API                                                      */
/* -------------------------------------------------------------------------- */

/** One candidate HTTP call for a vendor offer operation. */
type VendorOfferRequest = { path: string; init: RequestInit }

const VENDOR_OFFERS_PATH = '/vendor/offers'

const vendorOfferPath = (id: string) => `/vendor/offers/${encodeURIComponent(id)}`

/** Backends may expose offers flat (/vendor/offers) or nested under the store. */
function vendorOfferListPaths(storeId: string): string[] {
  const params = new URLSearchParams({ store_id: storeId, limit: '50' })
  return [ `${VENDOR_OFFERS_PATH}?${params}`, `/vendor/stores/${encodeURIComponent(storeId)}/offers?limit=50` ]
}

/** Runs the first candidate the server implements. A 404/405/501 means "route not
 * mounted here", so the next layout is tried; every other failure is a real error. */
async function requestVendorOffer<T>(
  requests: VendorOfferRequest[],
  signal?: AbortSignal,
): Promise<T> {
  let lastError: ApiError | null = null

  for (const request of requests) {
    try {
      return await apiRequest<T>(request.path, { ...request.init, signal })
    } catch (error) {
      if (!isUnavailableStatus(error)) throw error
      lastError = error
    }
  }

  const first = requests[0]
  const method = (first?.init.method as string | undefined) ?? 'GET'
  const status = lastError?.status ?? 404
  throw new ApiError(
    vendorOfferApiMissingMessage(method, first?.path ?? VENDOR_OFFERS_PATH, status),
    status,
  )
}

function unwrapOfferDto(body: unknown): VendorOfferDto | null {
  if (!body || typeof body !== 'object') return null

  const record = body as Record<string, unknown>
  for (const key of ['offer', 'data', 'item'] as const) {
    const nested = record[key]
    if (nested && typeof nested === 'object') return nested as VendorOfferDto
  }
  return typeof record.id === 'string' ? (record as VendorOfferDto) : null
}

/** Tehran has no daylight saving since 2022, so a fixed offset is safe here. */
const TEHRAN_OFFSET = '+03:30'

/** The form holds a local date plus HH:mm values; the API expects timestamps. */
function toOfferTimestamp(date: string, time: string): string | null {
  if (!date || !time) return null
  return `${date}T${time}:00${TEHRAN_OFFSET}`
}

function isRemoteImage(image: string): boolean {
  return /^https?:\/\//i.test(image)
}

function toOfferPayload(input: ProductInput): Record<string, unknown> {
  const images = input.images.filter(isRemoteImage)
  const allergens =
    input.allergens === 'unknown' || input.allergens === 'none' ? [] : [input.allergens]

  return {
    store_id: input.storeId ?? null,
    title: input.name,
    description: input.description,
    category_name: input.category,
    original_price: input.originalPrice,
    price: input.price,
    quantity_available: input.quantity,
    quantity_total: input.quantity,
    pickup_start: toOfferTimestamp(input.pickupDate, input.startTime),
    pickup_end: toOfferTimestamp(input.pickupDate, input.endTime),
    cancellation_deadline: toOfferTimestamp(input.pickupDate, input.cancellationTime),
    allergens,
    allergens_declared: input.allergens !== 'unknown',
    image_url: images[0] ?? null,
    image_urls: images,
    status: input.status,
    is_active: input.status === 'active',
  }
}

function productFromInput(input: ProductInput, dto: VendorOfferDto | null): StoredProduct {
  const remote = (dto?.image_urls ?? []).filter(isRemoteImage)
  const image = dto?.image_url ?? input.images.find(isRemoteImage)

  return {
    id: dto?.id ?? '',
    name: dto?.title ?? input.name,
    store: dto?.store?.name ?? input.store,
    category: dto?.category_name ?? input.category,
    price: dto?.price ?? input.price,
    originalPrice: dto?.original_price ?? input.originalPrice,
    imageSrc: image ?? undefined,
    status: input.status,
    inventory: { total: input.quantity, reserved: 0, available: input.quantity },
    description: dto?.description ?? input.description,
    pickupDate: input.pickupDate,
    startTime: input.startTime,
    endTime: input.endTime,
    cancellationTime: input.cancellationTime,
    allergens: input.allergens,
    images: remote.length > 0 ? remote : input.images,
  }
}

function resolveOfferStatus(dto: VendorOfferDto): VendorProductStatus {
  const available = dto.quantity_available ?? dto.quantity_total ?? 0
  const raw = dto.status
  if (raw === 'active' || raw === 'inactive' || raw === 'draft' || raw === 'ended') return raw
  if (raw === 'published') return available > 0 ? 'active' : 'ended'
  if (dto.is_active === false) return 'inactive'
  return available > 0 ? 'active' : 'ended'
}

function mapVendorOfferToProduct(
  dto: VendorOfferDto,
  store: VendorProductStoreSummary,
): StoredProduct {
  const start = dto.pickup_start
  const window = start ? toPickupWindowFromTimestamps(start, dto.pickup_end, start) : null
  const total = dto.quantity_total ?? dto.quantity_available ?? 0
  const available = Math.max(0, dto.quantity_available ?? total)
  const images = (dto.image_urls ?? []).filter(isRemoteImage)
  const image = dto.image_url ?? images[0]

  return {
    id: dto.id,
    name: dto.title?.trim() || 'محصول بدون نام',
    store: dto.store?.name ?? store.name,
    category: dto.category_name ?? store.category ?? 'نامشخص',
    price: dto.price ?? 0,
    originalPrice: dto.original_price ?? dto.price ?? 0,
    imageSrc: image ?? undefined,
    status: resolveOfferStatus(dto),
    inventory: {
      total: Math.max(total, available),
      reserved: Math.max(0, Math.max(total, available) - available),
      available,
    },
    description: dto.description ?? '',
    pickupDate: window?.pickupDate ?? '',
    startTime: window?.startTime ?? '',
    endTime: window?.endTime ?? '',
    cancellationTime: formatCancellationTime(dto.cancellation_deadline, window?.startTime ?? ''),
    allergens: resolveAllergenValue(dto),
    images: image ? [image, ...images.filter((item) => item !== image)] : images,
  }
}

/** Lists every offer of a store through the vendor API, so drafts and inactive
 * offers are included too. Returns `supported: false` when the route is missing. */
async function listVendorStoreOffers(
  store: VendorProductStoreSummary,
  signal?: AbortSignal,
): Promise<{ offers: StoredProduct[]; supported: boolean }> {
  let dto: VendorOfferListDto
  try {
    dto = await requestVendorOffer<VendorOfferListDto>(
      vendorOfferListPaths(store.id).map((path) => ({ path, init: { method: 'GET' } })),
      signal,
    )
  } catch (error) {
    if (isUnavailableStatus(error)) return { offers: [], supported: false }
    throw error
  }

  const items = Array.isArray(dto?.items) ? dto.items : Array.isArray(dto?.offers) ? dto.offers : null
  if (items === null) {
    throw new Error('ساختار پاسخ محصولات فروشگاه از سرور معتبر نیست.')
  }

  return {
    offers: items.filter((item) => item?.id).map((item) => mapVendorOfferToProduct(item, store)),
    supported: true,
  }
}

async function createVendorOffer(input: ProductInput, signal?: AbortSignal): Promise<StoredProduct> {
  const body = JSON.stringify(toOfferPayload(input))
  const paths = input.storeId
    ? [VENDOR_OFFERS_PATH, `/vendor/stores/${encodeURIComponent(input.storeId)}/offers`]
    : [VENDOR_OFFERS_PATH]

  const response = await requestVendorOffer<unknown>(
    paths.map((path) => ({ path, init: { method: 'POST', body } })),
    signal,
  )
  return productFromInput(input, unwrapOfferDto(response))
}

async function updateVendorOffer(
  id: string,
  input: ProductInput,
  signal?: AbortSignal,
): Promise<StoredProduct> {
  const body = JSON.stringify(toOfferPayload(input))
  const response = await requestVendorOffer<unknown>(
    [
      { path: vendorOfferPath(id), init: { method: 'PATCH', body } },
      { path: vendorOfferPath(id), init: { method: 'PUT', body } },
    ],
    signal,
  )
  const dto = unwrapOfferDto(response)
  return { ...productFromInput(input, dto), id: dto?.id ?? id }
}

async function removeVendorOffer(id: string, signal?: AbortSignal): Promise<void> {
  await requestVendorOffer<unknown>([{ path: vendorOfferPath(id), init: { method: 'DELETE' } }], signal)
}

async function setVendorOfferPublished(
  id: string,
  published: boolean,
  signal?: AbortSignal,
): Promise<void> {
  const status = published ? 'active' : 'inactive'
  await requestVendorOffer<unknown>(
    [
      {
        path: `${vendorOfferPath(id)}/status`,
        init: { method: 'PATCH', body: JSON.stringify({ is_active: published, status }) },
      },
      {
        path: vendorOfferPath(id),
        init: { method: 'PATCH', body: JSON.stringify({ is_active: published, status }) },
      },
    ],
    signal,
  )
}

function previewAllowed(preview?: boolean): boolean {
  return Boolean(preview && import.meta.env.DEV)
}

export const vendorProductsService = {
  async listCategories(signal?: AbortSignal): Promise<StoreCategoryOption[]> {
    return storeService.listCategories(signal)
  },

  /** True when the server exposes the vendor offer write API. */
  async checkSupport(signal?: AbortSignal): Promise<boolean> {
    try {
      const page = await apiRequest<VendorOfferListDto>(`${VENDOR_OFFERS_PATH}?limit=1`, { signal })
      return Array.isArray(page?.items ?? page?.offers)
    } catch (error) {
      if (isUnavailableStatus(error)) return false
      // An auth failure means the route exists; the page already handles sessions.
      if (error instanceof ApiError && (error.status === 401 || error.status === 403)) return true
      throw error
    }
  },

  async loadContext(options: { preview?: boolean; signal?: AbortSignal } = {}): Promise<{
    stores: VendorProductStoreSummary[]
    pendingRequests: VendorProductStoreSummary[]
  }> {
    if (previewAllowed(options.preview)) {
      return {
        stores: [
          {
            id: 'preview-store-1',
            name: 'نان صبحگاهی',
            status: 'approved',
            statusLabel: 'تأییدشده',
            category: 'نانوایی',
          },
        ],
        pendingRequests: [
          {
            id: 'preview-req-1',
            name: 'شعبه شریعتی',
            status: 'pending',
            statusLabel: 'در انتظار بررسی',
            category: 'نانوایی',
          },
        ],
      }
    }
    return loadLiveContext(options.signal)
  },

  async listWithContext(
    options: { preview?: boolean; signal?: AbortSignal } = {},
  ): Promise<VendorProductsLoadResult> {
    if (previewAllowed(options.preview)) {
      const ctx = await this.loadContext(options)
      return {
        products: readDemoProducts(),
        stores: ctx.stores,
        pendingRequests: ctx.pendingRequests,
        catalogueSupported: true,
        canManageProducts: true,
        mutationsSupported: true,
      }
    }

    const { stores, pendingRequests } = await loadLiveContext(options.signal)
    const approvedStores = stores.filter((store) => store.status === 'approved')
    if (approvedStores.length === 0) {
      return {
        products: [],
        stores,
        pendingRequests,
        catalogueSupported: true,
        canManageProducts: false,
        mutationsSupported: await this.checkSupport(options.signal).catch(() => false),
      }
    }

    // The vendor endpoint is authoritative (it also returns drafts and inactive
    // offers); the public catalogue is only a read-only fallback.
    const results = await Promise.all(
      approvedStores.map(async (store) => {
        const vendor = await listVendorStoreOffers(store, options.signal)
        if (vendor.supported) return { ...vendor, vendorManaged: true }
        const catalogue = await listStoreOffers(store, options.signal)
        return { ...catalogue, vendorManaged: false }
      }),
    )

    const mutationsSupported = results.some((result) => result.vendorManaged)

    return {
      products: results.flatMap((result) => result.offers),
      stores,
      pendingRequests,
      catalogueSupported: results.some((result) => result.supported),
      canManageProducts: mutationsSupported,
      mutationsSupported,
    }
  },

  async list(options: { preview?: boolean; signal?: AbortSignal } = {}): Promise<StoredProduct[]> {
    const result = await this.listWithContext(options)
    return result.products
  },

  async get(
    id: string,
    options: { preview?: boolean; signal?: AbortSignal } = {},
  ): Promise<StoredProduct | undefined> {
    if (previewAllowed(options.preview)) {
      return readDemoProducts().find((product) => product.id === id)
    }

    const { products } = await this.listWithContext(options)
    return products.find((product) => product.id === id)
  },

  async create(
    input: ProductInput,
    options: { preview?: boolean; signal?: AbortSignal } = {},
  ): Promise<StoredProduct> {
    if (previewAllowed(options.preview)) {
      const products = readDemoProducts()
      const created = persistDemo(input, undefined)
      writeDemoProducts([created, ...products])
      return created
    }

    if (!input.storeId) throw new ApiError('برای ثبت محصول، فروشگاه را انتخاب کنید.', 400)
    return createVendorOffer(input, options.signal)
  },

  async update(
    id: string,
    input: ProductInput,
    options: { preview?: boolean; signal?: AbortSignal } = {},
  ): Promise<StoredProduct> {
    if (previewAllowed(options.preview)) {
      const products = readDemoProducts()
      const existing = products.find((product) => product.id === id)
      if (!existing) throw new Error('محصول پیدا نشد.')

      const updated = persistDemo(input, existing)
      writeDemoProducts(products.map((product) => (product.id === id ? updated : product)))
      return updated
    }

    return updateVendorOffer(id, input, options.signal)
  },

  async remove(id: string, options: { preview?: boolean; signal?: AbortSignal } = {}): Promise<void> {
    if (previewAllowed(options.preview)) {
      const products = readDemoProducts()
      const product = products.find((item) => item.id === id)
      if (!product) throw new Error('محصول پیدا نشد.')
      if (product.inventory.reserved > 0) {
        throw new Error('محصول دارای رزرو است و قابل حذف نیست. ابتدا رزروها را تعیین تکلیف کنید.')
      }

      writeDemoProducts(products.filter((item) => item.id !== id))
      return
    }

    await removeVendorOffer(id, options.signal)
  },

  async publish(id: string, options: { preview?: boolean; signal?: AbortSignal } = {}): Promise<void> {
    if (previewAllowed(options.preview)) {
      const products = readDemoProducts()
      const product = products.find((item) => item.id === id)
      if (!product) throw new Error('محصول پیدا نشد.')
      if (product.status === 'active') throw new Error('این محصول هم‌اکنون منتشرشده است.')
      if (product.status === 'ended') {
        throw new Error('محصول پایان‌یافته را ابتدا ویرایش و موجودی آن را تنظیم کنید.')
      }

      writeDemoProducts(
        products.map((item) => (item.id === id ? { ...item, status: 'active' } : item)),
      )
      return
    }

    await setVendorOfferPublished(id, true, options.signal)
  },

  async unpublish(id: string, options: { preview?: boolean; signal?: AbortSignal } = {}): Promise<void> {
    if (previewAllowed(options.preview)) {
      const products = readDemoProducts()
      const product = products.find((item) => item.id === id)
      if (!product) throw new Error('محصول پیدا نشد.')
      if (product.status !== 'active') throw new Error('این محصول منتشرشده نیست.')

      // Existing reservations remain intact; the product is only hidden from new customers.
      writeDemoProducts(
        products.map((item) => (item.id === id ? { ...item, status: 'inactive' } : item)),
      )
      return
    }

    await setVendorOfferPublished(id, false, options.signal)
  },
}
