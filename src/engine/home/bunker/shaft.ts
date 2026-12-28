// Служебная шахта бункера: лифт из шлюза на поверхность. Единственный выход из бункера, кроме меню.
// Платформа проходит сквозь крышу и пол бункера через проёмы и через вырезанный в рельефе проём.
// Наверху садится заподлицо с землёй; по краю проёма стоит бордюр.
import { spawnLift } from '../../interact/lifts'
import type { BunkerGeometry } from './geometry'
import { BUNKER_SHAFT, SHAFT_BOTTOM_TOP, SHAFT_CURB_HEIGHT, SHAFT_TERRAIN_HOLE, SHAFT_TOP_TOP, slabPieces } from './shaft-geometry'
import { setBunkerTransit } from './transit'

export { BUNKER_SHAFT, SHAFT_BOTTOM_TOP, SHAFT_TOP_TOP, SHAFT_TERRAIN_HOLE, slabPieces }

/** Перекрытие бункера с проёмом шахты: плита и коллайдер на каждый кусок. */
export function buildSlabWithShaft(g: BunkerGeometry, name: string, material: string, y: number, thickness: number) {
  slabPieces().forEach((r, i) => {
    const sx = r.x1 - r.x0
    const sz = r.z1 - r.z0
    const cx = (r.x0 + r.x1) / 2
    const cz = (r.z0 + r.z1) / 2
    g.box(`${name}:${i}`, material, [sx, thickness, sz], [cx, y, cz])
    g.collider(cx, y, cz, sx, thickness, sz)
  })
}

/** Бордюр по краю проёма на поверхности: четыре стенки внутри проёма, платформа проходит внутри них. */
export function buildShaftCurb(g: BunkerGeometry) {
  const h = SHAFT_TERRAIN_HOLE
  const t = 0.2
  const y = SHAFT_CURB_HEIGHT / 2
  const walls: Array<[number, number, number, number]> = [
    [h.x0 + t / 2, (h.z0 + h.z1) / 2, t, h.z1 - h.z0],
    [h.x1 - t / 2, (h.z0 + h.z1) / 2, t, h.z1 - h.z0],
    [(h.x0 + h.x1) / 2, h.z0 + t / 2, h.x1 - h.x0, t],
    [(h.x0 + h.x1) / 2, h.z1 - t / 2, h.x1 - h.x0, t],
  ]
  walls.forEach(([cx, cz, sx, sz], i) => {
    g.box(`bunker:shaft-curb:${i}`, 'concrete2', [sx, SHAFT_CURB_HEIGHT, sz], [cx, y, cz])
    g.collider(cx, y, cz, sx, SHAFT_CURB_HEIGHT, sz)
  })
}

/** Лифт шахты: из шлюза до поверхности. Прибытие переключает режим бункера (нижний/верхний уровень). */
export function spawnBunkerShaft(key: string) {
  const s = BUNKER_SHAFT
  spawnLift(
    {
      id: s.id,
      k: 'lift',
      label: 'Шахтный лифт',
      x: s.x,
      y: SHAFT_BOTTOM_TOP - 0.3,
      z: s.z,
      y1: SHAFT_TOP_TOP,
      size: s.size,
      onArrive: (top: boolean) => setBunkerTransit(!top),
    },
    key,
  )
}
