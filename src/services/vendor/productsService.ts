import type { VendorProduct } from '@/components/vendor/VendorProductCard'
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
export type ProductInput = Omit<StoredProduct, 'id' | 'inventory'> & { quantity: number }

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
}

type VendorOfferDto = {
  id: string
  store_id: string
  offer_type: string
  category_id?: number | null
  title: string
  description: string
  image_url?: string | null
  images?: string[] | null
  original_price: number
  discount_price: number
  discount_percent: number
  quantity_total: number
  quantity_available: number
  max_per_user: number
  pickup_start: string
  pickup_end: string
  cancellation_deadline?: string | null
  allergens?: string[] | null
  allergens_declared?: boolean
  status: string
  published_at?: string | null
  created_at: string
  updated_at: string
}

type VendorOfferListDto = {
  offers: VendorOfferDto[]
  pagination: {
    page: number
    limit: number
    total_items: number
    total_pages: number
  }
}

export const UNSUPPORTED_PRODUCT_MUTATION_MESSAGE =
  'سرویس ثبت، ویرایش، حذف و تغییر وضعیت انتشار محصول هنوز در API بک‌اند پیاده‌سازی نشده است.'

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

function resolveAllergenValue(offer: VendorOfferDto): string {
  if (!offer.allergens_declared) return 'unknown'
  if (!Array.isArray(offer.allergens) || offer.allergens.length === 0) return 'none'
  return offer.allergens[0] || 'unknown'
}

function normalizeOfferStatus(status: string | undefined): StoredProduct['status'] {
  if (status === 'active' || status === 'published') return 'active'
  if (status === 'inactive' || status === 'unpublished') return 'inactive'
  if (status === 'ended') return 'ended'
  return 'draft'
}

function mapVendorOfferToProduct(
  offer: VendorOfferDto,
  storeFallback: VendorProductStoreSummary,
  categoriesById: Map<number, string>,
): StoredProduct {
  const window = toPickupWindowFromTimestamps(
    offer.pickup_start,
    offer.pickup_end,
    offer.pickup_start,
  )
  const total = Math.max(0, offer.quantity_total ?? offer.quantity_available ?? 0)
  const available = Math.max(0, offer.quantity_available ?? 0)
  const reserved = Math.max(0, total - available)
  const images =
    Array.isArray(offer.images) && offer.images.length > 0
      ? offer.images.filter(Boolean)
      : offer.image_url
        ? [offer.image_url]
        : []
  const category =
    (offer.category_id != null ? categoriesById.get(offer.category_id) : undefined) ??
    (storeFallback.category || 'نامشخص')

  return {
    id: offer.id,
    name: offer.title,
    store: storeFallback.name,
    category,
    price: offer.discount_price,
    originalPrice: offer.original_price,
    imageSrc: images[0],
    status: normalizeOfferStatus(offer.status),
    inventory: {
      total,
      reserved,
      available,
    },
    description: offer.description ?? '',
    pickupDate: window.pickupDate,
    startTime: window.startTime,
    endTime: window.endTime,
    cancellationTime: formatCancellationTime(offer.cancellation_deadline, window.startTime),
    allergens: resolveAllergenValue(offer),
    images,
  }
}

function toTehranIso(date: string, time: string): string | null {
  if (!date || !time) return null
  const normalizedTime = time.length === 5 ? `${time}:00` : time
  return `${date}T${normalizedTime}+03:30`
}

function buildAllergensPayload(allergens: string): {
  allergens: string[]
  allergens_declared: boolean
} {
  if (!allergens || allergens === 'unknown') {
    return { allergens: [], allergens_declared: false }
  }
  if (allergens === 'none') {
    return { allergens: [], allergens_declared: true }
  }
  return { allergens: [allergens], allergens_declared: true }
}

function buildOfferRequestPayload(
  input: ProductInput,
  categories: StoreCategoryOption[],
): Record<string, unknown> {
  const categoryMatch = categories.find((cat) => cat.name === input.category)
  const remoteImages = input.images.filter((url) => /^https?:\/\//i.test(url))
  const pickupStart = toTehranIso(input.pickupDate, input.startTime)
  const pickupEnd = toTehranIso(input.pickupDate, input.endTime)
  const cancellationDeadline = toTehranIso(input.pickupDate, input.cancellationTime)
  const allergenPayload = buildAllergensPayload(input.allergens)

  const payload: Record<string, unknown> = {
    offer_type: 'surprise_bag',
    title: input.name.trim(),
    description: input.description.trim(),
    original_price: input.originalPrice,
    discount_price: input.price,
    quantity: input.quantity,
    allergens: allergenPayload.allergens,
    allergens_declared: allergenPayload.allergens_declared,
    status: input.status === 'active' ? 'active' : input.status === 'inactive' ? 'inactive' : 'draft',
  }

  if (categoryMatch) {
    payload.category_id = categoryMatch.id
  }
  if (remoteImages.length > 0) {
    payload.image_url = remoteImages[0]
    payload.images = remoteImages
  }
  if (pickupStart && pickupEnd) {
    payload.pickup_start = pickupStart
    payload.pickup_end = pickupEnd
  } else if (input.pickupDate && input.startTime && input.endTime) {
    payload.pickup_date = input.pickupDate
    payload.pickup_start_time = input.startTime
    payload.pickup_end_time = input.endTime
  }
  if (cancellationDeadline) {
    payload.cancellation_deadline = cancellationDeadline
  }

  return payload
}

async function listCategoriesSafe(signal?: AbortSignal): Promise<StoreCategoryOption[]> {
  try {
    return await storeService.listCategories(signal)
  } catch {
    return []
  }
}

async function listVendorStoreOffers(
  store: VendorProductStoreSummary,
  categoriesById: Map<number, string>,
  signal?: AbortSignal,
): Promise<{ offers: StoredProduct[]; supported: boolean }> {
  const offers = new Map<string, VendorOfferDto>()
  let page = 1

  try {
    while (true) {
      const params = new URLSearchParams({ page: String(page), limit: '100' })
      const response = await apiRequest<VendorOfferListDto>(
        `/vendor/stores/${encodeURIComponent(store.id)}/offers?${params}`,
        { signal },
      )
      if (!Array.isArray(response?.offers)) {
        throw new Error('ساختار پاسخ محصولات فروشگاه از سرور معتبر نیست.')
      }
      for (const item of response.offers) {
        if (!item?.id) continue
        offers.set(item.id, item)
      }
      const totalPages = response.pagination?.total_pages ?? 1
      if (page >= totalPages || response.offers.length === 0) break
      page += 1
    }
  } catch (error) {
    if (isUnavailableStatus(error)) {
      return { offers: [], supported: false }
    }
    throw error
  }

  return {
    offers: [...offers.values()].map((offer) =>
      mapVendorOfferToProduct(offer, store, categoriesById),
    ),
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

function previewAllowed(preview?: boolean): boolean {
  return Boolean(preview && import.meta.env.DEV)
}

export const vendorProductsService = {
  async listCategories(signal?: AbortSignal): Promise<StoreCategoryOption[]> {
    return storeService.listCategories(signal)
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
      }
    }

    const [{ stores, pendingRequests }, categories] = await Promise.all([
      loadLiveContext(options.signal),
      listCategoriesSafe(options.signal),
    ])
    const categoriesById = new Map(categories.map((cat) => [cat.id, cat.name]))

    if (stores.length === 0) {
      return {
        products: [],
        stores,
        pendingRequests,
        catalogueSupported: true,
        canManageProducts: true,
      }
    }

    const results = await Promise.all(
      stores.map((store) => listVendorStoreOffers(store, categoriesById, options.signal)),
    )
    const catalogueSupported = results.some((result) => result.supported)
    const products = results.flatMap((result) => result.offers)

    return {
      products,
      stores,
      pendingRequests,
      catalogueSupported,
      canManageProducts: true,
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

    const [{ stores }, categories] = await Promise.all([
      loadLiveContext(options.signal),
      listCategoriesSafe(options.signal),
    ])
    const categoriesById = new Map(categories.map((cat) => [cat.id, cat.name]))

    try {
      const offer = await apiRequest<VendorOfferDto>(
        `/vendor/offers/${encodeURIComponent(id)}`,
        { signal: options.signal },
      )
      const storeFallback = stores.find((store) => store.id === offer.store_id) ?? {
        id: offer.store_id,
        name: 'فروشگاه',
        status: 'approved' as const,
        statusLabel: 'تأییدشده',
        category: '',
      }
      return mapVendorOfferToProduct(offer, storeFallback, categoriesById)
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) return undefined
      throw error
    }
  },

  async create(input: ProductInput, options: { preview?: boolean } = {}): Promise<StoredProduct> {
    if (previewAllowed(options.preview)) {
      const products = readDemoProducts()
      const created = persistDemo(input, undefined)
      writeDemoProducts([created, ...products])
      return created
    }

    const [{ stores }, categories] = await Promise.all([loadLiveContext(), listCategoriesSafe()])
    const store = stores.find((item) => item.name === input.store)
    if (!store) {
      throw new Error('فروشگاه انتخاب‌شده پیدا نشد.')
    }
    const categoriesById = new Map(categories.map((cat) => [cat.id, cat.name]))
    const payload = buildOfferRequestPayload(input, categories)
    const created = await apiRequest<VendorOfferDto>(
      `/vendor/stores/${encodeURIComponent(store.id)}/offers`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    )
    return mapVendorOfferToProduct(created, store, categoriesById)
  },

  async update(
    id: string,
    input: ProductInput,
    options: { preview?: boolean } = {},
  ): Promise<StoredProduct> {
    if (previewAllowed(options.preview)) {
      const products = readDemoProducts()
      const existing = products.find((product) => product.id === id)
      if (!existing) throw new Error('محصول پیدا نشد.')

      const updated = persistDemo(input, existing)
      writeDemoProducts(products.map((product) => (product.id === id ? updated : product)))
      return updated
    }

    const [{ stores }, categories] = await Promise.all([loadLiveContext(), listCategoriesSafe()])
    const categoriesById = new Map(categories.map((cat) => [cat.id, cat.name]))
    const payload = buildOfferRequestPayload(input, categories)
    const updated = await apiRequest<VendorOfferDto>(`/vendor/offers/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    })
    const storeFallback = stores.find((item) => item.id === updated.store_id) ?? {
      id: updated.store_id,
      name: input.store || 'فروشگاه',
      status: 'approved' as const,
      statusLabel: 'تأییدشده',
      category: input.category,
    }
    return mapVendorOfferToProduct(updated, storeFallback, categoriesById)
  },

  async remove(id: string, options: { preview?: boolean } = {}): Promise<void> {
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

    await apiRequest<null>(`/vendor/offers/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    })
  },

  async publish(id: string, options: { preview?: boolean } = {}): Promise<void> {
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

    await apiRequest<VendorOfferDto>(`/vendor/offers/${encodeURIComponent(id)}/publish`, {
      method: 'POST',
    })
  },

  async unpublish(id: string, options: { preview?: boolean } = {}): Promise<void> {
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

    await apiRequest<VendorOfferDto>(`/vendor/offers/${encodeURIComponent(id)}/unpublish`, {
      method: 'POST',
    })
  },
}
