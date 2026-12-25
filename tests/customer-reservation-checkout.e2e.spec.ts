import { expect, test, type Page } from '@playwright/test'

const baseURL = process.env.E2E_BASE_URL ?? 'http://tahedig.top'
const primaryCustomerPhone = process.env.E2E_CUSTOMER_PHONE ?? '09000000004'
const secondCustomerPhone = process.env.E2E_SECOND_CUSTOMER_PHONE ?? '09000000005'

type Offer = {
  id: string
  title: string
  price: number
  original_price: number
  quantity_available: number
  pickup_start: string
  pickup_end: string
  pickup_window: string
  category_name?: string
  category_slug?: string
  store: { name: string }
}

type CustomerOrderList = {
  orders: Array<{
    id: string
    items: Array<{ title: string; quantity: number }>
  }>
}

type Reservation = {
  id: string
  reference: string
  status: string
  status_label: string
  pickup_start?: string
  pickup_end?: string
  pickup_window?: string
  items_total: number
  service_fee: number
  total_amount: number
  store: { name: string }
  offer: {
    id: string
    title: string
    quantity: number
    unit_price: number
  }
}

function formatPrice(amount: number) {
  return `${new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 2 }).format(amount)} تومان`
}

async function signInAsCustomer(page: Page, phone: string) {
  let otpCode: string | undefined
  const readOtpFromConsole = (message: { text: () => string }) => {
    const match = message.text().match(/OTP debug code:\s*([0-9۰-۹]{6})/)
    if (match) {
      otpCode = match[1].replace(/[۰-۹]/g, (digit) =>
        String(digit.charCodeAt(0) - '۰'.charCodeAt(0)),
      )
    }
  }
  page.on('console', readOtpFromConsole)

  await page.goto('/login?returnTo=%2F')
  await page.getByLabel('شماره تلفن').fill(phone)
  await page.getByRole('button', { name: 'ادامه', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'تایید شماره' })).toBeVisible()
  await expect
    .poll(() => otpCode, {
      timeout: 15_000,
      message:
        'OTP debug code was not printed. Enable OTP_EXPOSE_CODE for these dedicated test accounts in a non-production environment.',
    })
    .toMatch(/^\d{6}$/)

  for (let index = 0; index < 6; index += 1) {
    await page.getByLabel(`رقم ${index + 1} کد تایید`).fill(otpCode![index])
  }
  await page.getByRole('button', { name: 'تایید و ادامه', exact: true }).click()

  const profileHeading = page.getByRole('heading', { name: 'نام و نام خانوادگی' })
  if (await profileHeading.isVisible().catch(() => false)) {
    await page.getByLabel('نام', { exact: true }).fill('مشتری')
    await page.getByLabel('نام خانوادگی', { exact: true }).fill('آزمایشی')
    await page.getByRole('button', { name: 'ذخیره و ادامه', exact: true }).click()
  }

  await page.waitForURL((url) => url.pathname === '/')
  page.off('console', readOtpFromConsole)
}

test('customer logs in, reserves an offer, sees it in own history, and cannot access it as another customer', async ({
  page,
  browser,
  request,
}) => {
  test.setTimeout(120_000)

  await signInAsCustomer(page, primaryCustomerPhone)

  const offerLinks = page.locator('a[href^="/products/"]')
  await expect(offerLinks.first(), 'the customer home page should list offers').toBeVisible()

  const accessToken = await page.evaluate(() => localStorage.getItem('access_token'))
  expect(accessToken, 'customer login should store an access token').toBeTruthy()

  const ownOrdersResponse = await request.get('/api/orders?group=all&limit=50', {
    headers: { Authorization: `Bearer ${accessToken}` },
  })
  expect(ownOrdersResponse.status()).toBe(200)
  const ownOrders = (await ownOrdersResponse.json()) as CustomerOrderList
  const previouslyOrderedTitles = new Set(
    ownOrders.orders.flatMap((order) => order.items.map((item) => item.title)),
  )

  const visibleHrefs = await offerLinks.evaluateAll((links) =>
    links.map((link) => (link as HTMLAnchorElement).getAttribute('href')).filter(Boolean),
  )
  const candidates: Array<{ href: string; offer: Offer }> = []

  for (const href of visibleHrefs) {
    const offerId = href!.split('/').at(-1)!
    const response = await request.get(`/api/offers/${encodeURIComponent(offerId)}`)
    expect(response.status(), `offer details should load for ${offerId}`).toBe(200)
    const offer = (await response.json()) as Offer
    if (offer.quantity_available > 0 && !previouslyOrderedTitles.has(offer.title)) {
      candidates.push({ href: href!, offer })
    }
  }

  expect(
    candidates.length,
    'a seeded offer with stock that this test customer has not already reserved is required',
  ).toBeGreaterThan(0)
  const { href, offer } = candidates[0]
  const reservedQuantity = 1
  const stockBefore = offer.quantity_available
  const offerCategory = offer.category_name ?? offer.category_slug ?? 'غافلگیری'

  await page.locator(`a[href="${href}"]`).first().click()
  await expect(page.getByRole('heading', { name: offer.title, exact: true })).toBeVisible()
  await expect(page.getByText(offer.pickup_window, { exact: true })).toBeVisible()
  await expect(page.getByText(formatPrice(offer.price), { exact: true }).first()).toBeVisible()

  await page.getByRole('button', { name: 'رزرو', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'بررسی بسته شما' })).toBeVisible()
  await expect(page.getByRole('heading', { name: offer.title, exact: true })).toBeVisible()
  await expect(
    page.getByText(`${offer.store.name} · ${offerCategory}`, { exact: true }),
  ).toBeVisible()
  await expect(page.getByText(offer.pickup_window, { exact: true })).toBeVisible()
  await expect(page.getByText(formatPrice(offer.price), { exact: true }).first()).toBeVisible()
  await expect(page.getByText(formatPrice(offer.original_price), { exact: true })).toBeVisible()
  await page.getByLabel('شرایط تحویل را می‌پذیرم').check()

  if (process.env.E2E_ALLOW_RESERVATION_WRITES !== '1') {
    throw new Error(
      'Checkout creates a real reservation and consumes inventory. Set E2E_ALLOW_RESERVATION_WRITES=1 only for an approved test environment.',
    )
  }

  const reservationResponsePromise = page.waitForResponse((response) => {
    const url = new URL(response.url())
    return url.pathname === '/api/reservations' && response.request().method() === 'POST'
  })
  await page.getByRole('button', { name: 'ثبت رزرو', exact: true }).click()
  const reservationResponse = await reservationResponsePromise
  expect(reservationResponse.status()).toBe(201)
  const reservation = (await reservationResponse.json()) as Reservation

  expect(reservation.id).toBeTruthy()
  expect(reservation.offer.id).toBe(offer.id)
  expect(reservation.offer.title).toBe(offer.title)
  expect(reservation.offer.quantity).toBe(reservedQuantity)
  expect(reservation.offer.unit_price).toBe(offer.price)
  expect(reservation.store.name).toBe(offer.store.name)
  expect(reservation.status).toBeTruthy()
  expect(reservation.status_label).toBeTruthy()
  expect(reservation.pickup_start).toBe(offer.pickup_start)
  expect(reservation.pickup_end).toBe(offer.pickup_end)
  expect(reservation.pickup_window).toBe(offer.pickup_window)

  const ownerReservationResponse = await request.get(
    `/api/reservations/${encodeURIComponent(reservation.id)}`,
    { headers: { Authorization: `Bearer ${accessToken}` } },
  )
  expect(ownerReservationResponse.status()).toBe(200)
  const ownerReservation = (await ownerReservationResponse.json()) as Reservation
  expect(ownerReservation.id).toBe(reservation.id)
  expect(ownerReservation.offer.id).toBe(offer.id)
  expect(ownerReservation.offer.quantity).toBe(reservedQuantity)
  expect(ownerReservation.total_amount).toBe(reservation.total_amount)

  const independentlyCalculatedItemsTotal = offer.price * reservedQuantity
  expect(reservation.items_total).toBe(independentlyCalculatedItemsTotal)
  expect(reservation.service_fee).toBeGreaterThanOrEqual(0)
  expect(reservation.total_amount).toBe(independentlyCalculatedItemsTotal + reservation.service_fee)

  await expect(page).toHaveURL(new RegExp(`/reservations/${reservation.id}/confirmation$`))
  const expectedConfirmationHeading =
    reservation.status === 'paid' || reservation.status === 'ready'
      ? 'رزرو شما تأیید شد.'
      : 'رزرو شما ثبت شد.'
  await expect(page.getByRole('heading', { name: expectedConfirmationHeading })).toBeVisible()
  await expect(page.getByRole('heading', { name: offer.title, exact: true })).toBeVisible()
  await expect(
    page.getByText(`${new Intl.NumberFormat('fa-IR').format(reservedQuantity)} بستهٔ`, {
      exact: false,
    }),
  ).toBeVisible()
  await expect(page.getByText(reservation.status_label, { exact: true })).toBeVisible()
  await expect(page.getByText(offer.pickup_window, { exact: true })).toBeVisible()
  await expect(page.getByText(formatPrice(reservation.total_amount), { exact: true })).toBeVisible()

  const stockAfterResponse = await request.get(`/api/offers/${encodeURIComponent(offer.id)}`)
  expect(stockAfterResponse.status()).toBe(200)
  const stockAfter = (await stockAfterResponse.json()) as Offer
  expect(stockAfter.quantity_available).toBe(stockBefore - reservedQuantity)

  await page.goto('/orders')
  await expect(page.getByRole('heading', { name: 'سفارشات' })).toBeVisible()
  await expect(page.getByText(reservation.id, { exact: false })).toBeVisible()
  await expect(page.getByText(offer.title, { exact: true })).toBeVisible()

  const secondContext = await browser.newContext({
    baseURL,
    locale: 'fa-IR',
    timezoneId: 'Asia/Tehran',
  })
  try {
    const secondPage = await secondContext.newPage()
    await signInAsCustomer(secondPage, secondCustomerPhone)
    const secondCustomerToken = await secondPage.evaluate(() =>
      localStorage.getItem('access_token'),
    )
    expect(secondCustomerToken, 'second customer login should store an access token').toBeTruthy()

    const otherCustomerReservationResponse = await request.get(
      `/api/reservations/${encodeURIComponent(reservation.id)}`,
      { headers: { Authorization: `Bearer ${secondCustomerToken}` } },
    )
    expect(otherCustomerReservationResponse.status()).toBe(404)

    await secondPage.goto('/orders')
    await expect(secondPage.getByRole('heading', { name: 'سفارشات' })).toBeVisible()
    await expect(secondPage.getByText(reservation.id, { exact: false })).toHaveCount(0)

    // The confirmation route currently only renders data passed in router state;
    // without that state, it must not expose the reservation details.
    await secondPage.goto(`/reservations/${encodeURIComponent(reservation.id)}/confirmation`)
    await expect(
      secondPage.getByRole('heading', { name: 'اطلاعات رزرو در دسترس نیست' }),
    ).toBeVisible()
    await expect(secondPage.getByRole('heading', { name: offer.title, exact: true })).toHaveCount(0)
  } finally {
    await secondContext.close()
  }
})
