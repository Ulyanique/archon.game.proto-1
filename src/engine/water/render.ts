import * as THREE from 'three'
import type { Quality } from '../../game/store'
import type { Atmosphere } from '../world/atmosphere'
import type { Chunk } from '../world/chunk'
import { waterGeometry } from './geometry'
import { createWaterMaterial, waterFrame } from './material'
import { createWorldSea, type SeaSurface } from './sea'
import { waves } from './state'

let material: THREE.MeshStandardMaterial | undefined
let sea: { surface: SeaSurface; quality: Quality; scene: THREE.Object3D } | null = null

/** Река: поверхность повторяет русло внутри чанка. */
export const waterMaterial = () => (material ??= createWaterMaterial('river'))
/** Материалы воды для сборки шейдеров до первого выхода к морю. Живут всю игру, чтобы программы не выгружались. */
let warmSea: THREE.Material | undefined
export const warmWaterMaterials = () => [waterMaterial(), (warmSea ??= createWaterMaterial('sea'))]

export function buildWater(c: Chunk) {
  // Море рисует одна сетка до горизонта, чанку остаётся только река.
  const d = waterGeometry(c.cx * 64, c.cz * 64, 64, 4, 'river')
  if (!d) return
  const g = new THREE.BufferGeometry()
    .setAttribute('position', new THREE.BufferAttribute(d.positions, 3))
    .setAttribute('color', new THREE.BufferAttribute(d.colors, 3))
  g.computeVertexNormals()
  const mesh = new THREE.Mesh(g, waterMaterial())
  mesh.name = 'water:surface'
  mesh.receiveShadow = true
  mesh.renderOrder = 2
  c.group.add(mesh)
  c.geos.push(g)
}

/** Время и небо кадра. Высоту волн считает физический шаг (`state.ts`), здесь она только читается. */
export function animateWater(seconds: number, atmo?: Pick<Atmosphere, 'uniforms'>) {
  waterFrame.time.value = seconds % 4096
  waterFrame.force.value = waves.state
  if (!atmo) return
  const { sky } = waterFrame, from = atmo.uniforms
  sky.top.value.copy(from.top.value)
  sky.hor.value.copy(from.hor.value)
  sky.sunDir.value.copy(from.sunDir.value)
  sky.sunCol.value.copy(from.sunCol.value)
  sky.haze.value.copy(from.haze.value)
}

/** Море открытого мира: создаётся один раз и пересобирается только при смене качества. */
export function updateSea(scene: THREE.Object3D, camera: { x: number; z: number }, quality: Quality) {
  if (sea && (sea.quality !== quality || sea.scene !== scene)) { sea.surface.dispose(); sea = null }
  sea ??= { surface: createWorldSea(scene, quality), quality, scene }
  sea.surface.update(camera)
}
export function hideSea() { if (sea) sea.surface.mesh.visible = false }
