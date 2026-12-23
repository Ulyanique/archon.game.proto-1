interface DamageableProp {
  hp: number
  dead?: boolean
  destructible?: boolean
}

/** Apply damage only to explicitly breakable props; return true on the first breaking hit. */
export function damagePropHealth(prop: DamageableProp, amount: number) {
  if (!prop.destructible || prop.dead || !Number.isFinite(amount) || amount <= 0) return false
  prop.hp = Math.max(0, prop.hp - amount)
  return prop.hp === 0
}

export function crateDurability(kind: string, size: number) {
  if (kind === 'metal') return null
  const safeSize = Number.isFinite(size) ? Math.max(0.25, Math.min(4, size)) : 1
  return Math.round(80 * safeSize)
}
