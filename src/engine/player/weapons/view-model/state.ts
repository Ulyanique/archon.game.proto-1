import * as THREE from 'three'
export interface ViewModel {
  group: THREE.Group
  muzzle: THREE.Object3D
  id: string
  flash: THREE.Mesh
}
export let vm: ViewModel | null = null
export let vmRoot: THREE.Group
export let flashT = 0
export const vmPos = new THREE.Vector3()
// Только этот модуль изменяет live bindings; фасады их не копируют.
export function setVM(value: ViewModel) {
  vm = value
}
export function setVMRoot(value: THREE.Group) {
  vmRoot = value
}
export function setFlashTime(value: number) {
  flashT = value
}
export function flashMuzzle() {
  flashT = 0.05
}
