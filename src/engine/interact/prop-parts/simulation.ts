import * as THREE from 'three'
import { explode } from '../../combat'
import { X } from '../../ctx'

import { removeProp } from './removal'

export function syncProps() {
  for (const p of X.props) {
    if (p.held || !p.body.isSleeping()) {
      p.prevP.copy(p.curP)
      p.prevQ.copy(p.curQ)
      const t = p.body.translation(),
        r = p.body.rotation()
      p.curP.set(t.x, t.y, t.z)
      p.curQ.set(r.x, r.y, r.z, r.w)
    } else {
      p.prevP.copy(p.curP)
      p.prevQ.copy(p.curQ)
    }
  }
}

export function renderProps(alpha: number) {
  for (const p of X.props) {
    p.mesh.position.lerpVectors(p.prevP, p.curP, alpha)
    p.mesh.quaternion.slerpQuaternions(p.prevQ, p.curQ, alpha)
  }
}

export function stepPropLogic(dt: number) {
  for (const p of [...X.props]) {
    if (p.dead) continue
    if (p.fuse !== undefined) {
      p.fuse -= dt
      if (p.fuse <= 0) {
        const t = p.body.translation()
        const pos = new THREE.Vector3(t.x, t.y + 0.1, t.z)
        const grenade = p.kind === 'grenade'
        removeProp(p)
        X.propMods[p.id] = [0, -9999, 0]
        explode(pos, grenade ? 8 : 7, grenade ? 130 : 100, grenade ? 'player' : 'prop')
        continue
      }
    }
    if ((p.kind === 'item' && X.now - p.born > 900) || (p.kind === 'corpse' && X.now - p.born > 240)) {
      removeProp(p)
      continue
    }
    const t = p.body.translation()
    if (t.y < -400) removeProp(p)
  }
}
