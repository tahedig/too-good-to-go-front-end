import { useState } from 'react'
import { Package } from 'lucide-react'
import { sanitizeImageUrl } from '@/lib/sanitize'

export function VendorReservationImage({ src, className }: { src: string; className: string }) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null)
  const safeSrc = sanitizeImageUrl(src)

  return (
    <div
      className={`min-w-0 overflow-hidden rounded-md bg-surface-secondary ${className}`}
      aria-hidden="true"
    >
      {safeSrc && failedSrc !== safeSrc ? (
        <img
          src={safeSrc}
          alt=""
          className="size-full object-cover"
          onError={() => setFailedSrc(safeSrc)}
        />
      ) : (
        <div className="grid size-full place-items-center text-text-secondary">
          <Package className="size-8" strokeWidth={1.5} />
        </div>
      )}
    </div>
  )
}
