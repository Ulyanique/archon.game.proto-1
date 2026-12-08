// Авторская логика участка использует те же сборки, что могут использовать proc-сайты.
// Новые ID имеют свой namespace; старые динамические объекты не перенумеровываются.
import { HUB_PATHS } from '../hub-ground-layout'
import { hubSquare } from '../hub-square'

import type { HubContext } from './context'
export function upgradeLegacy(ctx: HubContext) {
  const { out, box, kit } = ctx
  // Убираем старые клинические заглушки до разворота здания: это не новые шкафы.
  for (const s of out)
    if (s.k === 'box' && ((s.x === 15.2 && s.z === 21.4 && s.sx === 0.9) || (s.x === 17.2 && s.z === 21.6 && s.sx === 1.8))) {
      s.hidden = true
      s.solid = false
    }
  // Шкаф не должен стоять поперёк входа. Сохраняем его ID, переносим к глухой стене.
  for (const s of out)
    if (s.k === 'furn' && s.kind === 'lockerbank' && s.x === 18.2 && s.z === 15.2)
      Object.assign(s, { k: 'kit', kind: 'medicalCabinet', x: 15, z: 14.8 })
  // Мастерская: сохраняем ID мебели, но освобождаем центральный маршрут к панели.
  for (const s of out) {
    if (s.k === 'furn' && s.kind === 'desk' && s.x === 19.2 && s.z === -13.2)
      Object.assign(s, { k: 'kit', kind: 'workbench', x: 17.9, z: -11.85 })
    else if (s.k === 'furn' && s.kind === 'cratebox' && (s.x === 21.2 || s.x === 21.9) && s.z < -12 && s.z > -13)
      Object.assign(s, { k: 'kit', kind: 'partsBin', x: s.x === 21.2 ? 18.2 : 18.9, z: -15.2, ry: 0 })
  }
  // Небольшой остров мощения вместо бетонного ковра 56×56 м.
  const plaza = out.find((s) => s.k === 'box' && s.mat === 'plaza')!
  Object.assign(plaza, { sx: 15, sz: 16, y: 0.005, sy: 0.01, mat: 'ground', solid: false })
  // У старых блоков остаются ID, но нет ни меша, ни невидимой коллизии.
  for (const s of out)
    if (s.k === 'box' && ((s.x === 14 && s.z === 4 && s.sx === 3.2) || (s.x === 6 && s.z === 8 && s.sx === 2))) {
      s.hidden = true
      s.solid = false
    }
  out.push(...hubSquare())
  const path = (ax: number, az: number, bx: number, bz: number, width: number) => {
    const len = Math.hypot(bx - ax, bz - az),
      n = Math.ceil(len / 2.5)
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n
      const slab = box(ax + (bx - ax) * t, 0.002 + (i % 3) * 0.003, az + (bz - az) * t, width, 0.055, len / n - 0.055, 'castConcrete', {
        ry: Math.atan2(bx - ax, bz - az),
        seed: i + Math.round(ax * 99 + az * 137),
      })
      slab.k = 'paving'
    }
  }
  for (const [ax, az, bx, bz, w] of HUB_PATHS) path(ax, az, bx, bz, w)
  // Тара на поддонах в разгрузочном кармане, а не одиночные ящики у оси ворот.
  for (const s of out) {
    if (s.k === 'prop' && s.type === 'crate' && s.x === -6 && s.z === 26) Object.assign(s, { x: -7.4, z: 29.6, y: 0.64 })
    else if (s.k === 'prop' && s.type === 'crate' && s.x === 4 && s.z === 30) Object.assign(s, { x: -8.9, z: 29.6, y: 0.64 })
    else if (s.k === 'prop' && s.type === 'barrel' && s.x === 10 && s.z === 30) Object.assign(s, { x: -7.2, z: 31.5 })
  }
  kit('pallet', -7.4, 0, 29.6)
  kit('pallet', -8.9, 0, 29.6)
  for (const z of [28, 32, 36, 40, 44])
    for (const side of [-1, 1]) kit('roadsideRubble', side * 2.55, 0, z, 0, (Math.floor(z / 4) + (side > 0 ? 1 : 0)) % 4)
}
