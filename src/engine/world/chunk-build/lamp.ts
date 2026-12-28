import * as THREE from 'three'
import { bulbFixture } from '../../assemblies'
import { boxGeo } from '../../materials'
import { circuitLook, HOME_LAMP, indoorHubMat, lampMats, type LampKind } from '../lighting'
import { _m } from '../streaming-resources'
import type { StaticBuildContext } from './context'
export function buildLamp(ctx: StaticBuildContext) {
  const { s, c, lx, lz, furnMats, push, lampGeos } = ctx
  const lampKey = s.circuit ? `${s.circuit}:${s.kind === 'hub' ? 'indoorHub' : s.kind}` : (s.kind === 'hub' && s.ceil ? 'indoorHub' : s.kind)
  const lampBatch = (lampGeos[lampKey] ??= [])

  // Потолочный светильник: корпус в общем меше + светящаяся панель снизу.
  // Раньше лампа существовала только как источник света — в кадре висела пустота.
  if (s.ceil && s.fixture === 'cage') {
    const fixture = bulbFixture()
    fixture.position.set(lx, s.y, lz)
    fixture.updateMatrixWorld(true)
    fixture.traverse((o) => {
      const mesh = o as THREE.Mesh
      if (!mesh.isMesh) return
      let fm: THREE.Material = mesh.name === 'frosted-bulb'
        ? s.kind === 'hub' ? indoorHubMat : lampMats[s.kind as LampKind]
        : (mesh.material as THREE.Material)
      if (mesh.name === 'frosted-bulb' && s.circuit) {
        fm = fm.clone()
        fm.userData.circuit = s.circuit
        fm.userData.circuitIntensity = (fm as THREE.MeshStandardMaterial).emissiveIntensity
        c.materials.push(fm)
      }
      const gg = mesh.geometry.clone().applyMatrix4(mesh.matrixWorld)
      furnMats.set(fm.uuid, fm)
      push('furn:' + fm.uuid, gg)
    })
  } else if (s.ceil) {
    const body = boxGeo(0.62, 0.12, 0.34)
    _m.makeTranslation(lx, s.y, lz)
    body.applyMatrix4(_m)
    push('dark', body)
    const panel = boxGeo(0.5, 0.04, 0.24)
    _m.makeTranslation(lx, s.y - 0.08, lz)
    panel.applyMatrix4(_m)
    lampBatch.push(panel)
    for (const dx of [-0.24, 0.24]) {
      const rod = boxGeo(0.03, 0.3, 0.03)
      _m.makeTranslation(lx + dx, s.y + 0.2, lz)
      rod.applyMatrix4(_m)
      push('dark', rod)
    }
  } else if (s.fixture !== 'street') {
    const gg = new THREE.BoxGeometry(0.55, 0.1, 0.28)
    _m.makeTranslation(lx, s.y, lz)
    gg.applyMatrix4(_m)
    lampBatch.push(gg)
  }

  c.lamps.push({ x: s.x, y: s.y - 0.2, z: s.z, kind: s.kind, indoor: !!s.ceil, circuit: s.circuit, ...(s.circuit ? circuitLook[s.circuit] : s.room ? HOME_LAMP : undefined) })
}
