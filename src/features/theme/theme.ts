import { useSyncExternalStore } from 'react'

export type Theme = 'light' | 'dark'

// Keep this key in sync with the pre-paint script in index.html.
export const THEME_STORAGE_KEY = 'tahedig.theme'

const listeners = new Set<() => void>()
let currentTheme: Theme | undefined
let storageWindow: Window | undefined

function storedTheme(): Theme | undefined {
  try {
    const value = globalThis.localStorage?.getItem(THEME_STORAGE_KEY)
    return value === 'dark' || value === 'light' ? value : undefined
  } catch {
    return undefined
  }
}

function applyTheme(theme: Theme) {
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.theme = theme
  }
}

function notify() {
  for (const listener of listeners) listener()
}

function handleStorage(event: StorageEvent) {
  if (event.key !== THEME_STORAGE_KEY && event.key !== null) return
  currentTheme = event.newValue === 'dark' ? 'dark' : 'light'
  applyTheme(currentTheme)
  notify()
}

function listenForStorage() {
  const target = typeof window === 'undefined' ? undefined : window
  if (target === storageWindow) return
  storageWindow?.removeEventListener('storage', handleStorage)
  storageWindow = target
  storageWindow?.addEventListener('storage', handleStorage)
}

export function getTheme(): Theme {
  const rootTheme =
    typeof document === 'undefined' ? undefined : document.documentElement.dataset.theme
  currentTheme ??= storedTheme() ?? (rootTheme === 'dark' ? 'dark' : 'light')
  return currentTheme
}

export function initializeTheme(): Theme {
  const theme = getTheme()
  applyTheme(theme)
  listenForStorage()
  return theme
}

export function setTheme(theme: Theme) {
  currentTheme = theme
  applyTheme(theme)
  try {
    globalThis.localStorage?.setItem(THEME_STORAGE_KEY, theme)
  } catch {
    // The setting still works for this visit when browser storage is unavailable.
  }
  notify()
}

function subscribe(listener: () => void) {
  listenForStorage()
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function getServerTheme(): Theme {
  return 'light'
}

export function useTheme(): Theme {
  return useSyncExternalStore(subscribe, getTheme, getServerTheme)
}
