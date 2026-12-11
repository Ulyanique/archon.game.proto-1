import { FLOOR_H } from '../../hub-layout'
import type { BuildingContext } from './context'

// Лестничный ствол — две параллельные маршевые ленты под общим каркасом.
// Марш всегда прямой: 16 ступеней по 0.2 м, уклон ≈35° (лимит контроллера 54°).
// Ступени — видимая геометрия без коллизии; сплошная наклонная опорная
// поверхность даёт плавный проход и не зависит от настроек autostep.
// Марши идут «змейкой»: чётный поднимается к северу в западной ленте,
// нечётный — к югу в восточной, между ними на каждом этаже лестничная площадка.
export interface StairPlan {
  floors: number
  width: number
  run: number
  rise: number
  /** западная граница ствола */
  x0: number
  /** граница между лентами */
  midX: number
  /** восточная граница ствола */
  x1: number
  /** южный конец марша (низ чётных) */
  zLow: number
  /** северный конец марша (верх чётных) */
  zHigh: number
  flights: number
}

export function stairPlan(b: BuildingContext['b']): StairPlan {
  const floors = b.floors ?? 1
  const width = 1.5,
    run = 4.6,
    rise = FLOOR_H
  const x0 = b.x - b.w / 2 + 0.25
  const zLow = b.z + b.d / 2 - 1.2
  return { floors, width, run, rise, x0, midX: x0 + width, x1: x0 + width * 2, zLow, zHigh: zLow - run, flights: floors - 1 }
}

/** Плиты перекрытий с проёмом только над лестничным стволом. */
export function buildSlabs(ctx: BuildingContext) {
  const { b, box } = ctx
  const p = stairPlan(b)
  if (p.flights < 1) return
  const t = 0.24,
    x0 = b.x - b.w / 2,
    x1 = b.x + b.w / 2,
    z0 = b.z - b.d / 2,
    z1 = b.z + b.d / 2
  const seg = (ax: number, bx: number, az: number, bz: number, y: number) => {
    if (bx - ax < 0.01 || bz - az < 0.01) return
    box((ax + bx) / 2, y, (az + bz) / 2, bx - ax, t, bz - az, 'concrete2', { tile: 2 })
  }
  for (let level = 1; level <= p.flights; level++) {
    const y = level * FLOOR_H - t / 2
    // Западная и восточная части этажа сплошные.
    seg(x0, p.x0, z0, z1, y)
    seg(p.x1, x1, z0, z1, y)
    // Север ствола — лестничная площадка (посадка на нечётный марш),
    // юг — место выхода с него на следующий этаж.
    seg(p.x0, p.x1, z0, p.zHigh, y)
    seg(p.x0, p.x1, p.zLow, z1, y)
    // Второй марш поднимается в восточной ленте: над ним проём продолжается
    // до самого верха ствола, а западная лента перекрыта (над головой у
    // первого марша остаётся пол этажа).
    if (level >= 2) seg(p.x0, p.midX, p.zHigh, p.zLow, y)
  }
}

/** Марши, опорная поверхность, поручень и ограждение проёма. */
export function buildStairs(ctx: BuildingContext) {
  const { box } = ctx
  const p = stairPlan(ctx.b)
  if (p.flights < 1) return
  const steps = Math.round(p.rise / 0.2),
    riser = p.rise / steps,
    tread = p.run / steps
  const slope = Math.hypot(p.run, p.rise),
    tilt = Math.atan2(p.rise, p.run)
  for (let flight = 0; flight < p.flights; flight++) {
    const base = flight * FLOOR_H,
      west = flight % 2 === 0,
      dir = west ? 1 : -1,
      cx = west ? (p.x0 + p.midX) / 2 : (p.midX + p.x1) / 2,
      foot = dir > 0 ? p.zLow : p.zHigh,
      midZ = (p.zLow + p.zHigh) / 2
    for (let i = 0; i < steps; i++) {
      const top = (i + 1) * riser
      box(cx, base + top / 2, foot - dir * (i + 0.5) * tread, p.width, top, tread, 'concrete2', { solid: false })
    }
    // Опорная поверхность: ступени её визуально повторяют, поэтому на 5 см
    // ниже — нога стоит на ступени, а не над ней.
    box(
      cx,
      base + p.rise / 2 - 0.05 / Math.cos(tilt),
      midZ,
      p.width,
      0.1,
      slope,
      'concrete2',
      { rx: dir * tilt, hidden: true },
    )
    // Центральный поручень марша: наклонный стальной профиль, частые стойки и деревянная накладка.
    const railY = base + p.rise / 2 + 1.09
    const railEndExtension = 0.05 // the wood cap slightly overhangs the last tread
    box(p.midX, railY - 0.04, midZ, 0.035, 0.035, slope + 0.08, 'metal', { rx: dir * tilt, solid: false })
    box(p.midX, railY, midZ, 0.07, 0.03, slope + 0.1, 'wood', { rx: dir * tilt, solid: false })
    // Close both exposed ends with small end-grain pieces; keep the sloping run intact.
    for (const end of [-1, 1]) {
      const z = midZ + end * Math.cos(tilt) * (slope / 2 + railEndExtension)
      const y = railY - end * dir * Math.sin(tilt) * (slope / 2 + railEndExtension)
      box(p.midX, y, z, 0.072, 0.032, 0.04, 'wood', { rx: dir * tilt, solid: false })
    }
    for (let i = 0; i <= steps; i++) {
      const t = i / steps
      const z = foot - dir * t * p.run
      const y = base + t * p.rise + 0.55
      if (i % 2 === 0) box(p.midX, y, z, 0.03, 1.1, 0.03, 'metal', { solid: false })
      if (i < steps) {
        const nz = foot - dir * (i + 1) * tread
        const ny = base + (i + 1) * riser - 0.012
        // Противоскользящий стальной уголок на передней кромке каждой ступени.
        box(cx, ny, nz + dir * 0.018, p.width - 0.06, 0.028, 0.036, 'metal', { solid: false })
      }
    }
    // Второй поручень на внешней стороне каждой ленты; на восточном марше он
    // отнесён к стене жилой секции, а не дублирует центральный поручень.
    const wallAnchorX = west ? p.x0 + 0.06 : p.x1 - 0.06
    const wallRailX = west ? p.x0 + 0.28 : p.x1 - 0.28
    const outerRailY = base + p.rise / 2 + 1.09
    box(wallRailX, outerRailY - 0.04, midZ, 0.035, 0.035, slope + 0.08, 'metal', { rx: dir * tilt, solid: false })
    box(wallRailX + 0.008, outerRailY, midZ, 0.07, 0.03, slope + 0.1, 'wood', { rx: dir * tilt, solid: false })
    for (const end of [-1, 1]) {
      const z = midZ + end * Math.cos(tilt) * (slope / 2 + railEndExtension)
      const y = outerRailY - end * dir * Math.sin(tilt) * (slope / 2 + railEndExtension)
      box(wallRailX + 0.008, y, z, 0.072, 0.032, 0.04, 'wood', { rx: dir * tilt, solid: false })
    }
    for (let i = 0; i <= 8; i++) {
      const t = i / 8
      const z = foot - dir * t * p.run
      const postY = base + t * p.rise + 0.55
      box(wallRailX, postY, z, 0.03, 1.1, 0.03, 'metal', { solid: false })
      // Short brackets attach to solid wall sections, never over the west-facade windows.
      const inWestWindow = west && ((z > 27.85 && z < 29.35) || (z > 22.65 && z < 24.15))
      const bracketWidth = Math.abs(wallRailX - wallAnchorX)
      if (!inWestWindow) box((wallAnchorX + wallRailX) / 2, postY + 0.31, z, bracketWidth, 0.035, 0.035, 'metal', { solid: false })
    }
    if (flight < p.flights - 1) {
      // A short level splice softens the center-rail handoff at the switchback.
      const landingZ = west ? p.zHigh : p.zLow
      box(p.midX, base + p.rise + 1.09, landingZ, 0.07, 0.03, 0.16, 'wood', { solid: false })
    }
  }
  // Ограждение проёма со стороны этажа: дыра в плите не должна становиться
  // ловушкой. Посадка на марш остаётся свободной — ограда начинается за шагом.
  for (let level = 1; level <= p.flights; level++) {
    const y = level * FLOOR_H
    box(p.x1, y + 0.55, (p.zHigh + 0.25 + p.zLow) / 2, 0.08, 1.1, p.zLow - p.zHigh - 0.5, 'metal', { hidden: true })
    const railZ0 = p.zHigh + 0.25
    const railZ1 = p.zLow - 0.25
    for (const rz of [railZ0, railZ1]) box(p.x1, y + 0.55, rz, 0.04, 0.04, railZ1 - railZ0, 'metal', { solid: false })
    box(p.x1, y + 1.09, (railZ0 + railZ1) / 2, 0.085, 0.035, railZ1 - railZ0, 'wood', { solid: false })
    // Match the landing's baluster cadence to the stair-run supports (~0.5 m).
    for (let j = 0; j <= 8; j++) box(p.x1, y + 0.55, railZ0 + (railZ1 - railZ0) * j / 8, 0.03, 1.08, 0.03, 'metal', { solid: false })
    if (level >= 2) {
      box((p.midX + p.x1) / 2, y + 0.55, p.zHigh + 0.12, p.width, 1.1, 0.08, 'metal', { hidden: true })
      for (const rx of [p.midX + 0.08, p.x1 - 0.08]) box(rx, y + 0.55, p.zHigh + 0.25, 0.04, 0.04, p.width - 0.16, 'metal', { solid: false })
      box((p.midX + p.x1) / 2, y + 1.09, p.zHigh + 0.25, p.width - 0.04, 0.035, 0.085, 'wood', { solid: false })
      for (let j = 0; j <= 5; j++) box(p.midX + 0.08 + (p.width - 0.16) * j / 5, y + 0.55, p.zHigh + 0.25, 0.03, 1.0, 0.03, 'metal', { solid: false })
      // Западная лента перекрыта, но она идёт вдоль проёма: без ограды
      // с этажа можно шагнуть в колодец.
      box(p.midX, y + 0.55, (p.zHigh + p.zLow) / 2, 0.08, 1.1, p.zLow - p.zHigh, 'metal', { hidden: true })
      const midZ0 = p.zHigh + 0.04
      const midZ1 = p.zLow - 0.04
      for (const rz of [midZ0, midZ1]) box(p.midX, y + 0.55, rz, 0.04, 0.04, midZ1 - midZ0, 'metal', { solid: false })
      box(p.midX, y + 1.09, (midZ0 + midZ1) / 2, 0.085, 0.035, midZ1 - midZ0, 'wood', { solid: false })
      for (let j = 0; j <= 8; j++) box(p.midX, y + 0.55, midZ0 + (midZ1 - midZ0) * j / 8, 0.03, 1.08, 0.03, 'metal', { solid: false })
    }
  }
}
