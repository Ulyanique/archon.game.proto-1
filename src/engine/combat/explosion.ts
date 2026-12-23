import * as THREE from 'three'
import { bus } from '../../game/logic'
import { audio } from '../audio'
import { X, flashLight, makeNoise, sparks } from '../ctx'
import { damagePlayer } from './damage'
import { damagePropHealth } from '../interact/prop-parts/durability'
import { breakProp } from './prop-break'
import { _v, _w } from './resources'

export function explode(pos: THREE.Vector3, radius: number, dmg: number, by: 'player' | 'enemy' | 'prop') {
  const blast = new THREE.Mesh(
    new THREE.SphereGeometry(1, 12, 8),
    new THREE.MeshBasicMaterial({ color: 0xffa050, transparent: true, opacity: 0.6, fog: false, depthWrite: false }),
  )
  blast.position.copy(pos)
  X.scene.add(blast)
  X.fxMeshes.push({ m: blast, t: 0, life: 0.4, vel: new THREE.Vector3(), kind: 'blast' })
  sparks(pos, new THREE.Vector3(0, 1, 0), 0xffa040, 26, 12)
  flashLight(pos.clone().add(new THREE.Vector3(0, 0.6, 0)), 0xffa050, 90, 0.45)
  audio.explosion(pos)
  makeNoise(pos, 140)
  const up = new THREE.Vector3(0, 0.5, 0)
  for (const a of [...X.actors]) {
    if (a.dead) continue
    const d = a.pos.distanceTo(pos)
    if (d > radius) continue
    if (!X.phys.los(pos.clone().add(up), a.pos.clone().add(up.clone().multiplyScalar(2)))) continue
    const f = 1 - d / radius
    const dir = a.pos.clone().sub(pos).setY(0.3).normalize()
    const dealt = Math.round(dmg * f * (a.def?.machine ? 0.9 : 1))
    a.hit(
      dealt,
      'torso',
      a.pos.clone().add(new THREE.Vector3(0, 1, 0)),
      dir,
      by === 'player' ? 'player' : 'enemy',
      false,
      300 * f,
    )
    if (by === 'player') bus.emit('hitmarker', a.dead, false, dealt)
  }
  for (const pr of [...X.props]) {
    if (pr.dead && !pr.corpse) continue
    const t = pr.body.translation()
    const pv = _v.set(t.x, t.y, t.z)
    const d = pv.distanceTo(pos)
    if (d > radius * 1.2) continue
    const f = Math.max(0, 1 - d / (radius * 1.2))
    const dir = _w.copy(pv).sub(pos)
    dir.y += 0.4
    dir.normalize()
    pr.body.applyImpulse({ x: dir.x * pr.mass * 14 * f, y: dir.y * pr.mass * 14 * f, z: dir.z * pr.mass * 14 * f }, true)
    pr.moved = true
    if (pr.explosive && !pr.dead && pr.fuse === undefined && d > 0.5) pr.fuse = 0.12 + d * 0.05
    if (damagePropHealth(pr, dmg * f)) breakProp(pr, pv, dir)
  }
  const P = X.player
  const pd = P.pos.distanceTo(pos)
  if (pd < radius) {
    const f = 1 - pd / radius
    if (X.phys.los(pos.clone().add(up), P.pos)) damagePlayer(dmg * f * 0.6, pos)
    const dir = P.pos.clone().sub(pos).setY(0).normalize()
    P.vel.addScaledVector(dir, 9 * f)
    P.vel.y += 5 * f
    P.blind = Math.max(P.blind, f * 1.5)
  }
}
