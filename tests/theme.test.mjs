import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { readFile } from 'node:fs/promises'
import { JSDOM } from 'jsdom'
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { createServer } from 'vite'

const themeKey = 'tahedig.theme'
let vite
let themeModule
let ProfilePage
let profileApi
let orderService

before(async () => {
  vite = await createServer({
    server: { middlewareMode: true, watch: null, hmr: false },
    ssr: { external: ['react', 'react-dom', 'react-router-dom', 'lucide-react'] },
  })
  themeModule = await vite.ssrLoadModule('/src/features/theme/theme.ts')
  ;({ default: ProfilePage } = await vite.ssrLoadModule('/src/pages/ProfilePage.tsx'))
  ;({ profileApi } = await vite.ssrLoadModule('/src/features/profile/api/profileApi.ts'))
  ;({ orderService } = await vite.ssrLoadModule('/src/services/orderService.ts'))
})

after(async () => {
  await vite?.close()
})

function installDom(dom) {
  const descriptors = new Map()
  for (const key of [
    'window',
    'document',
    'navigator',
    'HTMLElement',
    'Event',
    'MouseEvent',
    'StorageEvent',
    'localStorage',
    'IS_REACT_ACT_ENVIRONMENT',
  ]) {
    descriptors.set(key, Object.getOwnPropertyDescriptor(globalThis, key))
    const value =
      key === 'window' ? dom.window : key === 'IS_REACT_ACT_ENVIRONMENT' ? true : dom.window[key]
    Object.defineProperty(globalThis, key, { configurable: true, writable: true, value })
  }
  return () => {
    for (const [key, descriptor] of descriptors) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor)
      else delete globalThis[key]
    }
    dom.window.close()
  }
}

function createDom() {
  return new JSDOM(
    '<!doctype html><html data-theme="light"><body><div id="root"></div></body></html>',
    {
      url: 'https://app.example.test/profile',
    },
  )
}

test('dark palette is defined locally and legacy primary text stays distinct from accent', async () => {
  const css = await readFile(new URL('../src/index.css', import.meta.url), 'utf8')
  const darkBlock = css.match(/:root\[data-theme='dark'\]\s*\{([\s\S]*?)\n\}/)?.[1]
  assert.ok(darkBlock)

  for (const [token, color] of Object.entries({
    background: '#111814',
    surface: '#18221D',
    'text-primary': '#F3EFE6',
    'text-secondary': '#95A39A',
    primary: '#7EA88F',
    accent: '#7EA88F',
    'border-default': '#25332C',
    error: '#E57368',
  })) {
    assert.match(darkBlock, new RegExp(`--color-${token}:\\s*${color}`, 'i'))
  }

  assert.match(css, /html\s+\.text-primary\s*\{\s*color:\s*var\(--color-text-primary\)/)
  assert.match(css, /@custom-variant dark/)
  assert.match(css, /\.map-preview-pattern/)
  assert.match(css, /\.map-picker-pattern/)
})

test('index applies a saved theme before the app loads and defaults to light', async () => {
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8')
  assert.match(html, /<html[^>]+data-theme="light"/)
  assert.ok(html.indexOf("window.localStorage.getItem('tahedig.theme')") < html.indexOf('</head>'))
  assert.ok(
    html.indexOf("window.localStorage.getItem('tahedig.theme')") < html.indexOf('/src/main.tsx'),
  )

  const darkDom = new JSDOM(html, {
    url: 'https://app.example.test/',
    runScripts: 'dangerously',
    beforeParse(window) {
      window.localStorage.setItem(themeKey, 'dark')
    },
  })
  assert.equal(darkDom.window.document.documentElement.dataset.theme, 'dark')
  darkDom.window.close()

  const defaultDom = new JSDOM(html, {
    url: 'https://app.example.test/',
    runScripts: 'dangerously',
  })
  assert.equal(defaultDom.window.document.documentElement.dataset.theme, 'light')
  defaultDom.window.close()
})

test('theme is off by default, persists locally, and syncs storage changes', async () => {
  const dom = createDom()
  const restore = installDom(dom)
  try {
    const fresh = await vite.ssrLoadModule('/src/features/theme/theme.ts?storage-test')
    assert.equal(fresh.getTheme(), 'light')
    assert.equal(fresh.initializeTheme(), 'light')
    assert.equal(dom.window.document.documentElement.dataset.theme, 'light')

    fresh.setTheme('dark')
    assert.equal(fresh.getTheme(), 'dark')
    assert.equal(dom.window.localStorage.getItem(themeKey), 'dark')
    assert.equal(dom.window.document.documentElement.dataset.theme, 'dark')

    dom.window.dispatchEvent(
      new dom.window.StorageEvent('storage', { key: themeKey, newValue: 'light' }),
    )
    assert.equal(fresh.getTheme(), 'light')
    assert.equal(dom.window.document.documentElement.dataset.theme, 'light')

    dom.window.localStorage.setItem(themeKey, 'dark')
    const reloaded = await vite.ssrLoadModule('/src/features/theme/theme.ts?reload-test')
    assert.equal(reloaded.initializeTheme(), 'dark')
    assert.equal(dom.window.document.documentElement.dataset.theme, 'dark')
  } finally {
    restore()
  }
})

test('dark mode remains available when profile data cannot load', async () => {
  const dom = createDom()
  const restore = installDom(dom)
  const originalGetCurrent = profileApi.getCurrent
  let root

  try {
    themeModule.setTheme('light')
    profileApi.getCurrent = async () => {
      throw new Error('offline')
    }
    root = createRoot(dom.window.document.getElementById('root'))
    await act(async () => {
      root.render(
        React.createElement(
          MemoryRouter,
          { initialEntries: ['/profile'] },
          React.createElement(ProfilePage),
        ),
      )
    })

    const input = dom.window.document.getElementById('dark-mode-toggle')
    assert.ok(input)
    assert.equal(input.getAttribute('aria-label'), 'حالت تاریک')
    assert.equal(input.checked, false)
    assert.match(dom.window.document.body.textContent, /اطلاعات پروفایل بارگذاری نشد/)
  } finally {
    if (root) await act(async () => root.unmount())
    profileApi.getCurrent = originalGetCurrent
    restore()
  }
})

test('profile switch sits below notifications and updates the global theme immediately', async () => {
  const dom = createDom()
  const restore = installDom(dom)
  const originalGetCurrent = profileApi.getCurrent
  const originalListOrders = orderService.listMyOrders
  let root

  try {
    themeModule.setTheme('light')
    dom.window.localStorage.removeItem(themeKey)
    profileApi.getCurrent = async () => ({
      id: 'customer-1',
      firstName: 'لیلا',
      lastName: 'علیزاده',
      displayName: 'لیلا علیزاده',
      phoneNumber: '۰۹۱۲۱۲۳۴۵۶۷',
      phoneVerified: true,
    })
    orderService.listMyOrders = async () => ({ orders: [], next_cursor: null })

    root = createRoot(dom.window.document.getElementById('root'))
    await act(async () => {
      root.render(
        React.createElement(
          MemoryRouter,
          { initialEntries: ['/profile'] },
          React.createElement(ProfilePage),
        ),
      )
    })

    const input = dom.window.document.getElementById('dark-mode-toggle')
    assert.ok(input)
    assert.equal(input.getAttribute('role'), 'switch')
    assert.equal(input.checked, false)
    assert.equal(input.getAttribute('aria-checked'), 'false')
    assert.match(input.closest('label').textContent, /حالت تاریک/)

    const notificationSection = dom.window.document
      .getElementById('notifications-title')
      ?.closest('section')
    assert.ok(notificationSection)
    assert.match(notificationSection.textContent, /یادآوری تحویل/)
    assert.match(notificationSection.textContent, /اعلان موجودی/)
    assert.ok(
      notificationSection.textContent.indexOf('اعلان موجودی') <
        notificationSection.textContent.indexOf('حالت تاریک'),
    )

    await act(async () => input.click())
    assert.equal(input.checked, true)
    assert.equal(input.getAttribute('aria-checked'), 'true')
    assert.equal(dom.window.document.documentElement.dataset.theme, 'dark')
    assert.equal(dom.window.localStorage.getItem(themeKey), 'dark')

    await act(async () => input.click())
    assert.equal(input.checked, false)
    assert.equal(dom.window.document.documentElement.dataset.theme, 'light')
    assert.equal(dom.window.localStorage.getItem(themeKey), 'light')
  } finally {
    if (root) await act(async () => root.unmount())
    profileApi.getCurrent = originalGetCurrent
    orderService.listMyOrders = originalListOrders
    restore()
  }
})
