export function fmtTime(h: number): string {
  const hh = Math.floor(((h % 24) + 24) % 24)
  const mm = Math.floor((h - Math.floor(h)) * 60)
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`
}
