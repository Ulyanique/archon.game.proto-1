/** Размеры человека ростом 1,85 м: общие для модели и для расчёта рук. */
export const FIGURE = { hip: 0.9, knee: 0.42, shoulder: 1.425, upperArm: 0.31, foreArm: 0.31, head: 1.7 } as const
export const shoulderWidth = (bulk: number) => 0.205 * bulk
/** Случайность, зависящая только от вида персонажа: один и тот же житель всегда одет одинаково. */
export function wardrobe(...keys: string[]) {
  let state = 2166136261
  for (const letter of keys.join('|')) state = Math.imul(state ^ letter.charCodeAt(0), 16777619)
  return () => {
    state = Math.imul(state ^ (state >>> 15), 2246822507) ^ Math.imul(state ^ (state >>> 13), 3266489909)
    return ((state ^= state >>> 16) >>> 0) / 4294967296
  }
}
