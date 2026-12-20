import { G } from '../../game/store'
import { X } from '../ctx'
import { deviceMesh } from '../models'
import type { Spec } from '../sites'
import { _p, addInteract, objs } from './registry'

import { breakerExtAction } from './device-actions/breaker-ext'
import { breakerMainAction } from './device-actions/breaker-main'
import { generatorAction } from './device-actions/generator'
import { intercomAction } from './device-actions/intercom'
import { jobsAction } from './device-actions/jobs'
import { medstationAction } from './device-actions/medstation'
import { routerAction } from './device-actions/router'
import { vendingAction } from './device-actions/vending'

// ───────────── устройства ─────────────
export function spawnDevice(s: Spec, key: string, O: ReturnType<typeof objs>) {
  const { g, size } = deviceMesh(s.dev)
  const scale = s.scale ?? 1
  g.scale.setScalar(scale)
  g.position.set(s.x, s.y, s.z)
  g.rotation.y = s.ry
  X.scene.add(g)
  O.meshes.push(g)
  O.cols.push(X.phys.staticBox(s.x, s.y + size[1] * scale / 2, s.z, size[0] * scale / 2, size[1] * scale / 2, size[2] * scale / 2, s.ry, { kind: 'static' }))
  const st = G
  const confirm = { t: 0 }
  const need2 = (msg: string) => {
    if (X.now - confirm.t > 5) {
      confirm.t = X.now
      st().note(msg, 'warn')
      return false
    }
    return true
  }
  const def: Record<string, { prompt: () => string | null; act: () => void }> = {
    generator: generatorAction(),
    jobs: jobsAction(),
    vending: vendingAction(),
    medstation: medstationAction(),
    intercom: intercomAction(s),
    breaker_ext: breakerExtAction(s),
    breaker_main: breakerMainAction(need2),
    router: routerAction(need2),
  }
  const d = def[s.dev]
  if (!d) return
  addInteract(key, {
    id: 'dev:' + s.id,
    kind: 'device',
    radius: Math.max(0.9, size[0] * scale * 0.55),
    pos: () => _p.set(s.x, s.y + size[1] * scale * 0.6, s.z),
    prompt: d.prompt,
    act: d.act,
  })
}
