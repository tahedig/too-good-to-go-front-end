#!/usr/bin/env node
/**
 * Minimal dev server that implements the vendor offer write API the product pages
 * call, so the create/edit/delete/publish flows can be tested while the real
 * backend has no such routes yet.
 *
 * Usage:
 *   npm run mock:vendor                                  # http://localhost:8081
 *   VITE_MOCK_VENDOR_OFFERS=true npm run dev             # Vite proxies /api/vendor/offers here
 *
 * Every other request keeps going to the real backend through the normal /api
 * proxy (VITE_PROXY_TARGET, default http://localhost:8080).
 *
 * Routes (no /api prefix; Vite strips it):
 *   GET    /vendor/offers?store_id=&limit=&cursor=
 *   POST   /vendor/offers
 *   GET    /vendor/offers/{id}
 *   PATCH  /vendor/offers/{id}          (PUT is accepted too)
 *   DELETE /vendor/offers/{id}
 *   PATCH  /vendor/offers/{id}/status   { "is_active": boolean }
 *   GET    /health
 */
import { createServer } from 'node:http'
import { randomUUID } from 'node:crypto'

const PORT = Number(process.env.MOCK_PORT ?? 8081)
const HOST = process.env.MOCK_HOST ?? '0.0.0.0'

const offers = new Map()

function seedOffer(overrides) {
  const id = randomUUID()
  offers.set(id, {
    id,
    store_id: 'preview-store-1',
    title: 'بستهٔ غافلگیری نانوایی',
    description: 'نان و شیرینی تازهٔ امروز',
    category_name: 'نانوایی',
    original_price: 120000,
    price: 45000,
    quantity_available: 4,
    quantity_total: 6,
    pickup_start: '2026-11-26T14:30:00Z',
    pickup_end: '2026-11-26T15:30:00Z',
    cancellation_deadline: '2026-11-26T12:30:00Z',
    allergens: ['gluten'],
    allergens_declared: true,
    image_url: null,
    image_urls: [],
    status: 'active',
    is_active: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    ...overrides,
  })
}

seedOffer({})
seedOffer({
  title: 'بستهٔ پیش‌نویس عصرانه',
  price: 30000,
  original_price: 90000,
  quantity_available: 5,
  quantity_total: 5,
  status: 'draft',
  is_active: false,
})

function send(res, status, body) {
  const payload = body === undefined ? '' : JSON.stringify(body)
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
    'Cache-Control': 'no-store',
    ...(payload ? { 'Content-Length': Buffer.byteLength(payload) } : {}),
  })
  res.end(payload)
}

function badRequest(res, field, message) {
  send(res, 400, {
    error: {
      code: 'validation_error',
      message,
      details: [{ field, message }],
    },
  })
}

async function readJson(req) {
  let raw = ''
  for await (const chunk of req) raw += chunk
  if (!raw.trim()) return {}
  try {
    return JSON.parse(raw)
  } catch {
    return null
  }
}

function validate(body) {
  if (!body.title || typeof body.title !== 'string') return ['title', 'نام محصول الزامی است.']
  if (!body.store_id) return ['store_id', 'فروشگاه الزامی است.']
  for (const field of ['price', 'original_price']) {
    if (!Number.isFinite(body[field]) || body[field] < 0) return [field, 'قیمت معتبر نیست.']
  }
  for (const field of ['pickup_start', 'pickup_end']) {
    if (!body[field] || Number.isNaN(Date.parse(body[field])))
      return [field, 'زمان تحویل معتبر نیست.']
  }
  if (Number.isFinite(body.price) && Number.isFinite(body.original_price) && body.price > body.original_price)
    return ['price', 'قیمت پس از تخفیف نمی‌تواند بیشتر از قیمت اصلی باشد.']
  return null
}

function quantity(body, fallback) {
  const value = body.quantity_total ?? body.quantity_available
  if (value === undefined) return fallback
  return Math.max(0, Math.trunc(Number(value)))
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`)
  const { pathname, searchParams } = url

  if (req.method === 'OPTIONS') return send(res, 204)
  if (pathname === '/health') return send(res, 200, { status: 'ok', mode: 'mock-vendor-offers' })

  if (pathname === '/vendor/offers' && req.method === 'GET') {
    const storeId = searchParams.get('store_id')
    const items = [...offers.values()].filter((offer) => !storeId || offer.store_id === storeId)
    return send(res, 200, { items, has_more: false, next_cursor: null })
  }

  if (pathname === '/vendor/offers' && req.method === 'POST') {
    const body = await readJson(req)
    if (body === null) return badRequest(res, 'body', 'بدنهٔ درخواست JSON معتبر نیست.')
    const invalid = validate(body)
    if (invalid) return badRequest(res, invalid[0], invalid[1])

    const total = quantity(body, 1)
    const id = randomUUID()
    const offer = {
      id,
      store_id: body.store_id,
      title: body.title,
      description: body.description ?? '',
      category_name: body.category_name ?? null,
      original_price: body.original_price,
      price: body.price,
      quantity_total: total,
      quantity_available: Math.max(0, body.quantity_available ?? total),
      pickup_start: body.pickup_start,
      pickup_end: body.pickup_end,
      cancellation_deadline: body.cancellation_deadline ?? null,
      allergens: Array.isArray(body.allergens) ? body.allergens : [],
      allergens_declared: body.allergens_declared ?? null,
      image_url: body.image_url ?? null,
      image_urls: Array.isArray(body.image_urls) ? body.image_urls : [],
      status: body.status ?? (body.is_active ? 'active' : 'draft'),
      is_active: Boolean(body.is_active),
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }
    offers.set(id, offer)
    return send(res, 201, offer)
  }

  const match = pathname.match(/^\/vendor\/offers\/([^/]+)(\/status)?$/)
  if (match) {
    const [, rawId, statusSuffix] = match
    const id = decodeURIComponent(rawId)
    const offer = offers.get(id)
    if (!offer) {
      return send(res, 404, { error: { code: 'not_found', message: 'محصول پیدا نشد.' } })
    }

    if (statusSuffix) {
      if (req.method !== 'PATCH' && req.method !== 'PUT') return send(res, 405, {})
      const body = await readJson(req)
      if (body === null || typeof body.is_active !== 'boolean') {
        return badRequest(res, 'is_active', 'وضعیت انتشار معتبر نیست.')
      }
      offer.is_active = body.is_active
      offer.status = body.is_active
        ? 'active'
        : offer.status === 'draft'
          ? 'draft'
          : 'inactive'
      offer.updated_at = new Date().toISOString()
      return send(res, 200, offer)
    }

    if (req.method === 'GET') return send(res, 200, offer)

    if (req.method === 'PATCH' || req.method === 'PUT') {
      const body = await readJson(req)
      if (body === null) return badRequest(res, 'body', 'بدنهٔ درخواست JSON معتبر نیست.')
      const merged = { ...offer, ...body, id: offer.id }
      const invalid = validate(merged)
      if (invalid) return badRequest(res, invalid[0], invalid[1])

      const total = quantity(body, offer.quantity_total)
      const reserved = Math.max(0, offer.quantity_total - offer.quantity_available)
      offers.set(id, {
        ...merged,
        quantity_total: total,
        quantity_available: Math.max(0, total - reserved),
        status: merged.is_active ? 'active' : (body.status ?? offer.status),
        updated_at: new Date().toISOString(),
      })
      return send(res, 200, offers.get(id))
    }

    if (req.method === 'DELETE') {
      offers.delete(id)
      return send(res, 204)
    }

    return send(res, 405, {})
  }

  return send(res, 404, {
    error: { code: 'not_found', message: `مسیر ${req.method} ${pathname} در mock وجود ندارد.` },
  })
})

server.listen(PORT, HOST, () => {
  console.log(`mock vendor offers API listening on http://${HOST}:${PORT}`)
  console.log(`offers in memory: ${offers.size}`)
})
