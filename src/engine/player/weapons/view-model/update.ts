import { isDriving } from '../../../vehicles/buggy'
import { X } from '../../../ctx'
import { currentWeapon } from '../current'
import { ensureVM } from './ensure'
import { viewModelPose } from './pose'
import { flashT, setFlashTime, vm, vmPos } from './state'
import { VM_TUNE } from './tuning'
export function updateViewModel(dt: number) {
  ensureVM()
  const P = X.player
  const w = currentWeapon()
  const g = vm!.group
  const { rotX, rotZ } = viewModelPose(P, w, dt)
  g.position.lerp(vmPos, Math.min(1, dt * 16))
  const r0 = VM_TUNE.rot
  const tX = rotX + (P.moving ? 0 : r0[0]),
    tY = r0[1] + (P.moving ? Math.sin(P.legT) * 0.02 : 0),
    tZ = rotZ + r0[2]
  const k = Math.min(1, dt * 18)
  g.rotation.set(
    g.rotation.x + (tX - g.rotation.x) * k,
    g.rotation.y + (tY - g.rotation.y) * k,
    g.rotation.z + (tZ - g.rotation.z) * k,
  )
  P.recoil = Math.max(0, P.recoil - dt * 7)
  setFlashTime(flashT - dt)
  vm!.flash.visible = flashT > 0
  vm!.flash.rotation.z = Math.random() * 6
  const hidden = !!P.held || P.dead || isDriving() || P.swimming
  g.visible = !hidden
}
