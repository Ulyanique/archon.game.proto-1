export const MAX_LEVEL = 20

// Кумулятивный XP порог уровня. Кривая намеренно пологая: контент даёт ~2–3 тыс. XP,
// поэтому кап 20 уровня достижим за прохождение + умеренный гринд, а не за 21 000 XP.
export const XP_CURVE = 32

export const xpForLevel = (lvl: number) => lvl * (lvl + 1) * XP_CURVE

export function levelFromXp(xp: number): number {
  let l = 1
  while (l < MAX_LEVEL && xp >= xpForLevel(l)) l++
  return l
}
