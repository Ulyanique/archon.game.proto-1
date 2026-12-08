import * as THREE from 'three'
import { X } from '../../../ctx'
import { initializeWeaponLights } from './lighting'
import { setVMRoot, vmRoot } from './state'
export function initViewModel() {
  setVMRoot(new THREE.Group())
  X.camera.add(vmRoot)
  X.scene.add(X.camera)
  // Слой 2 = «только оружие». Мир рисуется основным проходом (слой 0), оружие — вторым
  // проходом с узким FOV (см. Engine.renderViewModel), поэтому слои не должны пересекаться.
  vmRoot.layers.set(2)
  initializeWeaponLights()
}
