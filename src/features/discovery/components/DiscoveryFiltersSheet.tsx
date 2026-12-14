import { Check, Info, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import type { FilterOptionDto, HomeCategoryDto } from '@/types/catalogueTypes'
import { formatPrice } from '@/lib/format'
import {
  formatFilterHour,
  type DiscoveryFilters,
  type PickupDay,
} from '@/features/discovery/filters'

type PriceRange = { min: number; max: number }
type TimeRange = { min: number; max: number; step: number }

interface DiscoveryFiltersSheetProps {
  open: boolean
  onClose: () => void
  filters: DiscoveryFilters
  onChange: (filters: DiscoveryFilters) => void
  onApply: () => void
  onClear: () => void
  categories: HomeCategoryDto[]
  allergens: FilterOptionDto[]
  priceRange: PriceRange
  timeRange: TimeRange
  pickupDayRange: { min: number; max: number }
  nearbyRadiusKm: number
  hasLocation: boolean
}

function ToggleChip({
  label,
  selected,
  onClick,
}: {
  label: string
  selected: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={[
        'inline-flex min-h-10 items-center gap-2 rounded-md border px-4 text-[13px] font-semibold transition-colors',
        selected
          ? 'border-primary bg-primary-subtle text-primary'
          : 'border-border-default bg-surface text-primary hover:bg-surface-secondary',
      ].join(' ')}
    >
      {selected && <Check className="size-4 shrink-0" strokeWidth={1.75} />}
      {label}
    </button>
  )
}

function CheckboxOption({
  label,
  checked,
  onChange,
  disabled = false,
}: {
  label: string
  checked: boolean
  onChange: () => void
  disabled?: boolean
}) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-3 text-body-md text-primary has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-50">
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={onChange}
        className="size-6 rounded-sm accent-primary"
      />
      <span>{label}</span>
    </label>
  )
}

function DualRange({
  min,
  max,
  floor,
  ceiling,
  step,
  minLabel,
  maxLabel,
  minimumGap = 0,
  onChange,
}: {
  min: number
  max: number
  floor: number
  ceiling: number
  step: number
  minLabel: string
  maxLabel: string
  minimumGap?: number
  onChange: (min: number, max: number) => void
}) {
  const span = Math.max(ceiling - floor, 1)
  const start = ((min - floor) / span) * 100
  const end = ((max - floor) / span) * 100

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-caption text-text-secondary sm:text-body-md sm:text-text-primary">
        <span>{minLabel}</span>
        <span>{maxLabel}</span>
      </div>
      <div className="relative h-11">
        <div className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-border-default sm:h-7 sm:bg-surface-secondary" />
        <div
          className="absolute top-1/2 h-1 -translate-y-1/2 bg-primary sm:h-7 sm:rounded-full sm:bg-primary-subtle"
          style={{ right: `${start}%`, left: `${100 - end}%` }}
        />
        <input
          aria-label={minLabel}
          type="range"
          min={floor}
          max={ceiling}
          step={step}
          value={min}
          onChange={(event) =>
            onChange(Math.min(Number(event.target.value), max - minimumGap), max)
          }
          className="pointer-events-none absolute inset-0 z-10 h-11 w-full appearance-none bg-transparent accent-primary [&::-moz-range-thumb]:pointer-events-auto [&::-moz-range-thumb]:size-5 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-primary [&::-moz-range-thumb]:bg-surface [&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:size-5 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-primary [&::-webkit-slider-thumb]:bg-surface"
        />
        <input
          aria-label={maxLabel}
          type="range"
          min={floor}
          max={ceiling}
          step={step}
          value={max}
          onChange={(event) =>
            onChange(min, Math.max(Number(event.target.value), min + minimumGap))
          }
          className="pointer-events-none absolute inset-0 z-20 h-11 w-full appearance-none bg-transparent accent-primary [&::-moz-range-thumb]:pointer-events-auto [&::-moz-range-thumb]:size-5 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-primary [&::-moz-range-thumb]:bg-surface [&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:size-5 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-primary [&::-webkit-slider-thumb]:bg-surface"
        />
      </div>
    </div>
  )
}

function SelectedChip({ label, onClear }: { label: string; onClear: () => void }) {
  return (
    <button
      type="button"
      onClick={onClear}
      className="inline-flex min-h-9 items-center gap-1 rounded-full border border-primary bg-primary-subtle px-3 text-[13px] font-semibold text-primary sm:min-h-11 sm:gap-2 sm:rounded-md sm:px-4 sm:text-body-md"
    >
      <X className="size-4 sm:size-5" strokeWidth={1.75} />
      {label}
    </button>
  )
}

const dayOptions: Array<{ value: Exclude<PickupDay, 'any'>; label: string; offset: number }> = [
  { value: 'today', label: 'امروز', offset: 0 },
  { value: 'tomorrow', label: 'فردا', offset: 1 },
  { value: 'day-after', label: 'پس‌فردا', offset: 2 },
]

export function DiscoveryFiltersSheet({
  open,
  onClose,
  filters,
  onChange,
  onApply,
  onClear,
  categories,
  allergens,
  priceRange,
  timeRange,
  pickupDayRange,
  nearbyRadiusKm,
  hasLocation,
}: DiscoveryFiltersSheetProps) {
  const availableDays = dayOptions.filter(
    (day) => day.offset >= pickupDayRange.min && day.offset <= pickupDayRange.max,
  )
  const selectedCategories = categories.filter((category) =>
    filters.categoryIds.includes(category.id),
  )
  const selectedAllergens = allergens.filter((allergen) =>
    filters.excludedAllergens.includes(allergen.value),
  )
  const update = (patch: Partial<DiscoveryFilters>) => onChange({ ...filters, ...patch })
  const toggleCategory = (id: number) =>
    update({
      categoryIds: filters.categoryIds.includes(id)
        ? filters.categoryIds.filter((value) => value !== id)
        : [...filters.categoryIds, id],
    })
  const toggleAllergen = (value: string) =>
    update({
      excludedAllergens: filters.excludedAllergens.includes(value)
        ? filters.excludedAllergens.filter((item) => item !== value)
        : [...filters.excludedAllergens, value],
    })

  const selectedPrice =
    filters.minPrice !== priceRange.min || filters.maxPrice !== priceRange.max
  const selectedTime =
    filters.startHour !== timeRange.min || filters.endHour !== timeRange.max

  return (
    <Modal
      open={open}
      onClose={onClose}
      variant="sheet"
      title="فیلترها"
      className="max-h-[calc(100dvh-64px)] rounded-t-[22px] sm:mx-auto sm:w-[720px] sm:max-w-[720px]"
      headerAction={
        <button
          type="button"
          onClick={onClear}
          className="hidden min-h-11 px-2 text-label-md text-primary sm:block"
        >
          پاک کردن همه
        </button>
      }
      footer={
        <div className="flex flex-col gap-3 sm:flex-row sm:gap-4">
          <Button fullWidth onClick={onApply}>
            اعمال فیلترها
          </Button>
          <Button fullWidth variant="secondary" onClick={onClear}>
            پاک کردن همه
          </Button>
        </div>
      }
    >
      {(selectedCategories.length > 0 ||
        selectedPrice ||
        filters.nearby ||
        filters.pickupDay !== 'any' ||
        selectedTime ||
        selectedAllergens.length > 0) && (
        <div className="flex flex-wrap gap-2 border-b border-border-default pb-4" aria-label="فیلترهای انتخاب‌شده">
          {selectedCategories.map((category) => (
            <SelectedChip key={category.id} label={category.name} onClear={() => toggleCategory(category.id)} />
          ))}
          {selectedPrice && (
            <SelectedChip
              label={`${formatPrice(filters.minPrice)} تا ${formatPrice(filters.maxPrice)}`}
              onClear={() => update({ minPrice: priceRange.min, maxPrice: priceRange.max })}
            />
          )}
          {filters.nearby && <SelectedChip label="نزدیک‌ها" onClear={() => update({ nearby: false })} />}
          {filters.pickupDay !== 'any' && (
            <SelectedChip
              label={availableDays.find((day) => day.value === filters.pickupDay)?.label ?? ''}
              onClear={() => update({ pickupDay: 'any' })}
            />
          )}
          {selectedTime && (
            <SelectedChip
              label={`${formatFilterHour(filters.startHour)} تا ${formatFilterHour(filters.endHour)}`}
              onClear={() => update({ startHour: timeRange.min, endHour: timeRange.max })}
            />
          )}
          {selectedAllergens.map((allergen) => (
            <SelectedChip key={allergen.value} label={`بدون ${allergen.label}`} onClear={() => toggleAllergen(allergen.value)} />
          ))}
        </div>
      )}

      <fieldset className="space-y-4 border-b border-border-default pb-6">
        <legend className="mb-4 text-title-sm text-primary sm:text-title-md">دسته‌بندی</legend>
        <div className="flex flex-wrap gap-2 sm:hidden">
          {categories.map((category) => (
            <ToggleChip
              key={category.id}
              label={category.name}
              selected={filters.categoryIds.includes(category.id)}
              onClick={() => toggleCategory(category.id)}
            />
          ))}
        </div>
        <div className="hidden grid-cols-3 gap-x-3 sm:grid">
          {categories.map((category) => (
            <CheckboxOption
              key={category.id}
              label={category.name}
              checked={filters.categoryIds.includes(category.id)}
              onChange={() => toggleCategory(category.id)}
            />
          ))}
        </div>
      </fieldset>

      <fieldset className="space-y-4 border-b border-border-default pb-6">
        <legend className="mb-4 text-title-sm text-primary sm:text-title-md">قیمت</legend>
        <DualRange
          floor={priceRange.min}
          ceiling={priceRange.max}
          min={filters.minPrice}
          max={filters.maxPrice}
          step={5000}
          minLabel={`از ${formatPrice(filters.minPrice)}`}
          maxLabel={`تا ${formatPrice(filters.maxPrice)}`}
          onChange={(minPrice, maxPrice) => update({ minPrice, maxPrice })}
        />
        <p className="text-caption text-text-secondary sm:text-body-md">
          بازهٔ انتخابی: {formatPrice(filters.minPrice)} تا {formatPrice(filters.maxPrice)}
        </p>
      </fieldset>

      <fieldset className="space-y-4 border-b border-border-default pb-6">
        <legend className="mb-4 text-title-sm text-primary sm:text-title-md">زمان تحویل</legend>
        <div className="flex flex-wrap gap-2 sm:hidden">
          {availableDays.map((day) => (
            <ToggleChip
              key={day.value}
              label={day.label}
              selected={filters.pickupDay === day.value}
              onClick={() =>
                update({ pickupDay: filters.pickupDay === day.value ? 'any' : day.value })
              }
            />
          ))}
        </div>
        <p className="text-body-md text-primary sm:hidden">بازهٔ زمانی</p>
        <DualRange
          floor={timeRange.min}
          ceiling={timeRange.max}
          min={filters.startHour}
          max={filters.endHour}
          step={timeRange.step}
          minimumGap={timeRange.step}
          minLabel={`از ${formatFilterHour(filters.startHour)}`}
          maxLabel={`تا ${formatFilterHour(filters.endHour)}`}
          onChange={(startHour, endHour) => update({ startHour, endHour })}
        />
        <p className="hidden text-body-md text-text-secondary sm:block">
          بازهٔ انتخابی: {formatFilterHour(filters.startHour)} تا {formatFilterHour(filters.endHour)}
        </p>
      </fieldset>

      <fieldset className="space-y-3 border-b border-border-default pb-6">
        <legend className="mb-3 text-title-sm text-primary sm:text-title-md">نزدیکی</legend>
        <CheckboxOption
          label={`فقط پیشنهادهای نزدیک من (تا ${nearbyRadiusKm.toLocaleString('fa-IR')} کیلومتر)`}
          checked={filters.nearby}
          disabled={!hasLocation}
          onChange={() => update({ nearby: !filters.nearby })}
        />
        {!hasLocation && (
          <p className="text-caption text-text-secondary">
            برای استفاده از این فیلتر ابتدا{' '}
            <Link to="/map" className="text-primary underline">
              محدوده را انتخاب کن
            </Link>
            .
          </p>
        )}
      </fieldset>

      <fieldset className="space-y-4">
        <legend className="mb-4 text-title-sm text-primary sm:text-title-md">حذف حساسیت‌زاها</legend>
        <div className="flex items-start gap-2 rounded-md bg-accent-subtle p-3 text-caption text-primary sm:bg-transparent sm:p-0 sm:text-body-md sm:text-text-secondary">
          <Info className="size-6 shrink-0 text-warning" strokeWidth={1.75} />
          <p>اطلاعات حساسیت‌زاها ممکن است کامل نباشد؛ پیش از سفارش با فروشگاه بررسی کنید.</p>
        </div>
        <div className="flex flex-wrap gap-2 sm:hidden">
          {allergens.map((allergen) => (
            <ToggleChip
              key={allergen.value}
              label={allergen.label}
              selected={filters.excludedAllergens.includes(allergen.value)}
              onClick={() => toggleAllergen(allergen.value)}
            />
          ))}
        </div>
        <div className="hidden grid-cols-3 gap-x-3 sm:grid">
          {allergens.map((allergen) => (
            <CheckboxOption
              key={allergen.value}
              label={allergen.label}
              checked={filters.excludedAllergens.includes(allergen.value)}
              onChange={() => toggleAllergen(allergen.value)}
            />
          ))}
        </div>
      </fieldset>
    </Modal>
  )
}
