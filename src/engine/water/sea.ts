import * as THREE from 'three'
import { coastX, REGION_START, SEA_LEVEL } from '../geography/region'
import { createWaterMaterial, type WaterLook } from './material'
import { createSeaGrid } from './sea-grid'

export const SEA_SEGMENTS = { low: 96, medium: 128, high: 176, ultra: 224 } as const
/** Ближе этого расстояния до берега море участвует в кадре; дальше его всё равно закрывает туман. */
const VISIBLE_FROM = 1500

/** Поверхность, которая следует за камерой. Одна сетка и один вызов отрисовки до горизонта. */
export class SeaSurface {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>
  constructor(parent: THREE.Object3D, private readonly options: { level: number; coast: boolean; look?: WaterLook; segments: number; radius?: number }) {
    const { geometry, ratio } = createSeaGrid(options.radius ?? 4200, options.segments)
    this.mesh = new THREE.Mesh(geometry, createWaterMaterial(options.coast ? 'sea' : 'scene', options.look, ratio))
    this.mesh.name = options.coast ? 'water:sea' : 'water:scene'
    this.mesh.frustumCulled = false
    this.mesh.receiveShadow = true
    this.mesh.renderOrder = 2
    parent.add(this.mesh)
  }
  update(camera: { x: number; z: number }) {
    this.mesh.visible = !this.options.coast || (camera.x > REGION_START && camera.x > coastX(camera.z) - VISIBLE_FROM)
    this.mesh.position.set(camera.x, this.options.level + (this.options.coast ? 0.012 : 0), camera.z)
  }
  /** Правка уровня и цвета без пересборки сетки и шейдера. */
  set(level: number, look: WaterLook) {
    this.options.level = level
    const own = this.mesh.material.userData.water as { uShallow: { value: THREE.Color }; uDeep: { value: THREE.Color }; uClarity: { value: number } }
    own.uShallow.value.set(look.shallow)
    own.uDeep.value.set(look.deep)
    own.uClarity.value = look.clarity
  }
  dispose() {
    this.mesh.removeFromParent()
    this.mesh.geometry.dispose()
    this.mesh.material.dispose()
  }
}
export const createWorldSea = (scene: THREE.Object3D, quality: keyof typeof SEA_SEGMENTS) =>
  new SeaSurface(scene, { level: SEA_LEVEL, coast: true, segments: SEA_SEGMENTS[quality] })
