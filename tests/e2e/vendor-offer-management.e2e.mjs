import assert from 'node:assert/strict'
import { test } from 'node:test'

const BASE_URL = (process.env.E2E_API_BASE_URL ?? 'http://localhost:8080').replace(/\/$/, '')
const VENDOR_ONE_PHONE = process.env.E2E_VENDOR_ONE_PHONE ?? '+989000000002'
const VENDOR_TWO_PHONE = process.env.E2E_VENDOR_TWO_PHONE ?? '+989000000003'
const CUSTOMER_PHONE = process.env.E2E_CUSTOMER_PHONE ?? '+989000000004'

async function request(path, { method = 'GET', token, body } = {}) {
  const headers = { Accept: 'application/json' }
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
  return { status: response.status, data }
}

async function loginWithOtp(phone) {
  const otpReq = await request('/auth/otp/request', {
    method: 'POST',
    body: { phone },
  })
  assert.equal(otpReq.status, 200, `OTP request failed for ${phone}: ${JSON.stringify(otpReq.data)}`)
  assert.ok(
    otpReq.data?.debug_code,
    `OTP debug_code missing for ${phone}. Ensure the backend runs with OTP_EXPOSE_CODE=true.`,
  )

  const verify = await request('/auth/otp/verify', {
    method: 'POST',
    body: { phone, code: otpReq.data.debug_code },
  })
  assert.equal(verify.status, 200, `OTP verify failed for ${phone}: ${JSON.stringify(verify.data)}`)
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

async function listAllPublicStoreOfferIds(storeId) {
  const ids = new Set()
  let cursor = null
  const seenCursors = new Set()

  while (true) {
    const query = new URLSearchParams({ limit: '50' })
    if (cursor) query.set('cursor', cursor)
    const res = await request(`/stores/${encodeURIComponent(storeId)}/offers?${query}`)
    assert.equal(res.status, 200, `Public store offers failed: ${JSON.stringify(res.data)}`)
    for (const item of res.data?.items ?? []) {
      ids.add(item.id)
    }
    if (!res.data?.has_more || !res.data?.next_cursor || seenCursors.has(res.data.next_cursor)) {
      break
    }
    seenCursors.add(res.data.next_cursor)
    cursor = res.data.next_cursor
  }

  return ids
}

test('E2E: vendor offer management lifecycle and ownership', async () => {
  // 1. Backend health check
  const health = await request('/health')
  assert.equal(health.status, 200, `Backend health check failed at ${BASE_URL}/health`)

  // 2. Authenticate Vendor 1, Vendor 2, and Customer
  const vendorOne = await loginWithOtp(VENDOR_ONE_PHONE)
  const vendorTwo = await loginWithOtp(VENDOR_TWO_PHONE)
  const customer = await loginWithOtp(CUSTOMER_PHONE)

  assert.equal(vendorOne.user.role, 'vendor', 'Expected Vendor 1 to have role vendor')
  assert.equal(vendorTwo.user.role, 'vendor', 'Expected Vendor 2 to have role vendor')
  assert.equal(customer.user.role, 'customer', 'Expected Customer to have role customer')

  // 3. Find Vendor 1's approved store
  const storesRes = await request('/vendor/stores', { token: vendorOne.token })
  assert.equal(storesRes.status, 200, `GET /vendor/stores failed: ${JSON.stringify(storesRes.data)}`)
  const stores = storesRes.data?.stores ?? []
  const approvedStore = stores.find(
    (s) => s.approval_status === 'approved' || s.status === 'approved',
  )
  assert.ok(approvedStore, 'Vendor 1 must have at least one approved store (run seed first)')
  const storeId = approvedStore.public_id ?? approvedStore.id
  assert.ok(storeId, 'Approved store is missing its ID')

  // 4. Customer must be forbidden from vendor offer endpoints
  const custList = await request(`/vendor/stores/${encodeURIComponent(storeId)}/offers`, {
    token: customer.token,
  })
  assert.equal(custList.status, 403, `Expected 403 for customer listing vendor offers, got ${custList.status}`)

  let createdOfferId = null
  try {
    // 5. Create draft offer
    const uniqueTag = Date.now()
    const initialTitle = `E2E Surprise Bag ${uniqueTag}`
    const initialDesc = `Automated E2E test offer description (${uniqueTag})`
    const pickup = futurePickupWindow()

    const createRes = await request(`/vendor/stores/${encodeURIComponent(storeId)}/offers`, {
      method: 'POST',
      token: vendorOne.token,
      body: {
        offer_type: 'surprise_bag',
        title: initialTitle,
        description: initialDesc,
        original_price: 120000,
        discount_price: 50000,
        quantity: 4,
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
    assert.equal(createRes.data.status, 'draft')
    assert.equal(createRes.data.title, initialTitle)
    assert.equal(createRes.data.original_price, 120000)
    assert.equal(createRes.data.discount_price, 50000)
    assert.equal(createRes.data.quantity_total, 4)
    assert.equal(createRes.data.quantity_available, 4)

    // 6. Verify created offer is persisted in list and detail endpoints
    const draftList = await request(
      `/vendor/stores/${encodeURIComponent(storeId)}/offers?status=draft&limit=100`,
      { token: vendorOne.token },
    )
    assert.equal(draftList.status, 200)
    assert.ok(
      (draftList.data?.offers ?? []).some((o) => o.id === createdOfferId),
      'Created draft offer not found in vendor draft list',
    )

    const fetched = await request(`/vendor/offers/${encodeURIComponent(createdOfferId)}`, {
      token: vendorOne.token,
    })
    assert.equal(fetched.status, 200)
    assert.equal(fetched.data.title, initialTitle)
    assert.equal(fetched.data.description, initialDesc)

    // 7. Edit offer details & verify saved changes
    const updatedTitle = `E2E Updated Bag ${uniqueTag}`
    const updatedDesc = `Updated E2E offer description for verification (${uniqueTag})`
    const editRes = await request(`/vendor/offers/${encodeURIComponent(createdOfferId)}`, {
      method: 'PATCH',
      token: vendorOne.token,
      body: {
        title: updatedTitle,
        description: updatedDesc,
        discount_price: 45000,
      },
    })
    assert.equal(editRes.status, 200, `Edit offer failed: ${JSON.stringify(editRes.data)}`)
    assert.equal(editRes.data.title, updatedTitle)
    assert.equal(editRes.data.discount_price, 45000)

    const afterEdit = await request(`/vendor/offers/${encodeURIComponent(createdOfferId)}`, {
      token: vendorOne.token,
    })
    assert.equal(afterEdit.status, 200)
    assert.equal(afterEdit.data.title, updatedTitle)
    assert.equal(afterEdit.data.description, updatedDesc)
    assert.equal(afterEdit.data.discount_price, 45000)

    // 8. Update stock & verify persistence
    const stockRes = await request(`/vendor/offers/${encodeURIComponent(createdOfferId)}`, {
      method: 'PATCH',
      token: vendorOne.token,
      body: { quantity: 9 },
    })
    assert.equal(stockRes.status, 200, `Update stock failed: ${JSON.stringify(stockRes.data)}`)
    assert.equal(stockRes.data.quantity_total, 9)
    assert.equal(stockRes.data.quantity_available, 9)

    const afterStock = await request(`/vendor/offers/${encodeURIComponent(createdOfferId)}`, {
      token: vendorOne.token,
    })
    assert.equal(afterStock.status, 200)
    assert.equal(afterStock.data.quantity_total, 9)
    assert.equal(afterStock.data.quantity_available, 9)

    // 9. Activate (publish) offer & verify visible in public store catalogue
    const publishRes = await request(
      `/vendor/offers/${encodeURIComponent(createdOfferId)}/publish`,
      { method: 'POST', token: vendorOne.token },
    )
    assert.equal(publishRes.status, 200, `Publish failed: ${JSON.stringify(publishRes.data)}`)
    assert.equal(publishRes.data.status, 'active')
    assert.ok(publishRes.data.published_at, 'Expected published_at to be set')

    const publicIdsAfterPublish = await listAllPublicStoreOfferIds(storeId)
    assert.ok(
      publicIdsAfterPublish.has(createdOfferId),
      'Published offer should appear in public GET /stores/:id/offers',
    )

    // 10. Deactivate (unpublish) offer & verify hidden from public store catalogue
    const unpublishRes = await request(
      `/vendor/offers/${encodeURIComponent(createdOfferId)}/unpublish`,
      { method: 'POST', token: vendorOne.token },
    )
    assert.equal(unpublishRes.status, 200, `Unpublish failed: ${JSON.stringify(unpublishRes.data)}`)
    assert.equal(unpublishRes.data.status, 'inactive')

    const afterUnpublish = await request(`/vendor/offers/${encodeURIComponent(createdOfferId)}`, {
      token: vendorOne.token,
    })
    assert.equal(afterUnpublish.status, 200)
    assert.equal(afterUnpublish.data.status, 'inactive')

    const publicIdsAfterUnpublish = await listAllPublicStoreOfferIds(storeId)
    assert.ok(
      !publicIdsAfterUnpublish.has(createdOfferId),
      'Unpublished offer should NOT appear in public GET /stores/:id/offers',
    )

    // 11. Vendor ownership enforcement: Vendor 2 cannot read or mutate Vendor 1's store/offer
    const assertDenied = (res, label) => {
      assert.ok(
        res.status === 403 || res.status === 404,
        `Ownership check failed for ${label}: expected 403 or 404, got ${res.status}`,
      )
    }

    assertDenied(
      await request(`/vendor/stores/${encodeURIComponent(storeId)}/offers`, {
        token: vendorTwo.token,
      }),
      'Vendor 2 GET Vendor 1 store offers',
    )
    assertDenied(
      await request(`/vendor/offers/${encodeURIComponent(createdOfferId)}`, {
        token: vendorTwo.token,
      }),
      'Vendor 2 GET Vendor 1 offer',
    )
    assertDenied(
      await request(`/vendor/offers/${encodeURIComponent(createdOfferId)}`, {
        method: 'PATCH',
        token: vendorTwo.token,
        body: { title: 'Hijacked title' },
      }),
      'Vendor 2 PATCH Vendor 1 offer',
    )
    assertDenied(
      await request(`/vendor/offers/${encodeURIComponent(createdOfferId)}/publish`, {
        method: 'POST',
        token: vendorTwo.token,
      }),
      'Vendor 2 POST publish Vendor 1 offer',
    )
    assertDenied(
      await request(`/vendor/offers/${encodeURIComponent(createdOfferId)}/unpublish`, {
        method: 'POST',
        token: vendorTwo.token,
      }),
      'Vendor 2 POST unpublish Vendor 1 offer',
    )
    assertDenied(
      await request(`/vendor/offers/${encodeURIComponent(createdOfferId)}`, {
        method: 'DELETE',
        token: vendorTwo.token,
      }),
      'Vendor 2 DELETE Vendor 1 offer',
    )

    // Verify Vendor 1's offer was untouched by Vendor 2's attempts
    const stillIntact = await request(`/vendor/offers/${encodeURIComponent(createdOfferId)}`, {
      token: vendorOne.token,
    })
    assert.equal(stillIntact.status, 200)
    assert.equal(stillIntact.data.title, updatedTitle)
    assert.equal(stillIntact.data.status, 'inactive')
  } finally {
    // 12. Clean up the test offer
    if (createdOfferId) {
      const delRes = await request(`/vendor/offers/${encodeURIComponent(createdOfferId)}`, {
        method: 'DELETE',
        token: vendorOne.token,
      })
      assert.equal(delRes.status, 204, `Cleanup DELETE failed: ${JSON.stringify(delRes.data)}`)

      const gone = await request(`/vendor/offers/${encodeURIComponent(createdOfferId)}`, {
        token: vendorOne.token,
      })
      assert.equal(gone.status, 404, `Expected deleted offer to return 404, got ${gone.status}`)
    }
  }
})
