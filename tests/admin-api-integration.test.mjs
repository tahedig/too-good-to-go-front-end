import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { createServer } from 'vite'

let vite
let adminManagedStoresApi
let adminOffersOrdersApi
let adminCustomersApi
let adminFinanceApi
let adminSupportSettingsApi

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
  ;({ adminManagedStoresApi } = await vite.ssrLoadModule(
    '/src/features/admin/api/adminManagedStoresApi.ts',
  ))
  ;({ adminOffersOrdersApi } = await vite.ssrLoadModule(
    '/src/features/admin/api/adminOffersOrdersApi.ts',
  ))
  ;({ adminCustomersApi } = await vite.ssrLoadModule(
    '/src/features/admin/api/adminCustomersApi.ts',
  ))
  ;({ adminFinanceApi } = await vite.ssrLoadModule('/src/features/admin/api/adminFinanceApi.ts'))
  ;({ adminSupportSettingsApi } = await vite.ssrLoadModule(
    '/src/features/admin/api/adminSupportSettingsApi.ts',
  ))
})

after(async () => {
  await vite?.close()
  delete globalThis.localStorage
})

test('status toggle endpoints send only { is_active } body', async (t) => {
  const bodies = []
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    bodies.push({ url, body: JSON.parse(init.body) })
    if (String(url).includes('/stores/')) {
      return Response.json({
        id: 's-1',
        name: 'نان',
        owner_name: 'آیدا',
        category: 'نانوایی',
        category_name: 'نانوایی',
        phone: '0912',
        biography: '',
        pickup_instructions: '',
        city: 'تهران',
        address_line: 'تهران',
        location: { latitude: 0, longitude: 0, city: 'تهران', address_line: 'تهران' },
        status: 'inactive',
        is_active: false,
        vendor_status: 'approved',
        approval_status: 'approved',
        accepts_orders: false,
        active_products_count: 0,
        rating_avg: 0,
        rating_count: 0,
        trust_score: 0,
        meals_saved: 0,
        working_hours: [],
        images: [],
        created_at: '2026-10-01',
        updated_at: '2026-10-01',
      })
    }
    return Response.json({ id: 'of-1', title: 'بسته', price: 40000, is_active: true })
  })

  await adminManagedStoresApi.updateStatus('s-1', false)
  await adminOffersOrdersApi.updateOfferStatus('of-1', true)

  assert.deepEqual(bodies[0].body, { is_active: false })
  assert.deepEqual(bodies[1].body, { is_active: true })
})

test('adminOffersOrdersApi & adminCustomersApi map responses and query params', async (t) => {
  const calls = []
  t.mock.method(globalThis, 'fetch', async (url) => {
    const parsed = new URL(url, 'http://test.invalid')
    calls.push(parsed.pathname + parsed.search)
    if (parsed.pathname === '/api/admin/offers') {
      return Response.json({
        items: [{ id: 'of-1', title: 'بسته', price: 40000, is_active: true, quantity_available: 3 }],
        total: 1,
        page: 1,
        limit: 20,
        summary: { active_offers: 1, available_packs: 3, reserved_packs: 2 },
      })
    }
    if (parsed.pathname === '/api/admin/orders') {
      return Response.json({
        items: [{ id: 'ord-1', customer_name: 'نگار', store_name: 'نان', quantity: 2, total_amount: 80000, status: 'paid', created_at: '2026-10-19' }],
        total: 1,
        page: 1,
        limit: 20,
        summary: { active_reservations: 1, reserved_packs: 2, total_value: 80000, delivered_today: 0 },
      })
    }
    if (parsed.pathname === '/api/admin/orders/ord-1') {
      return Response.json({
        id: 'ord-1',
        status: 'paid',
        offer_id: 'of-1',
        offer_title: 'بسته',
        quantity: 2,
        store_id: 's-1',
        store_name: 'نان',
        vendor_id: 'v-1',
        vendor_name: 'نان',
        vendor_owner_name: 'آیدا',
        items: [{ offer_id: 'of-1', title: 'بسته', quantity: 2, unit_price: 40000, unit_original_price: 100000 }],
        unit_price: 40000,
        original_total: 200000,
        final_total: 80000,
        payment_status: 'paid',
        delivery_status: 'pending',
        cancel_deadline: '16:00',
        customer_id: 'c-1',
        created_at: '2026-10-19',
      })
    }
    if (parsed.pathname === '/api/admin/customers') {
      return Response.json({
        items: [{ id: 'c-1', name: 'نگار', phone: '0935', status: 'active', is_active: true, active_reservations_count: 1, reservation_value: 80000, registered_at: '2026-10-15' }],
        total: 1,
        page: 1,
        limit: 20,
        summary: { total: 1, active: 1, suspended: 0 },
      })
    }
    if (parsed.pathname === '/api/admin/customers/c-1') {
      return Response.json({ id: 'c-1', name: 'نگار', phone: '0935', status: 'active', registered_at: '2026-10-15', order_count: 3, total_spent: 120000 })
    }
    if (parsed.pathname === '/api/admin/customers/c-1/orders') {
      return Response.json({ items: [], total: 0, page: 1, limit: 20, summary: {} })
    }
    throw new Error(`unexpected ${parsed.pathname}`)
  })

  const offers = await adminOffersOrdersApi.listOffers({ search: 'نان', status: 'active' })
  assert.equal(offers.summary.activeOffers, 1)
  const orders = await adminOffersOrdersApi.listOrders({ status: 'paid' })
  assert.equal(orders.summary.totalValue, 80000)
  const orderDetail = await adminOffersOrdersApi.getOrder('ord-1')
  assert.equal(orderDetail.finalTotal, 80000)

  const customers = await adminCustomersApi.listCustomers({ status: 'active' })
  assert.equal(customers.items[0].name, 'نگار')
  const customer = await adminCustomersApi.getCustomer('c-1')
  assert.equal(customer.totalSpent, 120000)
  const custOrders = await adminCustomersApi.getCustomerOrders('c-1')
  assert.equal(custOrders.total, 0)

  assert.equal(calls.length, 6)
})

test('adminFinanceApi handles plan field differences and settlement actions', async (t) => {
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    const parsed = new URL(url, 'http://test.invalid')
    if (parsed.pathname === '/api/admin/finance/plans' && (!init?.method || init.method === 'GET')) {
      return Response.json({
        items: [
          {
            id: 'p-1',
            code: 'pro',
            name_fa: 'حرفه‌ای',
            description: 'توضیح',
            monthly_price: 490000,
            commission_rate: 10,
            max_active_offers: 25,
            is_active: true,
          },
        ],
      })
    }
    if (parsed.pathname === '/api/admin/finance/plans' && init?.method === 'POST') {
      const body = JSON.parse(init.body)
      assert.equal(body.commission_percent, 12)
      assert.equal(body.max_products, 15)
      return Response.json({
        id: 'p-2',
        name: body.name,
        monthly_price: body.monthly_price,
        commission_percent: body.commission_percent,
        max_products: body.max_products,
      })
    }
    if (parsed.pathname === '/api/admin/finance/settlements/set-1/reject') {
      assert.deepEqual(JSON.parse(init.body), { reason: 'شبا نامعتبر' })
      return Response.json({ id: 'set-1', status: 'rejected', rejection_reason: 'شبا نامعتبر' })
    }
    if (parsed.pathname === '/api/admin/finance/settlements/set-1/complete') {
      assert.deepEqual(JSON.parse(init.body), { reference_code: 'REF-99' })
      return Response.json({ id: 'set-1', status: 'completed', bank_reference: 'REF-99' })
    }
    throw new Error(`unexpected ${parsed.pathname}`)
  })

  const plans = await adminFinanceApi.listPlans()
  assert.equal(plans[0].name, 'حرفه‌ای')
  assert.equal(plans[0].commissionPercent, 10)
  assert.equal(plans[0].maxProducts, 25)

  const created = await adminFinanceApi.createPlan({
    name: 'جدید',
    monthly_price: 200000,
    commission_percent: 12,
    max_products: 15,
  })
  assert.equal(created.commissionPercent, 12)
  assert.equal(created.maxProducts, 15)

  const rejected = await adminFinanceApi.rejectSettlement('set-1', 'شبا نامعتبر')
  assert.equal(rejected.status, 'rejected')
  const completed = await adminFinanceApi.completeSettlement('set-1', 'REF-99')
  assert.equal(completed.status, 'completed')
})

test('adminSupportSettingsApi calls tickets, settings, and activity endpoints', async (t) => {
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    const parsed = new URL(url, 'http://test.invalid')
    if (parsed.pathname === '/api/admin/support/tickets') {
      return Response.json({
        items: [{ id: 'tk-1', user_name: 'آیدا', subject: 'کمک', body: 'متن', status: 'open', created_at: '2026-10-19' }],
        total: 1,
      })
    }
    if (parsed.pathname === '/api/admin/support/tickets/tk-1/reply') {
      assert.deepEqual(JSON.parse(init.body), { status: 'resolved', reply: 'انجام شد' })
      return Response.json({ id: 'tk-1', user_name: 'آیدا', subject: 'کمک', body: 'متن', status: 'resolved' })
    }
    if (parsed.pathname === '/api/admin/settings') {
      return Response.json({ support_phone: '0218800', cancel_window_hours: 2, maintenance_mode: false })
    }
    if (parsed.pathname === '/api/admin/activity') {
      return Response.json({ items: [{ id: 'act-1', admin_name: 'مدیر', action: 'approve', entity_type: 'vendor', entity_id: 'v-1' }], total: 1 })
    }
    throw new Error(`unexpected ${parsed.pathname}`)
  })

  const tickets = await adminSupportSettingsApi.listTickets({ status: 'open' })
  assert.equal(tickets.items[0].subject, 'کمک')
  const replied = await adminSupportSettingsApi.replyTicket('tk-1', { status: 'resolved', reply: 'انجام شد' })
  assert.equal(replied.status, 'resolved')
  const settings = await adminSupportSettingsApi.getSettings()
  assert.equal(settings.supportPhone, '0218800')
  const activity = await adminSupportSettingsApi.listActivity()
  assert.equal(activity.items[0].action, 'approve')
})
