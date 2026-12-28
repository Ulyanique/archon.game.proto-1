import { type WeaponDef } from '../../../game/data'
import { bus, skillNow } from '../../../game/logic'
import { G } from '../../../game/store'
import type { Actor } from '../../actors'
import { audio } from '../../audio'
import { impactKind } from '../../surfaces/contact'
import { impulseProp } from '../../combat'
import { breakProp } from '../../combat/prop-break'
import { damagePropHealth } from '../../interact/prop-parts/durability'
import type { Prop } from '../../ctx'
import { X, makeNoise } from '../../ctx'
import { camForward } from '../body'
import { _f } from '../vectors'

export function meleeHit(w: WeaponDef) {
  const P = X.player
  const s = G()
  const cam = X.camera.position
  camForward(_f)
  audio.shot('melee', null)
  const hit = X.phys.raycast(cam, _f, w.range, P.body)
  if (!hit) return
  const S = s.character.special.S
  const dmg = w.dmg * (0.8 + S * 0.08) * (0.7 + skillNow(w.skill) / 160)
  const o = hit.owner
  if (o?.kind === 'actor') {
    const a = o.ref as Actor
    if (a.kind === 'companion') return
    const mult = a.unaware() && P.crouch ? (G().character.perks.includes('ghost') ? 3 : 2) : 1
    const final = Math.round(dmg * mult * (a.def?.dr ? 1 - Math.min(0.8, a.def.dr * 0.04) : 1))
    a.hit(
      final,
      hit.point.y - a.pos.y > a.height * 0.8 ? 'head' : 'torso',
      hit.point,
      _f.clone(),
      'player',
      false,
      2,
    )
    bus.emit('hitmarker', a.dead, false, final)
    audio.impact(hit.point, impactKind(o))
  } else if (o?.kind === 'prop') {
    const pr = o.ref as Prop
    impulseProp(pr, _f, (10 + S * 4) * Math.min(pr.mass, 25) * 0.15 + S * 6, hit.point)
    if (pr.explosive) {
      pr.hp -= dmg
      if (pr.hp <= 0) pr.fuse = 0.05
    }
    if (damagePropHealth(pr, dmg)) breakProp(pr, hit.point, _f)
    else audio.impact(hit.point, impactKind(o))
  } else audio.impact(hit.point, impactKind(o))
  makeNoise(P.pos, 30)
}
