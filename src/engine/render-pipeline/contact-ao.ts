import * as THREE from 'three'
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js'

export const CONTACT_AO = {
  low: { scale: 0, samples: 0, msaa: 0 },
  medium: { scale: 0.5, samples: 8, msaa: 2 },
  high: { scale: 0.75, samples: 12, msaa: 4 },
  ultra: { scale: 1, samples: 16, msaa: 4 },
} as const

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
  private readonly hiddenObjects: THREE.Object3D[] = []
  private readonly hideExcluded = (object: THREE.Object3D) => {
    if (!object.visible) return
    const excluded =
      (object instanceof THREE.Mesh && !contributesContactAO(object)) ||
      object instanceof THREE.Points ||
      object instanceof THREE.Line ||
      object instanceof THREE.Sprite
    if (excluded) {
      this.hiddenObjects.push(object)
      object.visible = false
    }
  }

  constructor(
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    public resolutionScale: number,
  ) {
    super(scene, camera, 1, 1)
    this.blendIntensity = 0.55
    this.updateGtaoMaterial({ radius: 0.48, thickness: 0.18, scale: 1, distanceFallOff: 1, screenSpaceRadius: false })
    this.updatePdMaterial({ radius: 4, depthPhi: 4, normalPhi: 4, samples: 8 })
  }
  override dispose() {
    // Three r187 не освобождает эти два материала в GTAOPass.dispose().
    super.dispose()
    this.gtaoMaterial.dispose()
    this.blendMaterial.dispose()
  }
  override setSize(width: number, height: number) {
    super.setSize(Math.max(1, Math.ceil(width * this.resolutionScale)), Math.max(1, Math.ceil(height * this.resolutionScale)))
  }
  override render(renderer: THREE.WebGLRenderer, write: THREE.WebGLRenderTarget, read: THREE.WebGLRenderTarget, dt = 0, mask = false) {
    const hidden = this.hiddenObjects
    hidden.length = 0
    const shadowUpdate = renderer.shadowMap.autoUpdate
    // Beauty уже обновил тени. Нормалям не нужен второй проход shadow atlas.
    renderer.shadowMap.autoUpdate = false
    this.scene.traverse(this.hideExcluded)
    try {
      super.render(renderer, write, read, dt, mask)
    } finally {
      for (let i = 0; i < hidden.length; i++) hidden[i]!.visible = true
      hidden.length = 0
      renderer.shadowMap.autoUpdate = shadowUpdate
    }
  }
}
