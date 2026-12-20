const FREQUENCY = 5.5
const DAMPING = 0.58
const MAX_OFFSET = 0.14
const OMEGA = FREQUENCY * Math.PI * 2

/** Cosmetic-only spring offset; it never changes the actor's Rapier body or AI position. */
export class ActorHitResponse {
  readonly offset = { x: 0, z: 0 }
  private x = 0
  private z = 0
  private vx = 0
  private vz = 0

  kick(dirX: number, dirZ: number, strength: number) {
    if (!(strength > 0) || !Number.isFinite(strength)) return
    const length = Math.hypot(dirX, dirZ)
    if (!(length > 1e-6) || !Number.isFinite(length)) return
    const impulse = Math.min(MAX_OFFSET, strength) * OMEGA * 0.62
    this.vx += (dirX / length) * impulse
    this.vz += (dirZ / length) * impulse
    const speed = Math.hypot(this.vx, this.vz)
    const maxSpeed = MAX_OFFSET * OMEGA * 2
    if (speed > maxSpeed) {
      this.vx *= maxSpeed / speed
      this.vz *= maxSpeed / speed
    }
  }

  update(dt: number) {
    if (!(dt > 0) || !Number.isFinite(dt)) return this.offset
    ;[this.x, this.vx] = stepSpring(this.x, this.vx, dt)
    ;[this.z, this.vz] = stepSpring(this.z, this.vz, dt)
    const distance = Math.hypot(this.x, this.z)
    if (distance > MAX_OFFSET) {
      this.x *= MAX_OFFSET / distance
      this.z *= MAX_OFFSET / distance
    }
    if (Math.abs(this.x) + Math.abs(this.z) < 1e-4 && Math.abs(this.vx) + Math.abs(this.vz) < 1e-3) {
      this.x = this.z = this.vx = this.vz = 0
    }
    this.offset.x = this.x
    this.offset.z = this.z
    return this.offset
  }

  clear() {
    this.x = this.z = this.vx = this.vz = 0
    this.offset.x = this.offset.z = 0
  }
}

function stepSpring(value: number, velocity: number, dt: number): [number, number] {
  const decay = Math.exp(-DAMPING * OMEGA * dt)
  const frequency = OMEGA * Math.sqrt(1 - DAMPING * DAMPING)
  const angle = frequency * dt
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  const y = decay * (value * cos + ((velocity + DAMPING * OMEGA * value) / frequency) * sin)
  const v = decay * (velocity * cos - ((DAMPING * OMEGA * velocity + OMEGA * OMEGA * value) / frequency) * sin)
  return [y, v]
}
