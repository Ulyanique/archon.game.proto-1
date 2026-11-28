import * as THREE from 'three'
import { X } from '../../ctx'
import { disposeWeaponModel, weaponModel } from '../../models'
import { currentWeapon } from './current'

// ───── view model ─────
export let vm: { group: THREE.Group; muzzle: THREE.Object3D; id: string; flash: THREE.Mesh } | null = null

export let vmRoot: THREE.Group

export function initViewModel() {
  vmRoot = new THREE.Group()
  X.camera.add(vmRoot)
  X.scene.add(X.camera)
  // Слой 2 = «только оружие». Мир рисуется основным проходом (слой 0), оружие — вторым
  // проходом с узким FOV (см. Engine.renderViewModel), поэтому слои не должны пересекаться.
  vmRoot.layers.set(2)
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

// Посадка оружия в кадре. Вынесено в объект, чтобы стенд (tools/vm-tune.mjs) мог
// подобрать значения вживую, а не подбирать их «на глаз» правкой кода.
// Значения подобраны стендом tools/vm-tune.mjs по экранной проекции модели.
export const VM_TUNE = {
  fov: 54,
  hip: [0.19, -0.13, -0.5] as [number, number, number],
  aim: [0.02, -0.085, -0.4] as [number, number, number],
  scale: 0.55,
  rot: [0.02, 0.18, 0.02] as [number, number, number],
}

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
  const flash = new THREE.Mesh(
    new THREE.PlaneGeometry(0.22, 0.22),
    new THREE.MeshBasicMaterial({ color: 0xffc070, transparent: true, opacity: 0.95, depthWrite: false, side: THREE.DoubleSide }),
  )
  flash.visible = false
  muzzle.add(flash)
  const holder = new THREE.Group()
  holder.add(group)
  // Масштаб: модель рисовалась «в метрах», но у камеры с углом 75° пистолет в 26 см занимал
  // пол-экрана. 0.82 даёт правдоподобный размер кисти и ствола в кадре.
  group.scale.setScalar(VM_TUNE.scale * (w.type === 'sniper' || w.type === 'shotgun' ? 1.1 : 1))
  vmRoot.add(holder)
  vm = { group: holder, muzzle, id: w.id, flash }
  group.traverse((o) => {
    o.layers.set(2)
    ;(o as THREE.Mesh).frustumCulled = false
  })
  X.player.swap = 1
  // сразу ставим модель на её место: иначе первый кадр — геометрия в самой камере
  holder.position.set(...VM_TUNE.hip)
}

export let flashT = 0

export const vmPos = new THREE.Vector3()

export function updateViewModel(dt: number) {
  ensureVM()
  const P = X.player
  const w = currentWeapon()
  const g = vm!.group
  const aim = P.aiming && w.type !== 'melee' && w.type !== 'throw'
  const t = X.now
  const bob = P.moving ? Math.sin(P.legT * 1.0) * (P.sprint ? 0.02 : 0.01) : Math.sin(t * 1.2) * 0.002
  // 0.44 м от камеры: пистолет занимает ~1/4 высоты кадра, кисть не «наезжает» на прицел
  const [hx, hy, hz] = VM_TUNE.hip,
    [ax, ay, az] = VM_TUNE.aim
  const tx = aim ? ax : hx,
    ty = aim ? ay : hy,
    tz = aim ? az : hz
  vmPos.set(tx + bob * 0.8, ty + Math.abs(bob) * 0.7, tz + P.recoil * 0.06)
  P.swap = Math.max(0, P.swap - dt * 3.2)
  vmPos.y -= P.swap * 0.35
  let rotX = -P.recoil * 0.12 + P.swap * 0.6,
    rotZ = 0
  if (P.reload > 0) {
    const k = 1 - P.reload / P.reloadTotal
    vmPos.y -= Math.sin(k * Math.PI) * 0.2
    rotX += Math.sin(k * Math.PI) * 0.5
    rotZ = Math.sin(k * Math.PI) * 0.4
  }
  if (P.sprint && P.moving && !aim) {
    rotX += 0.25
    vmPos.x -= 0.05
    rotZ -= 0.2
  }
  if (w.type === 'melee' && P.swing > 0) {
    const k = 1 - P.swing / 0.3
    vmPos.x -= Math.sin(k * Math.PI) * 0.25
    vmPos.z -= Math.sin(k * Math.PI) * 0.3
    rotX += -Math.sin(k * Math.PI) * 1.0
    rotZ += Math.sin(k * Math.PI) * 0.8
  }
  P.swing = Math.max(0, P.swing - dt)
  g.position.lerp(vmPos, Math.min(1, dt * 16))
  const r0 = VM_TUNE.rot
  const tX = rotX + (P.moving ? 0 : r0[0]),
    tY = r0[1] + (P.moving ? Math.sin(P.legT) * 0.02 : 0),
    tZ = rotZ + r0[2]
  const k = Math.min(1, dt * 18)
  g.rotation.set(g.rotation.x + (tX - g.rotation.x) * k, g.rotation.y + (tY - g.rotation.y) * k, g.rotation.z + (tZ - g.rotation.z) * k)
  P.recoil = Math.max(0, P.recoil - dt * 7)
  flashT -= dt
  vm!.flash.visible = flashT > 0
  vm!.flash.rotation.z = Math.random() * 6
  const hidden = !!P.held || P.dead
  g.visible = !hidden
}

export function flashMuzzle() {
  flashT = 0.05
}
