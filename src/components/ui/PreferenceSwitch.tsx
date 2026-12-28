export function PreferenceSwitch({
  label,
  checked,
  onChange,
  disabled = false,
  describedBy,
}: {
  label: string
  checked: boolean
  onChange?: (checked: boolean) => void
  disabled?: boolean
  describedBy?: string
}) {
  return (
    <label
      className={`flex min-h-12 items-center justify-between gap-4 ${disabled ? 'cursor-not-allowed' : 'cursor-pointer'}`}
    >
      <span className="text-body-md text-text-primary">{label}</span>
      <span className="relative inline-flex shrink-0">
        <input
          type="checkbox"
          role="switch"
          aria-label={label}
          aria-checked={checked}
          aria-describedby={describedBy}
          checked={checked}
          disabled={disabled}
          onChange={(event) => onChange?.(event.target.checked)}
          className="peer sr-only"
        />
        <span
          aria-hidden="true"
          className="relative h-7 w-12 rounded-full bg-[#D5CFC4] transition-colors after:absolute after:left-1 after:top-1 after:size-5 after:rounded-full after:bg-white after:transition-transform peer-checked:bg-primary peer-checked:after:translate-x-5 peer-disabled:opacity-50 peer-focus-visible:outline-3 peer-focus-visible:outline-focus peer-focus-visible:outline-offset-2 dark:bg-surface-secondary motion-reduce:transition-none motion-reduce:after:transition-none"
        />
      </span>
    </label>
  )
}
