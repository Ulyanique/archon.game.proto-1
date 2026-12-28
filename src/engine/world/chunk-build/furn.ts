import * as THREE from 'three'
import { kitMesh } from '../../assemblies'
import { type KitKind } from '../../kit-contract'
import { furnitureMesh } from '../../models'
import { lampMats } from '../lighting'
import { windowGlowFor } from '../window-glow'
import type { StaticBuildContext } from './context'
export function buildFurn(ctx: StaticBuildContext) {
  const { s, c, lx, lz, ox, oz, furnMats, fireSpots, push } = ctx

  // «живой» огонь (очаг/бочка): геометрия пламени не сливается в чанк — иначе
  // анимировать нечего. Собираем список и создаём после сборки чанка.
  if (s.kind === 'barrelfire') fireSpots.push({ x: s.x, y: s.y, z: s.z })

  // Мебель: инстансы собираются в общий групповой меш по материалам (см. ниже),
  // чтобы 20 предметов в комнате не давали 20 draw call.
  const grp = s.k === 'kit' ? kitMesh(s.kind as KitKind, s.variant ?? 0) : furnitureMesh(s.kind as string)

  if (!grp) return

  grp.position.set(lx, s.y, lz)
  grp.rotation.y = s.ry ?? 0

  grp.updateMatrixWorld(true)

  grp.traverse((o) => {
    const li = o as THREE.PointLight
    if (li.isLight) {
      // свет мебели регистрируем как обычную лампу чанка (пул ограничен, см. MAX_LIGHTS)
      const wp = new THREE.Vector3()
      li.getWorldPosition(wp)
      c.lamps.push({
        // grp стоит в локальной системе чанка: getWorldPosition здесь ещё
        // не включает перенос c.group. Геометрия получает его после слияния.
        x: wp.x + ox,
        y: wp.y,
        z: wp.z + oz,
        kind: li.userData.lampKind === 'screen' ? 'green' : 'amber',
        indoor: true,
        source: li.userData.lampKind,
        intensity: li.intensity,
        distance: li.distance,
        color: li.color.getHex(),
      })
      return
    }
    const m = o as THREE.Mesh
    if (!m.isMesh) return
    const glow = m.name === 'window-glow' ? windowGlowFor(s.x, s.y, s.z) : undefined
    if (glow === null) return
    const gg = (m.geometry as THREE.BufferGeometry).clone()
    gg.applyMatrix4(m.matrixWorld)
    // в мебели материалы общие (std кеширует по цвету) — ключ по uuid материала
    const fm = glow ?? (s.kind === 'streetLamp' && m.name === 'frosted-bulb' ? lampMats.hub : (m.material as THREE.Material))
    furnMats.set(fm.uuid, fm)
    push('furn:' + fm.uuid, gg)
  })
}
