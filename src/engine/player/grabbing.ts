import { setFlag } from '../../game/logic'
import { G } from '../../game/store'
import type { Prop } from '../ctx'
import { X, makeNoise } from '../ctx'
import { camForward } from './body'
import { _d, _f, _t } from './vectors'

// ───── хват физических объектов ─────
export function tryGrab() {
  const P = X.player
  const s = G()
  if (P.held) {
    releaseHeld(false)
    return
  }
  camForward(_f)
  const hit = X.phys.raycast(X.camera.position, _f, 3.6, P.body, (c) => X.phys.owners.get(c.handle)?.kind !== 'actor')
  if (!hit || hit.owner?.kind !== 'prop') return
  const pr = hit.owner.ref as Prop
  if (pr.kind === 'grenade') return
  const max = 25 + 22 * s.character.special.S
  if (pr.mass > max) {
    s.note(`Слишком тяжело (${Math.round(pr.mass)} кг; ваш предел ≈ ${max} кг — нужна Сила)`, 'warn')
    return
  }
  P.held = pr
  pr.held = true
  pr.moved = true
  setFlag('tut_grab')
  pr.body.setAngularDamping(6)
  pr.body.wakeUp()
}

export function releaseHeld(throwIt: boolean) {
  const P = X.player
  const pr = P.held
  if (!pr) return
  P.held = null
  pr.held = false
  pr.body.setAngularDamping(0.5)
  if (throwIt) {
    camForward(_f)
    const S = G().character.special.S
    const v = Math.max(3, Math.min(16, (7 + S * 1.6) * Math.sqrt(25 / Math.max(5, pr.mass)) * 1.3))
    pr.body.setLinvel({ x: _f.x * v, y: _f.y * v + 1, z: _f.z * v }, true)
    makeNoise(P.pos, 20)
  }
}

export function updateHeld() {
  const P = X.player
  const pr = P.held
  if (!pr) return
  if (pr.dead) {
    P.held = null
    return
  }
  camForward(_f)
  const size = pr.kind === 'crate' ? 1.5 : 1.2
  _t.copy(X.camera.position).addScaledVector(_f, size + 0.4)
  _t.y = Math.max(_t.y, P.pos.y - 0.35)
  const t = pr.body.translation()
  _d.set(_t.x - t.x, _t.y - t.y, _t.z - t.z)
  if (_d.length() > 3.4 || pr.dead) {
    releaseHeld(false)
    return
  }
  // не поднимаем то, на чём стоим
  const below = P.pos.y - 0.9 - t.y
  if (Math.abs(t.x - P.pos.x) < 0.7 && Math.abs(t.z - P.pos.z) < 0.7 && below > -0.2 && below < 1.2) {
    releaseHeld(false)
    return
  }
  const k = 12
  pr.body.setLinvel({ x: _d.x * k, y: _d.y * k, z: _d.z * k }, true)
  pr.body.setAngvel({ x: 0, y: 0, z: 0 }, true)
}
