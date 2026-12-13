import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'

let vite
let sanitizeHref
let sanitizeImageUrl
let sanitizeCssUrl
let sanitizeTelHref
let sanitizeReturnTo
let sanitizeHtml
let stripHtml
let FoodListingCard
let VendorProductCard
let VendorReservationImage

before(async () => {
  vite = await createServer({
    server: { middlewareMode: true, watch: null, hmr: false },
    ssr: { external: ['react', 'react-dom', 'react-router-dom', 'lucide-react'] },
  })
  ;({
    sanitizeHref,
    sanitizeImageUrl,
    sanitizeCssUrl,
    sanitizeTelHref,
    sanitizeReturnTo,
    sanitizeHtml,
    stripHtml,
  } = await vite.ssrLoadModule('/src/lib/sanitize.ts'))
  ;({ FoodListingCard } = await vite.ssrLoadModule('/src/components/ui/FoodListingCard.tsx'))
  ;({ VendorProductCard } = await vite.ssrLoadModule('/src/components/vendor/VendorProductCard.tsx'))
  ;({ VendorReservationImage } = await vite.ssrLoadModule(
    '/src/components/vendor/VendorReservationImage.tsx',
  ))
})

after(async () => {
  await vite?.close()
})

test('sanitizeHref blocks dangerous schemes and protocol-relative URLs', () => {
  assert.equal(sanitizeHref('javascript:alert(1)'), undefined)
  assert.equal(sanitizeHref('  JaVaScRiPt:alert(1) '), undefined)
  assert.equal(sanitizeHref('java\tscript:\nalert(1)'), undefined)
  assert.equal(sanitizeHref('vbscript:msgbox(1)'), undefined)
  assert.equal(sanitizeHref('data:text/html,<script>alert(1)</script>'), undefined)
  assert.equal(sanitizeHref('//evil.example/phish'), undefined)
  assert.equal(sanitizeHref('/\\evil.example/phish'), undefined)

  assert.equal(sanitizeHref('/products/42'), '/products/42')
  assert.equal(sanitizeHref('https://tahedig.ir/offers/1'), 'https://tahedig.ir/offers/1')
  assert.equal(sanitizeHref('mailto:support@tahedig.ir'), 'mailto:support@tahedig.ir')
  assert.equal(sanitizeHref('tel:+982112345678'), 'tel:+982112345678')
})

test('sanitizeImageUrl allows safe raster/http/relative URLs and blocks SVG data or script schemes', () => {
  assert.equal(sanitizeImageUrl('javascript:alert(1)'), undefined)
  assert.equal(sanitizeImageUrl('data:text/html,<script>alert(1)</script>'), undefined)
  assert.equal(
    sanitizeImageUrl('data:image/svg+xml;base64,PHN2ZyBvbmxvYWQ9YWxlcnQoMSk+PC9zdmc+'),
    undefined,
  )
  assert.equal(sanitizeImageUrl('blob:https://tahedig.ir/123'), undefined)
  assert.equal(
    sanitizeImageUrl('blob:https://tahedig.ir/123', { allowBlob: true }),
    'blob:https://tahedig.ir/123',
  )
  assert.equal(
    sanitizeImageUrl('data:image/png;base64,iVBORw0KGgo='),
    'data:image/png;base64,iVBORw0KGgo=',
  )
  assert.equal(sanitizeImageUrl('/vendor-bakery.jpg'), '/vendor-bakery.jpg')
  assert.equal(sanitizeImageUrl('https://cdn.tahedig.ir/img.webp'), 'https://cdn.tahedig.ir/img.webp')
})

test('sanitizeCssUrl rejects unsafe URLs and escapes CSS url() delimiters', () => {
  assert.equal(sanitizeCssUrl('javascript:alert(1)'), undefined)
  assert.equal(
    sanitizeCssUrl('https://cdn.tahedig.ir/a"b(c).jpg'),
    'url("https://cdn.tahedig.ir/a\\"b\\(c\\).jpg")',
  )
})

test('sanitizeTelHref strips non-phone characters', () => {
  assert.equal(sanitizeTelHref('021-88990011'), 'tel:021-88990011')
  assert.equal(sanitizeTelHref('+98 912 345 6789<script>'), 'tel:+98 912 345 6789')
  assert.equal(sanitizeTelHref('javascript:alert(1)'), undefined)
})

test('sanitizeReturnTo blocks open redirects and script URIs', () => {
  assert.equal(sanitizeReturnTo('//evil.com', '/admin'), '/admin')
  assert.equal(sanitizeReturnTo('/\\evil.com', '/vendor'), '/vendor')
  assert.equal(sanitizeReturnTo('javascript:alert(1)', '/'), '/')
  assert.equal(sanitizeReturnTo('https://evil.com', '/'), '/')
  assert.equal(sanitizeReturnTo('/vendor/orders?date=1404-01-01', '/vendor'), '/vendor/orders?date=1404-01-01')
})

test('sanitizeHtml and stripHtml remove active scripts, handlers, and unsafe URLs', () => {
  const dirty =
    '<p onclick="alert(1)">Hello</p><script>alert(2)</script><a href="javascript:alert(3)">Link</a>'
  const cleaned = sanitizeHtml(dirty)
  assert.equal(cleaned.includes('<script'), false)
  assert.equal(cleaned.includes('onclick'), false)
  assert.equal(cleaned.includes('javascript:'), false)
  assert.equal(cleaned.includes('<p>Hello</p>'), true)

  assert.equal(stripHtml('<b>Hi</b><script>evil()</script>'), 'Hi')
})

test('Customer and Vendor components neutralize injected XSS payloads in rendered markup', () => {
  const customerMarkup = renderToStaticMarkup(
    React.createElement(FoodListingCard, {
      merchantName: '<script>alert(1)</script>نانوایی',
      packageName: '<img src=x onerror=alert(1)>',
      imageSrc: 'data:image/svg+xml;base64,PHN2Zz4=',
      imageAlt: 'نان',
      href: 'javascript:alert(1)',
      price: 50000,
    }),
  )
  assert.equal(customerMarkup.includes('javascript:'), false)
  assert.equal(customerMarkup.includes('data:image/svg+xml'), false)
  assert.equal(customerMarkup.includes('<script>'), false)
  assert.equal(customerMarkup.includes('&lt;script&gt;alert(1)&lt;/script&gt;'), true)

  const vendorProductMarkup = renderToStaticMarkup(
    React.createElement(VendorProductCard, {
      product: {
        id: 'p1',
        name: '<script>xss()</script>بسته',
        store: 'فروشگاه',
        category: 'نانوایی',
        status: 'active',
        price: 100000,
        originalPrice: 200000,
        inventory: { total: 5, remaining: 3 },
        imageSrc: 'javascript:alert(1)',
      },
      onEdit: () => {},
    }),
  )
  assert.equal(vendorProductMarkup.includes('javascript:'), false)
  assert.equal(vendorProductMarkup.includes('<script>'), false)

  const vendorReservationMarkup = renderToStaticMarkup(
    React.createElement(VendorReservationImage, {
      src: 'javascript:alert(1)',
      className: 'h-24 w-full',
    }),
  )
  assert.equal(vendorReservationMarkup.includes('javascript:'), false)
  assert.equal(vendorReservationMarkup.includes('<img'), false)
})
