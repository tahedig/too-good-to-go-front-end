import type { CatalogueSort } from '@/types/catalogueTypes'

export type PickupDay = 'any' | 'today' | 'tomorrow' | 'day-after'

export interface DiscoveryFilters {
  categoryIds: number[]
  sort: CatalogueSort
  minPrice: number
  maxPrice: number
  nearby: boolean
  pickupDay: PickupDay
  startHour: number
  endHour: number
  excludedAllergens: string[]
}

export const baseDiscoveryFilters: DiscoveryFilters = {
  categoryIds: [],
  sort: 'newest',
  minPrice: 0,
  maxPrice: 160000,
  nearby: false,
  pickupDay: 'any',
  startHour: 8,
  endHour: 23,
  excludedAllergens: [],
}

const sortValues: CatalogueSort[] = ['relevance', 'nearest', 'price_asc', 'price_desc', 'newest']

export function isCatalogueSort(value: string | null): value is CatalogueSort {
  return sortValues.some((option) => option === value)
}

export function formatFilterHour(hour: number): string {
  const minutes = Math.round(hour * 60)
  const value = `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`
  return value.replace(/\d/g, (digit) => '۰۱۲۳۴۵۶۷۸۹'[Number(digit)])
}

export function filterHourFromTime(value: string, fallback: number): number {
  const match = /^(\d{2}):(\d{2})$/.exec(value)
  if (!match) return fallback
  return Number(match[1]) + Number(match[2]) / 60
}

export function filterHourToTime(hour: number): string {
  const minutes = Math.round(hour * 60)
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`
}

export function readDiscoveryFilters(
  params: URLSearchParams,
  defaults: DiscoveryFilters,
): DiscoveryFilters {
  const numberParam = (key: string, fallback: number, min: number, max: number) => {
    const raw = params.get(key)
    if (raw === null || raw.trim() === '') return fallback
    const value = Number(raw)
    return Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback
  }
  const minPrice = numberParam('minPrice', defaults.minPrice, defaults.minPrice, defaults.maxPrice)
  const startHour = numberParam(
    'start',
    defaults.startHour,
    0,
    Math.max(0, defaults.endHour - 0.5),
  )
  const sort = params.get('sort')
  const pickupDay = params.get('day')

  return {
    categoryIds: (params.get('categories') ?? '')
      .split(',')
      .map(Number)
      .filter((value) => Number.isInteger(value) && value > 0),
    sort: isCatalogueSort(sort) ? sort : defaults.sort,
    minPrice,
    maxPrice: Math.max(
      minPrice,
      numberParam('maxPrice', defaults.maxPrice, defaults.minPrice, defaults.maxPrice),
    ),
    nearby: params.get('nearby') === '1',
    pickupDay:
      pickupDay === 'today' || pickupDay === 'tomorrow' || pickupDay === 'day-after'
        ? pickupDay
        : 'any',
    startHour,
    endHour: Math.max(
      startHour + 0.5,
      numberParam('end', defaults.endHour, defaults.startHour + 0.5, 23),
    ),
    excludedAllergens: (params.get('allergens') ?? '').split(',').filter(Boolean),
  }
}

export function writeDiscoveryFilters(
  params: URLSearchParams,
  filters: DiscoveryFilters,
  defaults: DiscoveryFilters,
): URLSearchParams {
  const next = new URLSearchParams(params)
  const values: Array<[string, string, string]> = [
    ['sort', filters.sort, defaults.sort],
    ['minPrice', String(filters.minPrice), String(defaults.minPrice)],
    ['maxPrice', String(filters.maxPrice), String(defaults.maxPrice)],
    ['start', String(filters.startHour), String(defaults.startHour)],
    ['end', String(filters.endHour), String(defaults.endHour)],
    ['day', filters.pickupDay, defaults.pickupDay],
  ]

  values.forEach(([key, value, defaultValue]) => {
    if (value === defaultValue) next.delete(key)
    else next.set(key, value)
  })

  if (filters.categoryIds.length) next.set('categories', filters.categoryIds.join(','))
  else next.delete('categories')
  if (filters.excludedAllergens.length)
    next.set('allergens', filters.excludedAllergens.join(','))
  else next.delete('allergens')
  if (filters.nearby) next.set('nearby', '1')
  else next.delete('nearby')

  return next
}

export function pickupDayBounds(
  day: PickupDay,
  timeZone = 'Asia/Tehran',
): { from: string; to: string } | undefined {
  if (day === 'any') return undefined
  const offset = day === 'today' ? 0 : day === 'tomorrow' ? 1 : 2
  const now = new Date()
  const tehranParts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now)
  const parts = Object.fromEntries(tehranParts.map((part) => [part.type, part.value]))
  const date = new Date(`${parts.year}-${parts.month}-${parts.day}T12:00:00+03:30`)
  const formatDate = (dayOffset: number) => {
    const targetDate = new Date(date)
    targetDate.setUTCDate(targetDate.getUTCDate() + dayOffset)
    const targetParts = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(targetDate)
    const target = Object.fromEntries(targetParts.map((part) => [part.type, part.value]))
    return `${target.year}-${target.month}-${target.day}`
  }
  const offsetName = new Intl.DateTimeFormat('en-US', {
    timeZone,
    timeZoneName: 'longOffset',
  })
    .formatToParts(date)
    .find((part) => part.type === 'timeZoneName')?.value
  const offsetMatch = /^GMT([+-])(\d{2}):(\d{2})$/.exec(offsetName ?? '')
  const offsetText = offsetMatch
    ? `${offsetMatch[1]}${offsetMatch[2]}:${offsetMatch[3]}`
    : '+03:30'
  return {
    from: `${formatDate(offset)}T00:00:00${offsetText}`,
    to: `${formatDate(offset + 1)}T00:00:00${offsetText}`,
  }
}

export function activeFilterCount(filters: DiscoveryFilters, defaults: DiscoveryFilters): number {
  return (
    filters.categoryIds.length +
    Number(filters.minPrice !== defaults.minPrice || filters.maxPrice !== defaults.maxPrice) +
    Number(filters.nearby) +
    Number(
      filters.pickupDay !== defaults.pickupDay ||
        filters.startHour !== defaults.startHour ||
        filters.endHour !== defaults.endHour,
    ) +
    filters.excludedAllergens.length
  )
}
