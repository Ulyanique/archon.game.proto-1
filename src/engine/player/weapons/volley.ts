import * as THREE from 'three'
import { type WeaponDef } from '../../../game/data'
import { derived } from '../../../game/rules'
import { G } from '../../../game/store'
import { fireProjectile } from '../../combat'
import { X } from '../../ctx'
import { camForward } from '../body'
import { _d, _f, _o, _r, _t } from '../vectors'
import { tacticalTarget } from './targeting'
import { vm } from './view-model'

// Снимки состояния передаются из tryFire: не перечитывать store после расхода AP/патрона.
export function fireVolley(w: WeaponDef, cond: number, skill: number, s: ReturnType<typeof G>, P: typeof X.player, tac: boolean) {
  const id = w.id
  const dmg = w.dmg * (0.7 + skill / 160)
  const d = derived(s.character)
  // разброс
  let spread = w.spread * (1.6 - (skill / 100) * 0.9) * (0.7 + (cond < 60 ? (60 - cond) / 100 : 0) + 0.3)
  if (P.aiming) spread *= 0.45
  if (P.moving) spread *= P.sprint ? 2.2 : 1.5
  if (P.crouch) spread *= 0.75
  if (!P.grounded) spread *= 2
  if (w.type === 'sniper' && !P.aiming) spread *= 5
  spread *= 1 - (d.perception - 5) * 0.03
  // точка прицеливания (параллакс: стреляем от дула к точке перекрестия)
  const cam = X.camera.position
  camForward(_f)
  // раскачка снайперского прицела
  if (P.aiming && w.zoom >= 3 && !(P.breath || s.character.perks.includes('sniper'))) {
    const k = 0.0016 * (1.2 - skill / 160)
    _f.x += Math.sin(X.now * 1.3) * k * 20
    _f.y += Math.cos(X.now * 1.7) * k * 20
    _f.normalize()
  }
  let aimedPart: string | undefined
  const tt = tac ? tacticalTarget() : null
  let target: THREE.Vector3
  if (tt) {
    aimedPart = s.aimPart
    if (Math.random() < tt.chance) {
      target = tt.point.clone()
      spread *= 0.15
    } else {
      target = tt.point.clone().add(new THREE.Vector3((Math.random() - 0.5) * 3, (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 3))
      aimedPart = undefined
    }
  } else {
    const hit = X.phys.raycast(cam, _f, 300, P.body)
    target = hit ? hit.point : _t.copy(cam).addScaledVector(_f, 300).clone()
  }
  vm!.muzzle.getWorldPosition(_o)
  if (_o.distanceTo(cam) > 2) _o.copy(cam).addScaledVector(_f, 0.5)
  const n = w.pellets
  for (let i = 0; i < n; i++) {
    _d.copy(target).sub(_o).normalize()
    const sp = (spread * Math.PI) / 180
    const rr = Math.sqrt(Math.random()) * sp,
      a = Math.random() * 6.283
    _r.set(-_d.z, 0, _d.x).normalize()
    _t.crossVectors(_d, _r).normalize()
    _d.addScaledVector(_r, Math.cos(a) * rr)
      .addScaledVector(_t, Math.sin(a) * rr)
      .normalize()
    fireProjectile({
      pos: _o.clone(),
      dir: _d.clone(),
      speed: w.vel,
      dmg,
      owner: 'player',
      gravity: w.gravity,
      color: w.tracer,
      weapon: id,
      mass: w.mass,
      bolt: w.type === 'energy',
      aimedPart,
    })
  }
}
