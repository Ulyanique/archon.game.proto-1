import * as THREE from 'three'
import { X } from '../../../ctx'
import { disposeWeaponModel, weaponModel } from '../../../models'
import { currentWeapon } from '../current'
import { createMuzzleFlash } from './flash'
import { setVM, vm, vmRoot } from './state'
import { VM_TUNE } from './tuning'
export function ensureVM() {
  const w = currentWeapon()
  if (vm && vm.id === w.id) return
  if (vm) {
    vmRoot.remove(vm.group)
    disposeWeaponModel(vm.group)
    vm.flash.geometry.dispose()
    ;(vm.flash.material as THREE.Material).dispose()
  }
  const { group, muzzle } = weaponModel(w)
  const flash = createMuzzleFlash(muzzle)
  const holder = new THREE.Group()
  holder.add(group)
  // Масштаб: модель рисовалась «в метрах», но у камеры с углом 75° пистолет в 26 см занимал
  // пол-экрана. 0.82 даёт правдоподобный размер кисти и ствола в кадре.
  group.scale.setScalar(VM_TUNE.scale * (w.type === 'sniper' || w.type === 'shotgun' ? 1.1 : 1))
  vmRoot.add(holder)
  setVM({ group: holder, muzzle, id: w.id, flash })
  group.traverse((o) => {
    o.layers.set(2)
    ;(o as THREE.Mesh).frustumCulled = false
  })
  X.player.swap = 1
  // сразу ставим модель на её место: иначе первый кадр — геометрия в самой камере
  holder.position.set(...VM_TUNE.hip)
}
