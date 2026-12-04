export function publicStoreSlug(name: string): string {
  return (
    name
      .normalize('NFKC')
      .trim()
      .toLocaleLowerCase('fa-IR')
      .replace(/[^\p{L}\p{N}]+/gu, '-')
      .replace(/^-+|-+$/g, '') || 'store'
  )
}

export function publicStorePath(id: string, name: string): string {
  return `/stores/${encodeURIComponent(publicStoreSlug(name))}/${encodeURIComponent(id)}`
}
