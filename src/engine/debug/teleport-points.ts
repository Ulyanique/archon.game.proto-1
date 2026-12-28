// Точки телепорта для отладки: значимые места мира. Только для dev-сборки (см. вкладку меню).
import { SEA_LEVEL, RIVER_MOUTH, RIVER_SOURCE, coastX, riverLevel, riverZ } from '../geography/region'
import { HARBORS, berth } from '../harbor/layout'
import { BUGGY } from '../vehicles/buggy/config'
import { subBerth } from '../vehicles/submarine/config'
import { HELIPAD } from '../vehicles/helicopter/config'
import { heightAt } from '../terrain/height'

export interface TeleportPoint {
  id: string
  name: string
  /** Группа в меню: суша, вода, транспорт. */
  group: 'суша' | 'вода' | 'транспорт'
  x: number
  y: number
  z: number
  yaw: number
}

const LAND_LIFT = 1.2
const WATER_LIFT = 1.5

/** Значимые места. Высота суши — по рельефу, на воде — чуть выше уровня моря или реки. */
export function teleportPoints(): TeleportPoint[] {
  const land = (id: string, name: string, x: number, z: number, yaw = 0): TeleportPoint =>
    ({ id, name, group: 'суша', x, y: heightAt(x, z) + LAND_LIFT, z, yaw })
  const water = (id: string, name: string, x: number, z: number, level: number): TeleportPoint =>
    ({ id, name, group: 'вода', x, y: level + WATER_LIFT, z, yaw: -Math.PI / 2 })
  const harbor = HARBORS[0]!
  const south = HARBORS[1]!
  const boat = berth(harbor)
  const sub = subBerth()
  return [
    land('hub', 'Приёмная-9: площадь', 0, 0),
    land('residential', 'Приёмная-9: жилблок', -24, 26),
    land('gate', 'Ворота багги', BUGGY.spawn.x, BUGGY.spawn.z, BUGGY.spawn.yaw),
    land('harbor-pier', 'Береговая стоянка: причал', harbor.x, harbor.z),
    { id: 'boat', name: 'Катер у причала', group: 'транспорт', x: boat.x, y: boat.y + 0.5, z: boat.z, yaw: boat.yaw },
    { id: 'sub', name: 'Стоянка подлодки', group: 'транспорт', x: sub.x, y: sub.y + 0.5, z: sub.z, yaw: sub.yaw },
    land('south-post', 'Южный промерный пост', south.x, south.z),
    land('helipad', 'Вертолётная площадка', HELIPAD.x, HELIPAD.z, HELIPAD.yaw),
    water('sea', 'Море у берега', coastX(0) + 60, 0, SEA_LEVEL),
    land('river-source', 'Исток реки (сухое русло)', RIVER_SOURCE, riverZ(RIVER_SOURCE)),
    water('river-mouth', 'Устье реки', RIVER_MOUTH, riverZ(RIVER_MOUTH), riverLevel(RIVER_MOUTH)),
  ]
}
