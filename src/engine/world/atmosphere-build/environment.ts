import * as THREE from 'three'
import { X } from '../../ctx'
import { createEnvironmentMaterial } from '../../shaders/environment'

import type { Atmosphere } from '../atmosphere'
export function buildAtmosphereEnvironment(this: Atmosphere, scene: THREE.Scene): void {
  // Процедурная environment-карта: без неё металл (metalness>0) не имеет отражений и
  // превращается в чёрную плиту. Сфера «небо/горизонт/земля» + PMREM стоит ~2 мс на старте.
  try {
    if (!X.renderer || !('autoClear' in X.renderer)) throw new Error('renderer недоступен (тестовый стенд)')
    const pmrem = new THREE.PMREMGenerator(X.renderer)
    const envScene = new THREE.Scene()
    const envGeo = new THREE.SphereGeometry(10, 24, 16)
    const envMat = createEnvironmentMaterial()
    envScene.add(new THREE.Mesh(envGeo, envMat))
    this.envMap = pmrem.fromScene(envScene, 0.04).texture
    scene.environment = this.envMap
    scene.environmentIntensity = 0.55
    pmrem.dispose()
    envGeo.dispose()
    envMat.dispose()
  } catch (e) {
    ;(globalThis as any).__envSkip = String((e as Error)?.message ?? e)
  }
}
