// Авторская логика участка использует те же сборки, что могут использовать proc-сайты.
// Новые ID имеют свой namespace; старые динамические объекты не перенумеровываются.
import { HUB_BUILDINGS, rotateXZ } from '../hub-layout'

import type { HubContext } from './context'
export function upgradeBuildings(ctx: HubContext) {
  const { out, original, shells, add, box, kit } = ctx
  // Домам нужны настоящие проёмы, не нарисованные окна на сплошной стене.
  for (const shell of shells) {
    const b = HUB_BUILDINGS.find((b) => b.x === shell.x && b.z === shell.z)
    if (!b) continue // тайная пристройка сохраняет исходную механику
    const remove = new Set(shell.specs.filter((s) => s.k === 'box' && s.sy > 0.5).map((s) => s.id))
    for (let i = out.length - 1; i >= 0; i--) if (remove.has(out[i].id)) out.splice(i, 1)
    const freshStart = out.length
    const clinic = b.name === 'clinic',
      wallMat = clinic ? 'limePlaster' : shell.material
    for (const s of shell.specs)
      if (clinic && s.k === 'box' && s.sy === 0.1) {
        s.mat = 'castConcrete'
        s.tile = 1.5
      }
    for (const side of ['n', 's', 'e', 'w']) {
      const alongX = side === 'n' || side === 's',
        length = alongX ? b.w : b.d
      const center = alongX ? b.x : b.z,
        fixed = alongX ? b.z + ((side === 's' ? 1 : -1) * b.d) / 2 : b.x + ((side === 'e' ? 1 : -1) * b.w) / 2
      const gaps: { c: number; w: number; bottom: number; top: number }[] = []
      if (shell.door === side) gaps.push({ c: center, w: shell.options.doorW ?? 2.6, bottom: 0, top: 2.8 })
      for (const g of shell.options.gaps?.[side] ?? []) gaps.push({ bottom: 0, ...g })
      if (shell.door !== side && !gaps.length) {
        for (const offset of length >= 9 ? [-length * 0.26, length * 0.26] : [0]) {
          gaps.push({ c: center + offset, w: 1.5, bottom: 1.05, top: 2.35 })
          kit(
            'window',
            alongX ? center + offset : fixed,
            1.7,
            alongX ? fixed : center + offset,
            alongX ? (side === 's' ? 0 : Math.PI) : side === 'e' ? Math.PI / 2 : -Math.PI / 2,
          )
          // Подоконный радиатор — не загораживает проход в центре комнаты.
          if (b.name === 'clinic' || b.name === 'admin')
            kit(
              'radiator',
              alongX ? center + offset : fixed + (side === 'e' ? -0.4 : 0.4),
              0,
              alongX ? fixed + (side === 's' ? -0.4 : 0.4) : center + offset,
              alongX ? 0 : Math.PI / 2,
            )
        }
      }
      const seg = (a: number, c: number, low: number, high: number) => {
        if (c - a < 0.01 || high <= low) return
        box(
          alongX ? (a + c) / 2 : fixed,
          (low + high) / 2,
          alongX ? fixed : (a + c) / 2,
          alongX ? c - a : 0.42,
          high - low,
          alongX ? 0.42 : c - a,
          wallMat,
          clinic ? { tile: 1 } : {},
        )
      }
      let cursor = center - length / 2
      for (const gap of gaps.sort((a, b) => a.c - b.c)) {
        seg(cursor, gap.c - gap.w / 2, 0, b.h)
        seg(gap.c - gap.w / 2, gap.c + gap.w / 2, 0, gap.bottom)
        seg(gap.c - gap.w / 2, gap.c + gap.w / 2, gap.top, b.h)
        cursor = gap.c + gap.w / 2
      }
      seg(cursor, center + length / 2, 0, b.h)
      // Цоколь/пояс над окнами связывают стену, но не перекрывают дверь.
      if (shell.door !== side && !shell.options.gaps?.[side])
        box(
          alongX ? b.x : fixed,
          0.22,
          alongX ? fixed : b.z,
          alongX ? length : 0.49,
          0.42,
          alongX ? 0.49 : length,
          clinic ? 'castConcrete' : 'concrete2',
          clinic ? { tile: 1 } : {},
        )
      box(
        alongX ? b.x : fixed,
        b.h - 0.22,
        alongX ? fixed : b.z,
        alongX ? length + 0.2 : 0.53,
        0.18,
        alongX ? 0.53 : length + 0.2,
        clinic ? 'clinicTrim' : 'plasterB',
        { solid: false },
      )
    }
    // Форма крыши зависит от назначения: администрация — парапет, остальные — скаты.
    if (b.name !== 'admin') {
      const rise = b.name === 'chapel' ? 2.1 : b.name === 'barracks' ? 1.3 : 0.8
      for (const sign of [-1, 1])
        box(
          b.x + (sign * b.w) / 4,
          b.h + 0.3 + rise / 2,
          b.z,
          Math.hypot(b.w / 2 + 0.5, rise),
          0.14,
          b.d + 1.1,
          clinic ? 'clinicTrim' : 'rust',
          { rz: -sign * Math.atan2(rise, b.w / 2 + 0.5) },
        )
      box(b.x, b.h + rise + 0.32, b.z, 0.25, 0.15, b.d + 1.3, 'metal', { solid: false })
      for (const side of [-1, 1]) add({ k: 'gable', x: b.x, y: b.h + 0.3, z: b.z + (side * b.d) / 2, w: b.w, h: rise, mat: wallMat })
    } else for (const sign of [-1, 1]) box(b.x + (sign * b.w) / 2, b.h + 0.45, b.z, 0.35, 0.7, b.d + 0.6, 'concrete2')
    // Стропильные торцы, карниз, водосток и ремонтные накладки.
    for (const sign of [-1, 1]) {
      box(b.x + sign * (b.w / 2 + 0.3), b.h + 0.16, b.z, 0.17, 0.2, b.d + 1, 'dark', { solid: false })
      kit('downpipe', b.x + sign * (b.w / 2 + 0.32), b.h - 3.4, b.z - b.d / 2 + 0.3)
    }
    if (b.name === 'clinic') {
      // На глухом участке фасада: обслуживание с улицы, трубы не пересекают окна.
      box(b.x, 0.06, b.z - b.d / 2 - 0.1, 2.3, 0.12, 0.4, 'castConcrete', { tile: 1 })
      kit('wallVent', b.x - 2.8, 2.9, b.z - b.d / 2 - 0.3, Math.PI)
      kit('utilityBox', b.x + 2.7, 1.65, b.z - b.d / 2 - 0.25, Math.PI)
    }
    // Вход: стойки, перемычка, козырёк. Фасадные двери — распашные, не шлюз.
    if (shell.door) {
      const front = shell.door,
        ns = front === 'n' || front === 's',
        dir = front === 'n' || front === 'w' ? -1 : 1
      const dx = ns ? b.x : b.x + (dir * b.w) / 2,
        dz = ns ? b.z + (dir * b.d) / 2 : b.z
      const yaw = ns ? (dir > 0 ? 0 : Math.PI) : dir > 0 ? Math.PI / 2 : -Math.PI / 2,
        dw = shell.options.doorW ?? 2.6
      const local = (x: number, z: number) => rotateXZ(dx + x, dz + z, dx, dz, yaw)
      for (const side of [-1, 1]) {
        const [x, z] = local(side * (dw / 2 + 0.07), 0.02)
        box(x, 1.42, z, 0.13, 2.84, 0.23, 'metal', { ry: yaw })
      }
      box(dx, 2.83, dz, ns ? dw + 0.3 : 0.23, 0.16, ns ? 0.23 : dw + 0.3, 'metal')
      const [ax, az] = local(0, 0.7)
      box(ax, 2.98, az, dw + 0.9, 0.13, 1.65, 'metal', { ry: yaw, solid: false })
      for (const side of [-1, 1]) {
        const [x, z] = local(side * dw * 0.48, 0.75)
        box(x, 2.65, z, 0.06, 0.6, 0.06, 'dark', { ry: yaw, solid: false })
      }
      const [signX, signZ] = local(0, 0.3)
      kit(
        b.name === 'clinic'
          ? 'sign-clinic'
          : b.name === 'admin'
            ? 'sign-admin'
            : b.name === 'bar'
              ? 'sign-bar'
              : b.name === 'workshop'
                ? 'sign-workshop'
                : 'sign-market',
        signX,
        b.name === 'workshop' ? 3.75 : 3.5,
        signZ,
        yaw,
      )
      if (b.name === 'admin' || b.name === 'clinic' || b.name === 'bar') {
        for (const side of [-1, 1]) {
          const [x, z] = local((side * dw) / 4, 0)
          add({
            id: `hub:entry:${b.name}:${side}`,
            k: 'door',
            x,
            y: 0,
            z,
            ry: yaw + (side > 0 ? Math.PI : 0),
            w: dw / 2 - 0.015,
            h: 2.72,
            mode: 'hinge',
            swing: side > 0 ? -1 : 1,
            defaultOpen: true,
            name: b.name === 'clinic' ? 'Дверь медпункта' : b.name === 'admin' ? 'Дверь регистрации' : 'Дверь закусочной',
          })
        }
      }
    }
    // Поворачиваем весь участок постройки вместе с внутренним наполнением и коллизией.
    if (b.angle) {
      const inside = original.filter(
        (s) =>
          !shell.specs.includes(s) &&
          s.k !== 'npc' &&
          s.x > b.x - b.w / 2 &&
          s.x < b.x + b.w / 2 &&
          s.z > b.z - b.d / 2 &&
          s.z < b.z + b.d / 2,
      )
      for (const s of new Set([...shell.specs.filter((s) => !remove.has(s.id)), ...inside, ...out.slice(freshStart)])) {
        ;[s.x, s.z] = rotateXZ(s.x, s.z, b.x, b.z, b.angle)
        s.ry = (s.ry ?? 0) + b.angle
      }
    }
  }
}
