import * as THREE from 'three'
import { Parts, batchStaticAssembly } from '../../assemblies'
import { mat } from '../../materials'

export function buildLobbyFinish() {
  const p = new Parts()
  const dado = mat('castConcrete')
  const plaster = mat('limePlaster')
  const wood = mat('wood')
  const dark = mat('dark')
  const ceiling = plaster.clone() as THREE.MeshStandardMaterial
  ceiling.color.set('#eee9d8')
  ceiling.emissive.set('#756f5a')
  ceiling.emissiveIntensity = 0.18
  ceiling.userData.ownedAssemblyMaterial = true
  // Painted boot-height dado on the exposed vestibule walls; narrow dark cap strip.
  const addFinishedWall = (x: number, z: number, sx: number, sz: number) => {
    p.box('lobby-plaster-top', plaster, [sx, 1.78, sz], [x, 2.05, z])
    p.box('lobby-washable-dado', dado, [sx + 0.008, 1.12, sz + 0.008], [x, 0.58, z])
    p.box('lobby-dado-cap', dark, [sx + 0.016, 0.025, sz + 0.016], [x, 1.16, z])
    p.box('lobby-baseboard', wood, [sx + 0.02, 0.09, sz + 0.02], [x, 0.06, z])
  }
  addFinishedWall(-18.235, 26, 0.018, 8.8)
  addFinishedWall(-24, 21.225, 5.5, 0.018)
  // Keep the south-facing entrance clear: panelled returns sit beside the doorway and plaster only fills its transom.
  addFinishedWall((-26.75 - 25.3) / 2, 30.775, 1.45, 0.018)
  addFinishedWall((-22.7 - 21.25) / 2, 30.775, 1.45, 0.018)
  p.box('lobby-entry-transom', plaster, [2.6, 0.2, 0.018], [-24, 2.83, 30.775])
  // The underside of the first floor slab is at 2.96 m; keep the white ceiling flush below it.
  p.box('lobby-white-ceiling', ceiling, [5.6, 0.025, 8.9], [-24, 2.94, 26])
  // Timber sill boards on the ground-floor street-facing windows.
  for (const x of [-26.6, -21.4]) p.box('lobby-window-sill', wood, [1.62, 0.05, 0.2], [x, 1.06, 30.82])
  batchStaticAssembly(p.g)
  p.g.traverse((o) => {
    const mesh = o as THREE.Mesh
    if (mesh.isMesh && mesh.material === ceiling) {
      mesh.castShadow = false
      mesh.receiveShadow = false
    }
  })
  return p.g
}
