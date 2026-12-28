import type { Actor } from '../actors/actor'
import { X } from '../ctx'
import { litLanterns, playerLight, SAFE_RADIUS } from './state'

/** Кто боится света: лабораторные звери и «Эхо». Люди и машины идут на свет. */
const SHY: ReadonlySet<string> = new Set(['hound', 'swarm', 'echo'])
const EDGE = 2.4, FURY = 5
/**
 * Тварь не входит в круг фонаря, пока там стоит игрок, и кружит у границы.
 * Раненая перестаёт бояться на несколько секунд: стрелять из круга безнаказанно не выйдет.
 */
export function holdAtLight(actor: Actor, dt: number, speed: number): boolean {
  if (!litLanterns.length || !playerLight.dark || !SHY.has(actor.def?.id ?? '') || X.now - actor.lastHurt < FURY) return false
  const P = X.player.pos
  for (const lantern of litLanterns) {
    if (Math.hypot(P.x - lantern.x, P.z - lantern.z) > SAFE_RADIUS || Math.abs(P.y - lantern.y) > 4 || Math.abs(actor.pos.y - lantern.y) > 4) continue
    const dx = actor.pos.x - lantern.x, dz = actor.pos.z - lantern.z, distance = Math.hypot(dx, dz) || 0.01
    if (distance > SAFE_RADIUS + EDGE) continue
    // Изнутри пятится, на границе идёт по дуге. Направление обхода у каждой твари своё.
    const side = actor.strafe < 0 ? -1 : 1, ring = SAFE_RADIUS + EDGE * 0.55, turn = distance < SAFE_RADIUS ? 0 : 0.35 * side
    const angle = Math.atan2(dz, dx) + turn
    actor.meleeWindup = 0
    actor.walkTo(lantern.x + Math.cos(angle) * ring, lantern.z + Math.sin(angle) * ring, speed * (distance < SAFE_RADIUS ? 0.9 : 0.35), dt, 0.3)
    actor.faceTarget(P, dt, 7)
    return true
  }
  return false
}
