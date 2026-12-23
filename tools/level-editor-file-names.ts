const validLevelName = (value: string) => /^[a-zA-Z0-9_-]{1,64}$/.test(value)

function candidateWithSuffix(base: string, suffix: string) {
  return `${base.slice(0, 64 - suffix.length)}${suffix}`
}

/** Pick an unused filename for a new level without overwriting any repository entry. */
export function suggestNewLevelName(existingNames: string[], base = 'new-level') {
  const safeBase = validLevelName(base) ? base : 'level'
  const existing = new Set(existingNames)
  for (let index = 1; index < 100_000; index++) {
    const suffix = index === 1 ? '' : `-${index}`
    const candidate = candidateWithSuffix(safeBase, suffix)
    if (!existing.has(candidate)) return candidate
  }
  throw new Error('No available level filename')
}

/** Pick an unused copy filename, truncating the base before the 64-character filesystem limit. */
export function suggestLevelCopyName(base: string, existingNames: string[]) {
  const safeBase = validLevelName(base) ? base : 'level'
  const existing = new Set(existingNames)
  for (let index = 1; index < 100_000; index++) {
    const suffix = index === 1 ? '-copy' : `-copy-${index}`
    const candidate = candidateWithSuffix(safeBase, suffix)
    if (!existing.has(candidate)) return candidate
  }
  throw new Error('No available level copy filename')
}
