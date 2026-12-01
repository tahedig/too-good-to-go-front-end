import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import { after, before, test } from 'node:test'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { createServer } from 'vite'

let vite
let httpVendorApprovalApi
let adminManagedStoresApi
let describeError
let ApiError
let VendorListPage
let VendorReviewPage
let ManagedStoresPage
let StoreDetailsPage

before(async () => {
  process.env.VITE_API_BASE_URL = '/api'
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: (key) => (key === 'access_token' ? 'admin-token' : null) },
  })
  vite = await createServer({
    server: { middlewareMode: true, watch: null, hmr: false },
    ssr: { external: ['react', 'react-dom', 'react-router-dom', 'lucide-react'] },
  })
  ;({ httpVendorApprovalApi } = await vite.ssrLoadModule(
    '/src/features/vendor-approval/api/httpVendorApprovalApi.ts',
  ))
  ;({ adminManagedStoresApi } = await vite.ssrLoadModule(
    '/src/features/admin/api/adminManagedStoresApi.ts',
  ))
  ;({ describeError } = await vite.ssrLoadModule('/src/features/vendor-approval/errors.ts'))
  ;({ ApiError } = await vite.ssrLoadModule('/src/lib/api/client.ts'))
  ;({ default: VendorListPage } = await vite.ssrLoadModule('/src/pages/admin/VendorListPage.tsx'))
  ;({ default: VendorReviewPage } = await vite.ssrLoadModule(
    '/src/pages/admin/VendorReviewPage.tsx',
  ))
  ;({ default: ManagedStoresPage } = await vite.ssrLoadModule(
    '/src/pages/admin/ManagedStoresPage.tsx',
  ))
  ;({ default: StoreDetailsPage } = await vite.ssrLoadModule(
    '/src/pages/admin/StoreDetailsPage.tsx',
  ))
})

test('adminManagedStoresApi calls the supplied list, detail, and update routes', async (t) => {
  const calls = []
  const store = {
    id: 'store-1',
    name: 'نان صبحگاهی',
    owner_name: 'آیدا کریمی',
    category: 'نانوایی',
    category_name: 'نانوایی',
    phone: '+989121111111',
    biography: 'نان روز',
    pickup_instructions: 'از صندوق تحویل بگیرید',
    city: 'تهران',
    address_line: 'خیابان شریعتی، پلاک ۲۴',
    location: { latitude: 35.7, longitude: 51.4, city: 'تهران', address_line: 'شریعتی' },
    image_url: null,
    status: 'approved',
    is_active: true,
    vendor_status: 'approved',
    approval_status: 'approved',
    accepts_orders: true,
    active_products_count: 3,
    rating_avg: 4.8,
    rating_count: 10,
    trust_score: 90,
    meals_saved: 20,
    working_hours: [],
    images: [],
    created_at: '2026-10-19T08:30:00Z',
    updated_at: '2026-10-20T08:30:00Z',
  }

  t.mock.method(globalThis, 'fetch', async (url, init) => {
    const parsed = new URL(url, 'http://test.invalid')
    calls.push({
      method: init?.method ?? 'GET',
      path: parsed.pathname + parsed.search,
      body: init?.body ? JSON.parse(init.body) : null,
    })
    if (parsed.pathname === '/api/admin/stores' && !parsed.searchParams.has('cursor')) {
      return Response.json({ items: [store], total: 21, has_more: true, next_cursor: 'next-1' })
    }
    if (parsed.pathname === '/api/admin/stores' && parsed.searchParams.get('cursor') === 'next-1') {
      return Response.json({ items: [store], total: 21, has_more: false, next_cursor: null })
    }
    if (parsed.pathname === '/api/admin/stores/store-1') return Response.json(store)
    throw new Error(`unexpected ${parsed.pathname}`)
  })

  const list = await adminManagedStoresApi.list({
    statuses: ['approved'],
    search: 'نان',
    page: 2,
    pageSize: 20,
  })
  assert.equal(list.items[0].storeName, 'نان صبحگاهی')
  assert.equal(list.items[0].address, 'خیابان شریعتی، پلاک ۲۴')

  const detail = await adminManagedStoresApi.get('store-1')
  assert.equal(detail.status, 'approved')

  const updated = await adminManagedStoresApi.update('store-1', { accepts_orders: false })
  assert.equal(updated.id, 'store-1')

  assert.deepEqual(
    calls.map((call) => `${call.method} ${call.path}`),
    [
      'GET /api/admin/stores?limit=20&search=%D9%86%D8%A7%D9%86&status=approved',
      'GET /api/admin/stores?limit=20&search=%D9%86%D8%A7%D9%86&status=approved&cursor=next-1',
      'GET /api/admin/stores/store-1',
      'PATCH /api/admin/stores/store-1',
    ],
  )
  assert.deepEqual(calls.at(-1).body, { accepts_orders: false })
})

after(async () => {
  await vite?.close()
  delete globalThis.localStorage
})

test('httpVendorApprovalApi calls /admin/vendors endpoints and maps DTOs + field errors', async (t) => {
  const calls = []
  const sampleVendorDto = {
    id: 'v-1',
    store_name: 'نان صبحگاهی',
    owner_name: 'آیدا کریمی',
    category: 'نانوایی',
    address: 'خیابان شریعتی، پلاک ۲۴',
    phone: '+989121111111',
    email: null,
    description: 'نان روز',
    image_url: null,
    submitted_at: '2026-10-19T08:30:00Z',
    status: 'pending',
    status_updated_at: null,
    decision: null,
  }

  t.mock.method(globalThis, 'fetch', async (url, init) => {
    const parsed = new URL(url, 'http://test.invalid')
    calls.push({
      method: init?.method ?? 'GET',
      path: parsed.pathname + parsed.search,
      body: init?.body ? JSON.parse(init.body) : null,
    })

    if (parsed.pathname === '/api/admin/vendors') {
      return Response.json({
        items: [sampleVendorDto],
        total: 1,
        page: 1,
        page_size: 20,
        counts: { pending: 1, approved: 2, rejected: 0, suspended: 0 },
      })
    }
    if (parsed.pathname === '/api/admin/vendors/v-1') {
      return Response.json(sampleVendorDto)
    }
    if (parsed.pathname === '/api/admin/vendors/v-1/approve') {
      return Response.json({ ...sampleVendorDto, status: 'approved' })
    }
    if (parsed.pathname === '/api/admin/vendors/v-1/reject') {
      return Response.json(
        {
          error: {
            message: 'دلیل نامعتبر',
            details: [{ field: 'reason_code', message: 'دلیل را انتخاب کنید.' }],
          },
        },
        { status: 422 },
      )
    }
    if (parsed.pathname === '/api/admin/vendors/v-1/suspend') {
      return Response.json({ ...sampleVendorDto, status: 'suspended' })
    }
    if (parsed.pathname === '/api/admin/vendors/v-1/reactivate') {
      return Response.json({ ...sampleVendorDto, status: 'approved' })
    }
    throw new Error(`unexpected ${parsed.pathname}`)
  })

  const list = await httpVendorApprovalApi.list({ statuses: ['pending'], search: 'نان', page: 1 })
  assert.equal(list.items[0].storeName, 'نان صبحگاهی')
  assert.equal(list.counts.approved, 2)

  const detail = await httpVendorApprovalApi.get('v-1')
  assert.equal(detail.ownerName, 'آیدا کریمی')

  const approved = await httpVendorApprovalApi.approve('v-1')
  assert.equal(approved.status, 'approved')

  await assert.rejects(
    httpVendorApprovalApi.reject('v-1', {
      reasonCode: '',
      message: 'متن کافی برای رد درخواست فروشگاه.',
    }),
    (err) => {
      assert.ok(err instanceof ApiError)
      assert.equal(err.status, 422)
      assert.deepEqual(err.fieldErrors.reasonCode, ['دلیل را انتخاب کنید.'])
      return true
    },
  )

  await httpVendorApprovalApi.suspend('v-1', {
    reasonCode: 'customer_complaints',
    message: 'به دلیل شکایات متعدد فروشگاه موقتاً تعلیق شد.',
  })
  await httpVendorApprovalApi.reactivate('v-1')

  assert.deepEqual(
    calls.map((c) => `${c.method} ${c.path}`),
    [
      'GET /api/admin/vendors?page=1&page_size=20&status=pending&search=%D9%86%D8%A7%D9%86',
      'GET /api/admin/vendors/v-1',
      'POST /api/admin/vendors/v-1/approve',
      'POST /api/admin/vendors/v-1/reject',
      'POST /api/admin/vendors/v-1/suspend',
      'POST /api/admin/vendors/v-1/reactivate',
    ],
  )
})

test('describeError distinguishes 401, 403, and 404 for admin panel redirects', () => {
  const err401 = describeError(new ApiError('unauthorized', 401), 'fallback')
  assert.equal(err401.unauthorized, true)
  assert.equal(err401.forbidden, false)

  const err403 = describeError(new ApiError('forbidden', 403), 'fallback')
  assert.equal(err403.unauthorized, false)
  assert.equal(err403.forbidden, true)

  const err404 = describeError(new ApiError('not found', 404), 'fallback')
  assert.equal(err404.notFound, true)
})

test('Admin router wires store-requests and stores to their dedicated pages', async () => {
  const routerSource = await fs.readFile(new URL('../src/app/router.tsx', import.meta.url), 'utf8')
  const adminStart = routerSource.indexOf("path: '/admin',")
  assert.ok(adminStart >= 0, 'admin route must exist')
  const adminSource = routerSource.slice(adminStart)

  assert.match(adminSource, /path:\s*'store-requests'[\s\S]*VendorListPage/)
  assert.match(adminSource, /path:\s*'store-requests\/:vendorId'[\s\S]*VendorReviewPage/)
  assert.match(adminSource, /path:\s*'stores'[\s\S]*ManagedStoresPage/)
  assert.match(adminSource, /path:\s*'stores\/:vendorId'[\s\S]*StoreDetailsPage/)
  assert.doesNotMatch(adminSource, /VendorComingSoonPage/)

  const requestsHtml = renderToStaticMarkup(
    React.createElement(
      MemoryRouter,
      { initialEntries: ['/admin/store-requests'] },
      React.createElement(VendorListPage, { mode: 'requests' }),
    ),
  )
  assert.match(requestsHtml, /درخواست‌های فروشگاه|جست‌وجوی فروشگاه/)

  const storesHtml = renderToStaticMarkup(
    React.createElement(
      MemoryRouter,
      { initialEntries: ['/admin/stores'] },
      React.createElement(ManagedStoresPage),
    ),
  )
  assert.match(storesHtml, /جست‌وجوی فروشگاه/)

  const reviewHtml = renderToStaticMarkup(
    React.createElement(
      MemoryRouter,
      { initialEntries: ['/admin/stores/v-1'] },
      React.createElement(StoreDetailsPage),
    ),
  )
  assert.match(reviewHtml, /در حال بارگذاری/)
})

test('adminManagedStoresApi calls status, subscription, orders, and offers endpoints', async (t) => {
  const calls = []
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    const parsed = new URL(url, 'http://test.invalid')
    calls.push(`${init?.method ?? 'GET'} ${parsed.pathname}`)
    if (parsed.pathname === '/api/admin/stores/s-1/status') {
      return Response.json({ id: 's-1', name: 'نان', owner_name: 'آیدا', category: 'نانوایی', category_name: 'نانوایی', phone: '0912', biography: '', pickup_instructions: '', city: 'تهران', address_line: 'تهران', location: { latitude: 0, longitude: 0, city: 'تهران', address_line: 'تهران' }, status: 'inactive', is_active: false, vendor_status: 'approved', approval_status: 'approved', accepts_orders: false, active_products_count: 0, rating_avg: 0, rating_count: 0, trust_score: 0, meals_saved: 0, working_hours: [], images: [], created_at: '2026-10-01', updated_at: '2026-10-01' })
    }
    if (parsed.pathname === '/api/admin/stores/s-1/subscription') {
      return Response.json({ plan_name: 'حرفه‌ای', commission_rate: 12 })
    }
    if (parsed.pathname === '/api/admin/stores/s-1/orders') {
      return Response.json({ items: [{ id: 'o-1', customer_name: 'لیلا', quantity: 1, total_amount: 40000, status: 'paid', created_at: '2026-10-01' }] })
    }
    if (parsed.pathname === '/api/admin/stores/s-1/offers') {
      return Response.json({ items: [{ id: 'of-1', title: 'بسته', price: 40000, quantity_available: 2, is_active: true }] })
    }
    if (parsed.pathname === '/api/admin/offers/of-1') {
      return Response.json({ id: 'of-1', title: 'بسته', price: 40000, quantity_available: 2, is_active: true })
    }
    if (parsed.pathname === '/api/admin/offers/of-1/status') {
      return Response.json({ id: 'of-1', title: 'بسته', price: 40000, quantity_available: 2, is_active: false })
    }
    throw new Error(`unexpected ${parsed.pathname}`)
  })

  const toggled = await adminManagedStoresApi.updateStatus('s-1', false)
  assert.equal(toggled.isActive, false)
  const sub = await adminManagedStoresApi.getSubscription('s-1')
  assert.equal(sub.planName, 'حرفه‌ای')
  const orders = await adminManagedStoresApi.getOrders('s-1')
  assert.equal(orders[0].customerName, 'لیلا')
  const offers = await adminManagedStoresApi.getOffers('s-1')
  assert.equal(offers[0].title, 'بسته')
  const offer = await adminManagedStoresApi.getOffer('of-1')
  assert.equal(offer.id, 'of-1')
  const updatedOffer = await adminManagedStoresApi.updateOfferStatus('of-1', false)
  assert.equal(updatedOffer.isActive, false)

  assert.deepEqual(calls, [
    'PATCH /api/admin/stores/s-1/status',
    'GET /api/admin/stores/s-1/subscription',
    'GET /api/admin/stores/s-1/orders',
    'GET /api/admin/stores/s-1/offers',
    'GET /api/admin/offers/of-1',
    'PATCH /api/admin/offers/of-1/status',
  ])
})
