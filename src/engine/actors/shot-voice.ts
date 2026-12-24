interface Gun { rpm: number; range: number; vel: number; pellets?: number }
/** Голос выстрела по данным оружия: на слух понятно, кто стреляет и чем он опасен. */
export function shotVoice(kind: string | undefined, gun: Gun): 'drone' | 'shotgun' | 'energy' | 'sniper' | 'auto' | 'rifle' {
  if (kind === 'drone' || kind === 'turret') return 'drone'
  if ((gun.pellets ?? 1) > 1) return 'shotgun'
  if (gun.vel < 150) return 'energy'
  if (gun.range >= 100 && gun.rpm < 80) return 'sniper'
  return gun.rpm >= 200 ? 'auto' : 'rifle'
}
