interface MeleeAttacker {
  kind: string
  dead: boolean
  meleeWindup: number
  pos: { x: number; z: number }
  def?: { weapon?: { melee?: boolean } }
}

interface TargetPosition { x: number; z: number }

/** Keep nearby melee enemies from committing overlapping warned attacks on one target. */
export function canStartMeleeWindup(
  attacker: MeleeAttacker,
  actors: readonly MeleeAttacker[],
  target: TargetPosition,
  coordinationRadius = 8,
) {
  const radiusSq = coordinationRadius * coordinationRadius
  return !actors.some((other) => {
    if (other === attacker || other.dead || other.kind !== 'enemy' || !other.def?.weapon?.melee || other.meleeWindup <= 0) return false
    const dx = other.pos.x - target.x
    const dz = other.pos.z - target.z
    return dx * dx + dz * dz <= radiusSq
  })
}
