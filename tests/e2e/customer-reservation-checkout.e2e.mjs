import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { test } from 'node:test'

const BASE_URL = (process.env.E2E_API_BASE_URL ?? 'http://localhost:8080').replace(/\/$/, '')
const VENDOR_PHONE = process.env.E2E_VENDOR_PHONE ?? '+989000000002'
const CUSTOMER_PHONE = process.env.E2E_CUSTOMER_PHONE ?? '+989000000004'
const OTHER_CUSTOMER_PHONE = process.env.E2E_OTHER_CUSTOMER_PHONE ?? '+989000000005'

const OFFER_ORIGINAL_PRICE = 120000
const OFFER_PRICE = 45000
const OFFER_STOCK = 5
const OFFER_MAX_PER_USER = 5
const RESERVED_QUANTITY = 2

async function request(path, { method = 'GET', token, body, headers: extraHeaders } = {}) {
  const headers = { Accept: 'application/json', ...extraHeaders }
  if (token) headers.Authorization = `Bearer ${token}`
  if (body !== undefined) headers['Content-Type'] = 'application/json'

  const response = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  })

  const text = response.status === 204 ? '' : await response.text()
  let data = null
  if (text.trim()) {
    try {
      data = JSON.parse(text)
    } catch {
      data = text
    }
  }
  return { status: response.status, data, headers: response.headers }
}

function previewBody(data, limit = 160) {
  const text = typeof data === 'string' ? data : JSON.stringify(data)
  const compact = (text ?? '').replace(/\s+/g, ' ').trim() || '(empty body)'
  return compact.length > limit ? `${compact.slice(0, limit)}…` : compact
}

const HEALTH_CHECKS = [
  'The E2E suites call the Go API directly, so the API has to own this address:',
  '  1. What listens there:   sudo ss -ltnp | grep :{port}    (or: sudo lsof -i :{port})',
  '  2. Containers there:     docker ps --filter publish={port}',
  '  3. Start the backend:    docker compose up -d --build    (then: --profile seed run --rm seed)',
  '  4. Re-check by hand:     curl -i {base}/health           must be 200 JSON',
  '  5. API elsewhere?        E2E_API_BASE_URL=http://localhost:<port> npm run test:e2e:customer-checkout',
  '',
  'A failure on this step is an environment/port problem, not an application bug.',
]

function healthChecks(port) {
  return HEALTH_CHECKS.map((line) => line.replaceAll('{port}', port).replaceAll('{base}', BASE_URL))
}

/**
 * Fails with an actionable message when something other than the Go API answers on the port.
 * Redirects are not followed so a TLS proxy is reported instead of the 404 behind it.
 */
async function assertBackendHealthy() {
  const port = new URL(BASE_URL).port || (BASE_URL.startsWith('https') ? '443' : '80')

  let response
  try {
    response = await fetch(`${BASE_URL}/health`, {
      redirect: 'manual',
      headers: { Accept: 'application/json' },
    })
  } catch (error) {
    const cause = error?.cause?.code ?? error?.cause?.message ?? error?.message ?? 'unknown error'
    assert.fail(
      [
        `Backend unreachable: GET ${BASE_URL}/health failed before any HTTP response (${cause}).`,
        '',
        'Nothing is accepting connections there, so the API is not running on this port:',
        '  docker compose ps        # the "api" container must be running, not exited',
        '  docker compose up -d     # db + migrate + redis + api (seed is a separate profile)',
        ...healthChecks(port),
      ].join('\n'),
    )
  }

  const contentType = response.headers.get('content-type') ?? 'unknown content type'

  if (response.status === 200 && contentType.includes('json')) {
    const body = await response.json().catch(() => null)
    if (body && typeof body.status === 'string') return
  }

  const text = await response.text().catch(() => '')
  const lines = [
    `Backend health check failed: GET ${BASE_URL}/health returned ${response.status}, expected 200 with JSON.`,
    `Response: ${previewBody(text)} (${contentType})`,
  ]

  if (response.status >= 300 && response.status < 400) {
    const location = response.headers.get('location') ?? '(no Location header)'
    lines.push(
      '',
      `This address is not the API: it redirects to ${location}.`,
      'A proxy or TLS terminator sits in front of something else here.',
      'Note: Node follows redirects by default, so a plain request (or the vendor suite) can report a',
      '404 from the redirect target instead of the 301 you see with `curl -i`.',
    )
  } else if (/<html|<!doctype|<div id=/i.test(text)) {
    lines.push(
      '',
      'That response is an HTML page, so a web server (frontend container, dev server, bare nginx)',
      'answers here instead of the Go API.',
    )
  } else if (response.status === 503) {
    lines.push('', 'The API is reachable but a dependency is unhealthy (see the response checks).')
  } else if (response.status === 401 || response.status === 403) {
    lines.push('', 'Something in front of the API is asking for its own credentials.')
  }

  lines.push('', ...healthChecks(port))
  assert.fail(lines.join('\n'))
}

async function loginWithOtp(phone) {
  const otpReq = await request('/auth/otp/request', {
    method: 'POST',
    body: { phone },
  })
  assert.equal(
    otpReq.status,
    200,
    `OTP request failed for ${phone}: ${JSON.stringify(otpReq.data)}`,
  )
  assert.ok(
    otpReq.data?.debug_code,
    `OTP debug_code missing for ${phone}. Ensure the backend runs with OTP_EXPOSE_CODE=true.`,
  )

  const verify = await request('/auth/otp/verify', {
    method: 'POST',
    body: { phone, code: otpReq.data.debug_code },
  })
  assert.equal(verify.status, 200, `OTP verify failed for ${phone}: ${JSON.stringify(verify.data)}`)
  assert.equal(verify.data?.verified, true, `OTP verify did not confirm ${phone}`)
  assert.ok(verify.data?.access_token, `Missing access_token for ${phone}`)
  return { token: verify.data.access_token, user: verify.data.user }
}

function futurePickupWindow() {
  const start = new Date(Date.now() + 2 * 60 * 60 * 1000)
  start.setSeconds(0, 0)
  const end = new Date(start.getTime() + 2 * 60 * 60 * 1000)
  const cancellation = new Date(start.getTime() - 30 * 60 * 1000)
  return {
    pickup_start: start.toISOString(),
    pickup_end: end.toISOString(),
    cancellation_deadline: cancellation.toISOString(),
  }
}

function hasFieldError(data, field) {
  const details = data?.error?.details
  if (!Array.isArray(details)) return false
  return details.some((detail) => detail?.field === field)
}

/** Browses the public store catalogue the way the customer store page does. */
async function listAllPublicStoreOffers(storeId) {
  const offers = new Map()
  let cursor = null
  const seenCursors = new Set()

  while (true) {
    const query = new URLSearchParams({ limit: '50' })
    if (cursor) query.set('cursor', cursor)
    const res = await request(`/stores/${encodeURIComponent(storeId)}/offers?${query}`)
    assert.equal(res.status, 200, `Public store offers failed: ${JSON.stringify(res.data)}`)
    for (const item of res.data?.items ?? []) {
      offers.set(item.id, item)
    }
    if (!res.data?.has_more || !res.data?.next_cursor || seenCursors.has(res.data.next_cursor)) {
      break
    }
    seenCursors.add(res.data.next_cursor)
    cursor = res.data.next_cursor
  }

  return offers
}

/** Reads the whole order history of one customer, newest first. */
async function listAllOrders(token, group) {
  const orders = []
  let cursor = null
  const seenCursors = new Set()

  for (let page = 0; page < 20; page += 1) {
    const query = new URLSearchParams({ group, limit: '50' })
    if (cursor) query.set('cursor', cursor)
    const res = await request(`/orders?${query}`, { token })
    assert.equal(res.status, 200, `GET /orders failed: ${JSON.stringify(res.data)}`)
    assert.ok(Array.isArray(res.data?.orders), 'GET /orders must return an orders array')
    orders.push(...res.data.orders)
    if (!res.data.next_cursor || seenCursors.has(res.data.next_cursor)) break
    seenCursors.add(res.data.next_cursor)
    cursor = res.data.next_cursor
  }

  return orders
}

async function offerStock(offerId) {
  const res = await request(`/offers/${encodeURIComponent(offerId)}`)
  assert.equal(res.status, 200, `GET /offers/:id failed: ${JSON.stringify(res.data)}`)
  return res.data.quantity_available
}

test('E2E: customer reservation and checkout flow', async () => {
  // 1. Backend health check
  await assertBackendHealthy()

  // 2. Authenticate the selling vendor, the customer, and a second customer
  const vendor = await loginWithOtp(VENDOR_PHONE)
  const customer = await loginWithOtp(CUSTOMER_PHONE)
  const otherCustomer = await loginWithOtp(OTHER_CUSTOMER_PHONE)

  assert.equal(vendor.user.role, 'vendor', 'Expected the seller to have role vendor')
  assert.equal(customer.user.role, 'customer', 'Expected the buyer to have role customer')
  assert.equal(
    otherCustomer.user.role,
    'customer',
    'Expected the second buyer to have role customer',
  )
  assert.notEqual(
    customer.user.id,
    otherCustomer.user.id,
    'The two customers must be different users',
  )

  // 3. Find the vendor's approved store that accepts orders
  const storesRes = await request('/vendor/stores', { token: vendor.token })
  assert.equal(
    storesRes.status,
    200,
    `GET /vendor/stores failed: ${JSON.stringify(storesRes.data)}`,
  )
  const stores = storesRes.data?.stores ?? []
  const approvedStore = stores.find(
    (store) => store.approval_status === 'approved' || store.status === 'approved',
  )
  assert.ok(approvedStore, 'The vendor must have at least one approved store (run seed first)')
  const storeId = approvedStore.public_id ?? approvedStore.id
  assert.ok(storeId, 'Approved store is missing its ID')

  let createdOfferId = null
  let reservationId = null
  try {
    // 4. Vendor publishes a dedicated surprise bag with known price and stock
    const uniqueTag = Date.now()
    const offerTitle = `E2E Customer Checkout Bag ${uniqueTag}`
    const pickup = futurePickupWindow()

    const createRes = await request(`/vendor/stores/${encodeURIComponent(storeId)}/offers`, {
      method: 'POST',
      token: vendor.token,
      body: {
        offer_type: 'surprise_bag',
        title: offerTitle,
        description: `Automated checkout flow fixture (${uniqueTag})`,
        original_price: OFFER_ORIGINAL_PRICE,
        discount_price: OFFER_PRICE,
        quantity: OFFER_STOCK,
        max_per_user: OFFER_MAX_PER_USER,
        pickup_start: pickup.pickup_start,
        pickup_end: pickup.pickup_end,
        cancellation_deadline: pickup.cancellation_deadline,
        allergens: ['gluten'],
        allergens_declared: true,
        status: 'draft',
      },
    })
    assert.equal(createRes.status, 201, `Create offer failed: ${JSON.stringify(createRes.data)}`)
    createdOfferId = createRes.data.id
    assert.ok(createdOfferId, 'Created offer missing id')
    assert.equal(createRes.data.quantity_available, OFFER_STOCK)

    const publishRes = await request(
      `/vendor/offers/${encodeURIComponent(createdOfferId)}/publish`,
      { method: 'POST', token: vendor.token },
    )
    assert.equal(publishRes.status, 200, `Publish failed: ${JSON.stringify(publishRes.data)}`)
    assert.equal(publishRes.data.status, 'active')

    // 5. Browse: the published offer shows up in the public store catalogue
    const browsedOffers = await listAllPublicStoreOffers(storeId)
    const browsedOffer = browsedOffers.get(createdOfferId)
    assert.ok(
      browsedOffer,
      'Published offer should appear in the customer store catalogue (GET /stores/:id/offers)',
    )
    assert.equal(browsedOffer.title, offerTitle)
    assert.equal(browsedOffer.price, OFFER_PRICE)
    assert.equal(browsedOffer.original_price, OFFER_ORIGINAL_PRICE)
    assert.equal(browsedOffer.quantity_available, OFFER_STOCK)
    assert.equal(browsedOffer.store?.id, storeId)

    // 6. Select: the product details page loads the latest offer snapshot
    const detailRes = await request(`/offers/${encodeURIComponent(createdOfferId)}`)
    assert.equal(detailRes.status, 200, `GET /offers/:id failed: ${JSON.stringify(detailRes.data)}`)
    const offer = detailRes.data
    assert.equal(offer.id, createdOfferId)
    assert.equal(offer.title, offerTitle)
    assert.equal(offer.price, OFFER_PRICE)
    assert.equal(offer.original_price, OFFER_ORIGINAL_PRICE)
    assert.equal(offer.quantity_available, OFFER_STOCK)
    assert.equal(offer.allergens_declared, true)
    assert.equal(offer.store?.id, storeId)
    assert.ok(offer.store?.address, 'Offer detail must expose the pickup address')
    assert.equal(
      Date.parse(offer.cancellation_deadline),
      Date.parse(pickup.cancellation_deadline),
      'Offer detail must expose the cancellation deadline',
    )

    // 7. Checkout guardrails: login, pickup terms, and the per-customer limit
    const anonymousCheckout = await request('/reservations', {
      method: 'POST',
      body: { offer_id: createdOfferId, quantity: 1, terms_accepted: true },
    })
    assert.equal(
      anonymousCheckout.status,
      401,
      `Checkout without a token must be 401, got ${anonymousCheckout.status}`,
    )

    const termsRejected = await request('/reservations', {
      method: 'POST',
      token: customer.token,
      body: { offer_id: createdOfferId, quantity: 1, terms_accepted: false },
    })
    assert.equal(
      termsRejected.status,
      400,
      `Checkout without accepting pickup terms must be 400, got ${termsRejected.status}`,
    )
    assert.ok(
      hasFieldError(termsRejected.data, 'terms_accepted'),
      `Expected a terms_accepted field error, got ${JSON.stringify(termsRejected.data)}`,
    )

    const overLimit = await request('/reservations', {
      method: 'POST',
      token: customer.token,
      body: {
        offer_id: createdOfferId,
        quantity: OFFER_MAX_PER_USER + 1,
        terms_accepted: true,
      },
    })
    assert.equal(
      overLimit.status,
      400,
      `Checkout above max_per_user must be 400, got ${overLimit.status}`,
    )
    assert.ok(
      hasFieldError(overLimit.data, 'quantity'),
      `Expected a quantity field error, got ${JSON.stringify(overLimit.data)}`,
    )
    assert.equal(
      await offerStock(createdOfferId),
      OFFER_STOCK,
      'Rejected checkouts must not touch the offer stock',
    )

    // 8. Checkout: reserve the offer as the customer
    const idempotencyKey = randomUUID()
    const checkoutRes = await request('/reservations', {
      method: 'POST',
      token: customer.token,
      headers: { 'Idempotency-Key': idempotencyKey },
      body: {
        offer_id: createdOfferId,
        quantity: RESERVED_QUANTITY,
        terms_accepted: true,
      },
    })
    assert.equal(checkoutRes.status, 201, `Checkout failed: ${JSON.stringify(checkoutRes.data)}`)
    const reservation = checkoutRes.data
    reservationId = reservation.id
    assert.ok(reservationId, 'Reservation response missing id')
    assert.match(
      reservation.reference ?? '',
      /^THDG-[0-9A-F]{8}$/,
      'Unexpected reservation reference',
    )
    assert.match(reservation.pickup_code ?? '', /^\d{4}$/, 'Unexpected pickup code')
    assert.equal(reservation.status, 'paid')
    assert.equal(reservation.group, 'upcoming')
    assert.ok(reservation.status_label, 'Reservation response missing status_label')
    assert.equal(reservation.store?.id, storeId)
    assert.equal(reservation.store?.name, approvedStore.name)
    assert.ok(reservation.store?.pickup_address, 'Reservation must include the pickup address')
    assert.equal(reservation.offer?.id, createdOfferId)
    assert.equal(reservation.offer?.title, offerTitle)
    assert.equal(reservation.offer?.quantity, RESERVED_QUANTITY)
    assert.equal(reservation.offer?.unit_price, OFFER_PRICE)
    assert.equal(reservation.offer?.unit_original_price, OFFER_ORIGINAL_PRICE)

    // 9. Calculated amount is computed by the backend, not the client
    assert.equal(reservation.items_total, OFFER_PRICE * RESERVED_QUANTITY)
    assert.ok(
      Number.isInteger(reservation.service_fee) && reservation.service_fee >= 0,
      'Reservation response missing a valid service_fee',
    )
    assert.equal(
      reservation.total_amount,
      reservation.items_total + reservation.service_fee,
      'total_amount must equal items_total + service_fee',
    )
    assert.ok(reservation.currency, 'Reservation response missing currency')
    assert.equal(Date.parse(reservation.pickup_start), Date.parse(pickup.pickup_start))
    assert.equal(Date.parse(reservation.pickup_end), Date.parse(pickup.pickup_end))
    assert.ok(reservation.pickup_window, 'Reservation response missing pickup_window')
    assert.ok(reservation.created_at, 'Reservation response missing created_at')

    // 10. Stock update: the reserved quantity is no longer available
    assert.equal(
      await offerStock(createdOfferId),
      OFFER_STOCK - RESERVED_QUANTITY,
      'Reserving must decrement the offer stock',
    )
    const catalogueAfterCheckout = await listAllPublicStoreOffers(storeId)
    assert.equal(
      catalogueAfterCheckout.get(createdOfferId)?.quantity_available,
      OFFER_STOCK - RESERVED_QUANTITY,
      'The customer catalogue must show the updated stock',
    )

    // 11. Confirmation page data is reloadable and matches the checkout response
    const confirmationRes = await request(`/reservations/${encodeURIComponent(reservationId)}`, {
      token: customer.token,
    })
    assert.equal(
      confirmationRes.status,
      200,
      `GET /reservations/:id failed: ${JSON.stringify(confirmationRes.data)}`,
    )
    assert.match(
      confirmationRes.headers.get('cache-control') ?? '',
      /no-store/,
      'Reservation confirmation must not be cached',
    )
    const confirmation = confirmationRes.data
    assert.equal(confirmation.id, reservationId)
    assert.equal(confirmation.reference, reservation.reference)
    assert.equal(confirmation.pickup_code, reservation.pickup_code)
    assert.equal(confirmation.status, reservation.status)
    assert.equal(confirmation.items_total, reservation.items_total)
    assert.equal(confirmation.service_fee, reservation.service_fee)
    assert.equal(confirmation.total_amount, reservation.total_amount)
    assert.equal(confirmation.offer?.quantity, RESERVED_QUANTITY)

    // 12. Customer ownership: only the buyer can read the reservation
    const foreignReservation = await request(`/reservations/${encodeURIComponent(reservationId)}`, {
      token: otherCustomer.token,
    })
    assert.equal(
      foreignReservation.status,
      404,
      `Another customer must not read the reservation, got ${foreignReservation.status}`,
    )

    const anonymousReservation = await request(`/reservations/${encodeURIComponent(reservationId)}`)
    assert.equal(
      anonymousReservation.status,
      401,
      `Reading a reservation without a token must be 401, got ${anonymousReservation.status}`,
    )

    // 13. Order history: the reservation is listed for the buyer with the same totals
    const customerOrders = await listAllOrders(customer.token, 'upcoming')
    const order = customerOrders.find((item) => item.id === reservationId)
    assert.ok(order, 'The reservation must appear in the buyer upcoming order history')
    assert.equal(order.status, 'paid')
    assert.equal(order.group, 'upcoming')
    assert.equal(order.store?.id, storeId)
    assert.equal(order.items?.length, 1, 'The order must contain exactly one line item')
    assert.equal(order.items[0]?.title, offerTitle)
    assert.equal(order.items[0]?.quantity, RESERVED_QUANTITY)
    assert.equal(order.items[0]?.unit_price, OFFER_PRICE)
    assert.equal(order.items_total, reservation.items_total)
    assert.equal(order.service_fee, reservation.service_fee)
    assert.equal(order.total_amount, reservation.total_amount)
    assert.equal(Date.parse(order.pickup_start), Date.parse(pickup.pickup_start))

    // 14. Order history: the reservation never leaks into another customer's history
    const otherCustomerOrders = await listAllOrders(otherCustomer.token, 'all')
    assert.ok(
      !otherCustomerOrders.some((item) => item.id === reservationId),
      "Another customer's order history must not contain this reservation",
    )

    const anonymousOrders = await request('/orders?group=all&limit=10')
    assert.equal(
      anonymousOrders.status,
      401,
      `Order history without a token must be 401, got ${anonymousOrders.status}`,
    )

    // 15. Checkout retries are idempotent: same key and payload replay the reservation
    const replayRes = await request('/reservations', {
      method: 'POST',
      token: customer.token,
      headers: { 'Idempotency-Key': idempotencyKey },
      body: {
        offer_id: createdOfferId,
        quantity: RESERVED_QUANTITY,
        terms_accepted: true,
      },
    })
    assert.equal(
      replayRes.status,
      200,
      `Idempotent replay failed: ${JSON.stringify(replayRes.data)}`,
    )
    assert.equal(replayRes.headers.get('idempotency-replayed'), 'true')
    assert.equal(replayRes.data.id, reservationId, 'Replay must return the original reservation')
    assert.equal(replayRes.data.total_amount, reservation.total_amount)
    assert.equal(
      await offerStock(createdOfferId),
      OFFER_STOCK - RESERVED_QUANTITY,
      'An idempotent replay must not decrement the stock twice',
    )

    // 16. Reusing the same key with a different payload is rejected
    const conflictRes = await request('/reservations', {
      method: 'POST',
      token: customer.token,
      headers: { 'Idempotency-Key': idempotencyKey },
      body: {
        offer_id: createdOfferId,
        quantity: RESERVED_QUANTITY + 1,
        terms_accepted: true,
      },
    })
    assert.equal(
      conflictRes.status,
      409,
      `Reusing an idempotency key with a different payload must be 409, got ${conflictRes.status}`,
    )
    assert.equal(
      await offerStock(createdOfferId),
      OFFER_STOCK - RESERVED_QUANTITY,
      'A rejected idempotency replay must not touch the stock',
    )

    // 17. Overselling is refused: ask for more than the remaining stock
    const remainingStock = OFFER_STOCK - RESERVED_QUANTITY
    const oversellRes = await request('/reservations', {
      method: 'POST',
      token: otherCustomer.token,
      headers: { 'Idempotency-Key': randomUUID() },
      body: {
        offer_id: createdOfferId,
        quantity: remainingStock + 1,
        terms_accepted: true,
      },
    })
    assert.equal(
      oversellRes.status,
      409,
      `Reserving more than the remaining stock must be 409, got ${oversellRes.status}`,
    )
    assert.equal(
      await offerStock(createdOfferId),
      remainingStock,
      'A refused checkout must keep the stock unchanged',
    )
  } finally {
    // 18. Clean up the fixture. The offer already has an order, so it must be
    //     hidden instead of deleted: the backend keeps offers with orders (409).
    if (createdOfferId) {
      const unpublishRes = await request(
        `/vendor/offers/${encodeURIComponent(createdOfferId)}/unpublish`,
        { method: 'POST', token: vendor.token },
      )
      assert.equal(
        unpublishRes.status,
        200,
        `Cleanup unpublish failed: ${JSON.stringify(unpublishRes.data)}`,
      )

      const publicOffersAfterCleanup = await listAllPublicStoreOffers(storeId)
      assert.ok(
        !publicOffersAfterCleanup.has(createdOfferId),
        'Cleanup must remove the fixture offer from the public catalogue',
      )

      const deleteRes = await request(`/vendor/offers/${encodeURIComponent(createdOfferId)}`, {
        method: 'DELETE',
        token: vendor.token,
      })
      if (reservationId) {
        assert.equal(
          deleteRes.status,
          409,
          `An offer referenced by an order must not be deletable, got ${deleteRes.status}`,
        )
      } else {
        assert.ok(
          deleteRes.status === 204 || deleteRes.status === 409,
          `Cleanup DELETE failed: ${deleteRes.status} ${JSON.stringify(deleteRes.data)}`,
        )
      }
    }
  }
})
