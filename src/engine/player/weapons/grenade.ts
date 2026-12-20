import * as THREE from 'three'
import { WEAPONS } from '../../../game/data'
import { count, removeItem, skillNow } from '../../../game/logic'
import { G, useGame } from '../../../game/store'
import { audio } from '../../audio'
import { X, makeNoise } from '../../ctx'
import { spawnProp } from '../../interact'
import { camForward } from '../body'
import { _f } from '../vectors'

export function throwGrenade() {
  const P = X.player
  const s = G()
  if (count('g_frag') < 1 || P.fireCd > 0 || P.held) return
  const g = WEAPONS.g_frag
  if (s.tactical) {
    if (s.ap < g.ap) {
      s.note('Недостаточно AP', 'warn')
      return
    }
    useGame.setState({ ap: s.ap - g.ap })
  }
  removeItem('g_frag', 1)
  P.fireCd = 0.6
  P.swing = 0.3
  camForward(_f)
  const pos = X.camera.position.clone().addScaledVector(_f, 0.6)
  const p = spawnProp('gren:' + Math.floor(Math.random() * 1e9), 'grenade', 'grenade', pos.x, pos.y - 0.1, pos.z, 1)
  if (!p) return
  p.fuse = 3
  const v = _f
    .clone()
    .multiplyScalar(14 * (0.8 + skillNow('heavy') / 400))
    .add(new THREE.Vector3(P.vel.x, 0, P.vel.z))
  v.y += 2.5
  p.body.setLinvel({ x: v.x, y: v.y, z: v.z }, true)
  p.body.setAngvel({ x: 5, y: 2, z: 0 }, true)
  audio.sfx('click')
  makeNoise(P.pos, 25)
}
