import * as THREE from 'three'
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js'
import { TemporalAO } from './temporal-ao'
import { deepMeshesHiddenFromAO } from '../home/bunker/deep-shadow'

export const CONTACT_AO = {
  low: { scale: 0, samples: 0, msaa: 0 },
  medium: { scale: 0.5, samples: 8, msaa: 2 },
  high: { scale: 0.75, samples: 12, msaa: 4 },
  ultra: { scale: 1, samples: 16, msaa: 4 },
} as const

/**
 * Дальше этой дистанции от камеры меш не участвует в геометрии GTAO: радиус
 * захвата AO — доли метра, на 40+ м контактное затемнение субпиксельно, а
 * проход рисует весь фрустум (на arrival это ~600 вызовов из ~2600). Отсечка
 * по сфере меша (мировой центр минус радиус), поэтому крупные меши и террейн
 * с далёким центром, но близкой геометрией не страдают.
 */
export const CONTACT_AO_CULL_DISTANCE = 40

const geometryRadius = new WeakMap<THREE.BufferGeometry, number>()
function worldRadius(object: THREE.Object3D): number {
  const geometry = (object as THREE.Mesh).geometry
  let radius = geometryRadius.get(geometry)
  if (radius === undefined) {
    if (!geometry.boundingSphere) geometry.computeBoundingSphere()
    radius = geometry.boundingSphere ? geometry.boundingSphere.radius : 0
    geometryRadius.set(geometry, radius)
  }
  object.getWorldScale(tmpScale)
  return radius * Math.max(Math.abs(tmpScale.x), Math.abs(tmpScale.y), Math.abs(tmpScale.z))
}

const tmpScale = new THREE.Vector3(), tmpPosition = new THREE.Vector3()

/** Прозрачные стёкла, декали, небо/облака и FX не превращаются в глухие AO-стенки. */
export function contributesContactAO(object: THREE.Object3D): boolean {
  if (!(object instanceof THREE.Mesh) || object.userData.contactAO === false) return false
  const materials = object.material
  if (!Array.isArray(materials)) return !materials.transparent && materials.depthWrite
  for (const material of materials) if (material.transparent || !material.depthWrite) return false
  return true
}

/** Composer задаёт размер beauty в пикселях; g-buffer/AO можно считать дешевле. */
export class ContactAOPass extends GTAOPass {
  /** Временная аккумуляция AO за флагом `?tao=1` (спайк, по умолчанию выключена). */
  readonly temporalAO: TemporalAO | undefined
  private readonly perspective: THREE.PerspectiveCamera
  private readonly hiddenObjects: THREE.Object3D[] = []
  private readonly hideExcluded = (object: THREE.Object3D) => {
    if (!object.visible) return
    let excluded =
      object instanceof THREE.Points ||
      object instanceof THREE.Line ||
      object instanceof THREE.Sprite
    if (!excluded && object instanceof THREE.Mesh) {
      if (!contributesContactAO(object)) excluded = true
      else {
        object.getWorldPosition(tmpPosition)
        excluded = tmpPosition.distanceTo(this.perspective.position) - worldRadius(object) > CONTACT_AO_CULL_DISTANCE
      }
    }
    if (excluded) {
      this.hiddenObjects.push(object)
      object.visible = false
    }
  }

  constructor(
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    public resolutionScale: number,
    temporal = false,
  ) {
    super(scene, camera, 1, 1)
    this.blendIntensity = 0.55
    this.updateGtaoMaterial({ radius: 0.48, thickness: 0.18, scale: 1, distanceFallOff: 1, screenSpaceRadius: false })
    this.updatePdMaterial({ radius: 4, depthPhi: 4, normalPhi: 4, samples: 8 })
    this.perspective = camera
    this.temporalAO = temporal ? new TemporalAO() : undefined
  }
  override dispose() {
    // Three r187 не освобождает эти два материала в GTAOPass.dispose().
    super.dispose()
    this.gtaoMaterial.dispose()
    this.blendMaterial.dispose()
    this.temporalAO?.dispose()
  }
  override setSize(width: number, height: number) {
    const w = Math.max(1, Math.ceil(width * this.resolutionScale))
    const h = Math.max(1, Math.ceil(height * this.resolutionScale))
    super.setSize(w, h)
    this.temporalAO?.setSize(w, h)
  }
  override render(renderer: THREE.WebGLRenderer, write: THREE.WebGLRenderTarget, read: THREE.WebGLRenderTarget, dt = 0, mask = false) {
    const hidden = this.hiddenObjects
    hidden.length = 0
    const shadowUpdate = renderer.shadowMap.autoUpdate
    // Beauty уже обновил тени. Нормалям не нужен второй проход shadow atlas.
    renderer.shadowMap.autoUpdate = false
    this.scene.traverse(this.hideExcluded)
    // Глубокий бункер под поверхностью не влияет на AO улицы: не рисуем его
    // в геометрии GTAO (основной проход выше уже отработал, меши на месте).
    for (const mesh of deepMeshesHiddenFromAO()) {
      if (!mesh.visible) continue
      hidden.push(mesh)
      mesh.visible = false
    }
    try {
      if (this.temporalAO && this.depthTexture) {
        // Штатный бленд в этот кадр не применяем (intensity 0 — тождество): после
        // расчёта AO история обновится и накопленный AO подмешается своим блендом.
        const intensity = this.blendIntensity
        this.blendIntensity = 0
        try {
          super.render(renderer, write, read, dt, mask)
        } finally {
          this.blendIntensity = intensity
        }
        this.temporalAO.update(renderer, this.pdRenderTarget.texture, this.depthTexture, this.perspective)
        this.temporalAO.blend(renderer, read.texture, intensity, this.renderToScreen ? null : write)
      } else {
        super.render(renderer, write, read, dt, mask)
      }
    } finally {
      for (let i = 0; i < hidden.length; i++) hidden[i]!.visible = true
      hidden.length = 0
      renderer.shadowMap.autoUpdate = shadowUpdate
    }
  }
}
