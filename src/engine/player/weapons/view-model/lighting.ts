import * as THREE from 'three'
import { X } from '../../../ctx'
export function initializeWeaponLights() {
  // Оружие в руках живёт в «своём» свете: сцена может быть тёмной, но модель должна читаться.
  // Ближний заполняющий свет + слабый «контровой» снизу-сзади, чтобы силуэт не был чёрным пятном.
  const fill = new THREE.PointLight(0xfff0dc, 3.2, 2.4, 1.6)
  fill.position.set(0.45, 0.35, 0.15)
  fill.layers.set(2)
  X.camera.add(fill)
  const rim = new THREE.PointLight(0x8fb0d0, 1.4, 2.0, 1.8)
  rim.position.set(-0.5, -0.15, -0.35)
  rim.layers.set(2)
  X.camera.add(rim)
}
