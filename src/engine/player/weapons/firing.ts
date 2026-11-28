import * as THREE from 'three'
import { type WeaponDef } from '../../../game/data'
import { bus, count, setFlag, skillNow } from '../../../game/logic'
import { derived } from '../../../game/rules'
import { G, useGame } from '../../../game/store'
import type { Actor } from '../../actors'
import { audio } from '../../audio'
import { fireProjectile, impulseProp } from '../../combat'
import type { Prop } from '../../ctx'
import { X, flashLight, makeNoise } from '../../ctx'
import { camForward } from '../body'
import { _d, _f, _o, _r, _t } from '../vectors'
import { currentWeapon, magOf } from './current'
import { reload } from './reload'
import { tacticalTarget } from './targeting'
import { flashMuzzle, vm } from './view-model'

export function tryFire() {
  const P = X.player
  const s = G()
  const w = currentWeapon()
  if (P.dead || P.held) return
  if (P.fireCd > 0 || P.reload > 0 || P.swap > 0.5) return
  if (w.type === 'throw') return
  const tac = s.tactical
  if (tac && s.ap < w.ap) {
    s.note('Недостаточно AP', 'warn')
    P.fireCd = 0.3
    return
  }
  const id = w.id
  if (w.type === 'melee') {
    P.fireCd = 60 / w.rpm
    P.swing = 0.3
    if (tac) useGame.setState({ ap: s.ap - w.ap })
    meleeHit(w)
    return
  }
  const mag = magOf(id)
  if (mag <= 0) {
    audio.sfx('dry')
    P.fireCd = 0.25
    if (count(w.ammo!) > 0) reload()
    return
  }
  if (P.jam) {
    audio.sfx('dry')
    s.note('Осечка! Перезарядите (R)', 'warn')
    P.fireCd = 0.4
    return
  }
  const cond = s.cond[id] ?? 100
  if (cond < 35 && Math.random() < (35 - cond) / 160) {
    P.jam = true
    audio.sfx('dry')
    s.note('Заклинило! Перезарядите (R) — или отремонтируйте оружие', 'bad')
    return
  }
  P.fireCd = 60 / w.rpm
  useGame.setState({
    mags: { ...s.mags, [id]: mag - 1 },
    cond: { ...s.cond, [id]: Math.max(0, cond - 0.12 * (w.type === 'energy' ? 0.4 : 1)) },
  })
  if (tac) useGame.setState({ ap: s.ap - w.ap })
  const skill = skillNow(w.skill)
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
  // отдача, звук, шум, вспышка
  P.recoil = Math.min(2, P.recoil + w.recoil * 0.5)
  P.pitch += w.recoil * 0.0065 * (P.aiming ? 0.7 : 1) * (1.2 - skill / 200)
  P.yaw += (Math.random() - 0.5) * w.recoil * 0.004
  flashMuzzle()
  flashLight(_o, 0xffc070, 7, 0.06)
  audio.shot(w.type, null)
  makeNoise(X.player.pos, w.noise * (w.type === 'energy' ? 1 : 1))
  bus.emit('shot', w.type)
  setFlag('tut_shot')
  if (mag - 1 <= 0 && count(w.ammo!) > 0) setTimeout(() => reload(), 250)
}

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
    a.hit(
      Math.round(dmg * mult * (a.def?.dr ? 1 - Math.min(0.8, a.def.dr * 0.04) : 1)),
      hit.point.y - a.pos.y > a.height * 0.8 ? 'head' : 'torso',
      hit.point,
      _f.clone(),
      'player',
      false,
      2,
    )
    bus.emit('hitmarker', a.dead, false)
    audio.impact(hit.point, 'flesh')
  } else if (o?.kind === 'prop') {
    const pr = o.ref as Prop
    impulseProp(pr, _f, (10 + S * 4) * Math.min(pr.mass, 25) * 0.15 + S * 6, hit.point)
    pr.hp -= dmg
    if (pr.explosive && pr.hp <= 0) pr.fuse = 0.05
    audio.impact(hit.point, 'wood')
  } else audio.impact(hit.point, 'stone')
  makeNoise(P.pos, 30)
}
