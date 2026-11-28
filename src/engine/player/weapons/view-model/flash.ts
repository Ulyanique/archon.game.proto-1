import * as THREE from 'three'
export function createMuzzleFlash(muzzle: THREE.Object3D) {
  const flash = new THREE.Mesh(
    new THREE.PlaneGeometry(0.22, 0.22),
    new THREE.MeshBasicMaterial({ color: 0xffc070, transparent: true, opacity: 0.95, depthWrite: false, side: THREE.DoubleSide }),
  )
  flash.visible = false
  muzzle.add(flash)
  return flash
}
