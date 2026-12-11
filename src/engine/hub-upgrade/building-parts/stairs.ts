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
  // Реалистичные пропорции жилого ограждения: поручень на высоте 95 см, стойки плотно подведены к накладке.
  const handrailHeight = 0.95,
    postHeight = 0.96,
    postCenter = postHeight / 2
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
    const railY = base + p.rise / 2 + handrailHeight
    const railEndExtension = 0.05 // небольшой вылет накладки за крайние ступени
    box(p.midX, railY - 0.035, midZ, 0.035, 0.035, slope + 0.08, 'metal', { rx: dir * tilt, solid: false })
    box(p.midX, railY, midZ, 0.06, 0.035, slope + 0.1, 'wood', { rx: dir * tilt, solid: false })
    // Торцевые деревянные заглушки закрывают открытые срезы, не утолщая сам поручень.
    for (const end of [-1, 1]) {
      const z = midZ + end * Math.cos(tilt) * (slope / 2 + railEndExtension)
      const y = railY - end * dir * Math.sin(tilt) * (slope / 2 + railEndExtension)
      box(p.midX, y, z, 0.062, 0.035, 0.035, 'wood', { rx: dir * tilt, solid: false })
    }
    for (let i = 0; i < steps; i++) {
      const nz = foot - dir * (i + 1) * tread
      const ny = base + (i + 1) * riser - 0.012
      // Противоскользящий стальной уголок на передней кромке каждой ступени.
      box(cx, ny, nz + dir * 0.018, p.width - 0.06, 0.028, 0.036, 'metal', { solid: false })
    }
    // Второй поручень на внешней стороне каждой ленты; на восточном марше он
    // отнесён к стене жилой секции, а не дублирует центральный поручень.
    const wallAnchorX = west ? p.x0 + 0.06 : p.x1 - 0.06
    const wallRailX = west ? p.x0 + 0.28 : p.x1 - 0.28
    const outerRailY = base + p.rise / 2 + handrailHeight
    box(wallRailX, outerRailY - 0.035, midZ, 0.035, 0.035, slope + 0.08, 'metal', { rx: dir * tilt, solid: false })
    box(wallRailX + 0.008, outerRailY, midZ, 0.06, 0.035, slope + 0.1, 'wood', { rx: dir * tilt, solid: false })
    for (const end of [-1, 1]) {
      const z = midZ + end * Math.cos(tilt) * (slope / 2 + railEndExtension)
      const y = outerRailY - end * dir * Math.sin(tilt) * (slope / 2 + railEndExtension)
      box(wallRailX + 0.008, y, z, 0.062, 0.035, 0.035, 'wood', { rx: dir * tilt, solid: false })
    }
    // По две тонкие балясины на ступень: основания опираются на проступь, верхушки примыкают к наклонной накладке.
    const addFlightBalusters = (x: number, isCenterRail = false) => {
      const intervals = steps * 2
      for (let j = 0; j <= intervals; j++) {
        // At a switchback, replace the coincident end balusters with one proper newel post.
        const atJoint = (j === 0 && flight > 0) || (j === intervals && flight < p.flights - 1)
        if (isCenterRail && atJoint) continue
        const t = j / intervals
        const stepTop = base + Math.ceil(t * steps) * riser
        const topY = base + t * p.rise + handrailHeight
        const height = topY - stepTop
        const z = foot - dir * t * p.run
        box(x, stepTop + height / 2, z, 0.03, height, 0.03, 'metal', { solid: false })
      }
    }
    addFlightBalusters(p.midX, true)
    addFlightBalusters(wallRailX)
    for (let i = 0; i <= 8; i++) {
      const t = i / 8
      const z = foot - dir * t * p.run
      const postY = base + t * p.rise + postCenter
      // Короткие кронштейны крепятся к глухим участкам стены, не перед окнами западного фасада.
      const inWestWindow = west && ((z > 27.85 && z < 29.35) || (z > 22.65 && z < 24.15))
      const bracketWidth = Math.abs(wallRailX - wallAnchorX)
      if (!inWestWindow) box((wallAnchorX + wallRailX) / 2, postY + 0.31, z, bracketWidth, 0.035, 0.035, 'metal', { solid: false })
    }
    if (flight < p.flights - 1) {
      // Один квадратный опорный столб держит горизонтальный стык и заменяет совпадающие стойки на развороте.
      const landingZ = west ? p.zHigh : p.zLow
      const landingY = base + p.rise
      box(p.midX, landingY + postCenter, landingZ, 0.05, postHeight, 0.05, 'metal', { solid: false })
      box(p.midX, landingY + handrailHeight, landingZ, 0.06, 0.035, 0.16, 'wood', { solid: false })
    }
  }
  // Ограждение проёма со стороны этажа: дыра в плите не должна становиться
  // ловушкой. Посадка на марш остаётся свободной — ограда начинается за шагом.
  for (let level = 1; level <= p.flights; level++) {
    const y = level * FLOOR_H
    box(p.x1, y + 0.55, (p.zHigh + 0.25 + p.zLow) / 2, 0.08, 1.1, p.zLow - p.zHigh - 0.5, 'metal', { hidden: true })
    const railZ0 = p.zHigh + 0.25
    const railZ1 = p.zLow - 0.25
    box(p.x1, y + handrailHeight, (railZ0 + railZ1) / 2, 0.06, 0.035, railZ1 - railZ0, 'wood', { solid: false })
    for (const endZ of [railZ0, railZ1]) box(p.x1, y + handrailHeight, endZ, 0.062, 0.035, 0.035, 'wood', { solid: false })
    // Keep clear gaps below 12 cm so the landing balustrade reads as real infill.
    const landingPostIntervals = Math.ceil((railZ1 - railZ0) / 0.14)
    for (let j = 0; j <= landingPostIntervals; j++) {
      const z = railZ0 + (railZ1 - railZ0) * j / landingPostIntervals
      box(p.x1, y + postCenter, z, 0.03, postHeight, 0.03, 'metal', { solid: false })
    }
    if (level >= 2) {
      // Keep the safety collider at the stair head, but do not draw a crosswise
      // balustrade here: it visually seals the only walk-in opening to the flight.
      box((p.midX + p.x1) / 2, y + 0.55, p.zHigh + 0.12, p.width, 1.1, 0.08, 'metal', { hidden: true })
      // Западная лента перекрыта, но она идёт вдоль проёма: без ограды
      // с этажа можно шагнуть в колодец.
      box(p.midX, y + 0.55, (p.zHigh + p.zLow) / 2, 0.08, 1.1, p.zLow - p.zHigh, 'metal', { hidden: true })
      const midZ0 = p.zHigh + 0.04
      const midZ1 = p.zLow - 0.04
      box(p.midX, y + handrailHeight, (midZ0 + midZ1) / 2, 0.06, 0.035, midZ1 - midZ0, 'wood', { solid: false })
      for (const endZ of [midZ0, midZ1]) box(p.midX, y + handrailHeight, endZ, 0.062, 0.035, 0.035, 'wood', { solid: false })
      const midRailIntervals = Math.ceil((midZ1 - midZ0) / 0.14)
      for (let j = 0; j <= midRailIntervals; j++) {
        const z = midZ0 + (midZ1 - midZ0) * j / midRailIntervals
        box(p.midX, y + postCenter, z, 0.03, postHeight, 0.03, 'metal', { solid: false })
      }
    }
  }
}
