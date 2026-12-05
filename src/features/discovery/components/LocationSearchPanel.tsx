import { LocateFixed, MapPin } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { InlineAlert } from '@/components/ui/InlineAlert'
import { SearchField } from '@/components/ui/SearchField'
import type { LocationLookupItem } from '@/services/catalogueService'

interface LocationSearchPanelProps {
  query: string
  onQueryChange: (value: string) => void
  results: LocationLookupItem[]
  searching: boolean
  locating: boolean
  error?: string
  onSelect: (location: LocationLookupItem) => void
  onUseCurrentLocation: () => void
}

export function LocationSearchPanel({
  query,
  onQueryChange,
  results,
  searching,
  locating,
  error,
  onSelect,
  onUseCurrentLocation,
}: LocationSearchPanelProps) {
  const trimmedQuery = query.trim()

  return (
    <div className="space-y-4">
      <SearchField
        label="جستجوی شهر یا محله"
        placeholder="مثلاً تهران، ولیعصر"
        value={query}
        onChange={(event) => onQueryChange(event.target.value)}
        onClear={() => onQueryChange('')}
      />

      <Button
        variant="secondary"
        fullWidth
        icon={<LocateFixed strokeWidth={1.75} />}
        disabled={locating}
        onClick={onUseCurrentLocation}
      >
        {locating ? 'در حال پیدا کردن موقعیت…' : 'استفاده از موقعیت فعلی من'}
      </Button>

      {error && <InlineAlert tone="error">{error}</InlineAlert>}

      {searching && (
        <p role="status" className="text-body-md text-text-secondary">
          در حال جستجوی موقعیت…
        </p>
      )}

      {!searching && trimmedQuery && results.length === 0 && !error && (
        <p className="rounded-lg bg-surface-secondary p-4 text-body-md text-text-secondary">
          موقعیتی با این نام پیدا نشد.
        </p>
      )}

      {results.length > 0 && (
        <ul className="max-h-72 space-y-2 overflow-y-auto" aria-label="نتایج جستجوی موقعیت">
          {results.map((result) => (
            <li key={result.id ?? `${result.latitude}-${result.longitude}`}>
              <button
                type="button"
                onClick={() => onSelect(result)}
                className="flex min-h-16 w-full items-start gap-3 rounded-lg border border-border-default bg-surface p-3 text-start transition-colors hover:border-primary hover:bg-primary-subtle"
              >
                <MapPin className="mt-0.5 size-5 shrink-0 text-primary" strokeWidth={1.75} />
                <span className="min-w-0 flex-1">
                  <span className="block text-label-md text-primary">{result.location_name}</span>
                  {result.address && result.address !== result.location_name && (
                    <span className="mt-1 block text-caption leading-5 text-text-secondary">
                      {result.address}
                    </span>
                  )}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
