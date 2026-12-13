const SCHEME_PREFIX_RE = /^([a-zA-Z][a-zA-Z0-9+.-]*):/
const SAFE_RASTER_DATA_IMAGE_RE =
  /^data:image\/(?:png|jpeg|jpg|webp|gif|avif);base64,[a-zA-Z0-9+/=]+$/i
const SAFE_TEL_CHARS_RE = /[^0-9+\-().*#\s]/g

const DEFAULT_HREF_SCHEMES = new Set(['http:', 'https:', 'mailto:', 'tel:'])
const DEFAULT_IMAGE_SCHEMES = new Set(['http:', 'https:'])

// Strip ASCII control characters (tabs, newlines, null bytes) that browsers ignore in schemes like `java\tscript:`.
function stripControlChars(value: string): string {
  let result = ''
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i)
    if (code >= 32 && code !== 127) {
      result += value[i]
    }
  }
  return result
}

function normalizeRawUrl(rawUrl: string | null | undefined): string {
  if (typeof rawUrl !== 'string') return ''
  return stripControlChars(rawUrl).trim()
}

function isUnsafeNetworkPath(url: string): boolean {
  return url.startsWith('//') || url.startsWith('\\\\') || url.startsWith('/\\')
}

function isSafeRelativeUrl(url: string): boolean {
  if (isUnsafeNetworkPath(url)) {
    return false
  }
  return (
    url.startsWith('/') ||
    url.startsWith('./') ||
    url.startsWith('../') ||
    url.startsWith('?') ||
    url.startsWith('#')
  )
}

export interface SanitizeHrefOptions {
  allowedSchemes?: ReadonlySet<string>
  fallback?: string
}

/**
 * Sanitizes a URL for use in `<a href>` or navigation links.
 * Allows relative paths and safe schemes (`http:`, `https:`, `mailto:`, `tel:` by default),
 * blocking `javascript:`, `vbscript:`, `data:`, and protocol-relative `//` URLs.
 */
export function sanitizeHref(
  rawUrl: string | null | undefined,
  options: SanitizeHrefOptions = {},
): string | undefined {
  const { allowedSchemes = DEFAULT_HREF_SCHEMES, fallback } = options
  const normalized = normalizeRawUrl(rawUrl)
  if (!normalized || isUnsafeNetworkPath(normalized)) return fallback

  if (isSafeRelativeUrl(normalized)) {
    return normalized
  }

  const schemeMatch = SCHEME_PREFIX_RE.exec(normalized)
  if (!schemeMatch) {
    // Reject bare strings with colons/backslashes that could be parsed ambiguously, allow plain relative segments.
    if (normalized.includes(':') || normalized.includes('\\')) {
      return fallback
    }
    return normalized
  }

  const scheme = `${schemeMatch[1].toLowerCase()}:`
  if (!allowedSchemes.has(scheme)) {
    return fallback
  }

  return normalized
}

export interface SanitizeImageUrlOptions {
  allowBlob?: boolean
  fallback?: string
}

/**
 * Sanitizes an image URL for `<img src>` or CSS `url(...)`.
 * Allows relative paths, `http:`, `https:`, optional `blob:` (local object URLs),
 * and base64 raster `data:image/*` URLs while blocking `data:image/svg+xml` and script schemes.
 */
export function sanitizeImageUrl(
  rawUrl: string | null | undefined,
  options: SanitizeImageUrlOptions = {},
): string | undefined {
  const { allowBlob = false, fallback } = options
  const normalized = normalizeRawUrl(rawUrl)
  if (!normalized || isUnsafeNetworkPath(normalized)) return fallback

  if (isSafeRelativeUrl(normalized)) {
    return normalized
  }

  if (SAFE_RASTER_DATA_IMAGE_RE.test(normalized)) {
    return normalized
  }

  const schemeMatch = SCHEME_PREFIX_RE.exec(normalized)
  if (!schemeMatch) {
    if (normalized.includes(':') || normalized.includes('\\')) {
      return fallback
    }
    return normalized
  }

  const scheme = `${schemeMatch[1].toLowerCase()}:`
  if (DEFAULT_IMAGE_SCHEMES.has(scheme)) {
    return normalized
  }
  if (allowBlob && scheme === 'blob:') {
    return normalized
  }

  return fallback
}

/**
 * Sanitizes an image URL and wraps it safely for CSS `backgroundImage: url("...")`.
 */
export function sanitizeCssUrl(
  rawUrl: string | null | undefined,
  options: SanitizeImageUrlOptions = {},
): string | undefined {
  const safeUrl = sanitizeImageUrl(rawUrl, options)
  if (!safeUrl) return undefined
  const escaped = safeUrl.replace(/[\\"'()]/g, (ch) => `\\${ch}`)
  return `url("${escaped}")`
}

/**
 * Sanitizes a phone number into a safe `tel:` href.
 */
export function sanitizeTelHref(rawPhone: string | null | undefined): string | undefined {
  if (typeof rawPhone !== 'string') return undefined
  const normalized = stripControlChars(rawPhone).trim()
  if (!normalized || SCHEME_PREFIX_RE.test(normalized)) return undefined
  const cleaned = normalized.replace(SAFE_TEL_CHARS_RE, '').trim()
  if (!cleaned || !/[0-9]/.test(cleaned)) return undefined
  return `tel:${cleaned}`
}

/**
 * Validates an internal `returnTo` redirect path to prevent open redirects or `javascript:` URIs.
 */
export function sanitizeReturnTo(rawPath: string | null | undefined, fallback = '/'): string {
  const normalized = normalizeRawUrl(rawPath)
  if (!normalized) return fallback
  if (!normalized.startsWith('/') || normalized.startsWith('//') || normalized.startsWith('/\\')) {
    return fallback
  }
  if (normalized.includes('\\')) return fallback
  return normalized
}

const DANGEROUS_BLOCK_TAGS_RE =
  /<\s*(script|style|iframe|object|embed|svg|math|form|base|meta|link)\b[^>]*>[\s\S]*?<\s*\/\s*\1\s*>|<\s*(script|style|iframe|object|embed|svg|math|form|base|meta|link)\b[^>]*\/?\s*>/gi
const EVENT_HANDLER_ATTR_RE = /\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi
const DANGEROUS_ATTR_NAMES_RE = /\s+(?:srcdoc|formaction)\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi
const URL_ATTR_RE = /\b(href|src|action|xlink:href)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi

/**
 * Strips all HTML tags from a string for plain-text rendering contexts.
 */
export function stripHtml(rawHtml: string | null | undefined): string {
  if (typeof rawHtml !== 'string') return ''
  return stripControlChars(rawHtml.replace(DANGEROUS_BLOCK_TAGS_RE, '').replace(/<[^>]+>/g, '')).trim()
}

/**
 * Defense-in-depth HTML sanitizer that removes active/executable tags, inline event handlers,
 * and unsafe URL schemes in `href`/`src` attributes.
 */
export function sanitizeHtml(rawHtml: string | null | undefined): string {
  if (typeof rawHtml !== 'string') return ''
  return rawHtml
    .replace(DANGEROUS_BLOCK_TAGS_RE, '')
    .replace(EVENT_HANDLER_ATTR_RE, '')
    .replace(DANGEROUS_ATTR_NAMES_RE, '')
    .replace(URL_ATTR_RE, (_match, attr: string, dq?: string, sq?: string, bare?: string) => {
      const value = dq ?? sq ?? bare ?? ''
      const safe =
        attr.toLowerCase() === 'src' ? sanitizeImageUrl(value) : sanitizeHref(value)
      if (!safe) return `${attr}="#"`
      return `${attr}="${safe.replace(/"/g, '&quot;')}"`
    })
}
