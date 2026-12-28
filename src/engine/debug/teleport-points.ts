// Точки телепорта: значимые места мира и основной транспорт. Доступны в меню «Телепорт» во всех сборках.
import { SEA_LEVEL, RIVER_MOUTH, RIVER_SOURCE, coastX, riverLevel, riverZ } from '../geography/region'
import { HARBORS, berth } from '../harbor/layout'
import { BUGGY } from '../vehicles/buggy/config'
import { subBerth } from '../vehicles/submarine/config'
import { HELIPAD } from '../vehicles/helicopter/config'
import { BUNKER_SHAFT } from '../home/bunker/shaft-geometry'
import { BUNKER_SPAWN, SURFACE_ENTRY_SPAWN } from '../../game/home'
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
const VEHICLE_LIFT = 0.5

/** Значимые места и основной транспорт. Высота суши — по рельефу, на воде — чуть выше уровня моря или реки. */
export function teleportPoints(): TeleportPoint[] {
  const land = (id: string, name: string, x: number, z: number, yaw = 0): TeleportPoint =>
    ({ id, name, group: 'суша', x, y: heightAt(x, z) + LAND_LIFT, z, yaw })
  const water = (id: string, name: string, x: number, z: number, level: number): TeleportPoint =>
    ({ id, name, group: 'вода', x, y: level + WATER_LIFT, z, yaw: -Math.PI / 2 })
  const vehicle = (id: string, name: string, x: number, y: number, z: number, yaw: number): TeleportPoint =>
    ({ id, name, group: 'транспорт', x, y, z, yaw })
  const harbor = HARBORS[0]!
  const south = HARBORS[1]!
  const boat = berth(harbor)
  const sub = subBerth()
  return [
    // Суша: Приёмная-9 и её окрестности.
    land('hub', 'Приёмная-9: площадь', 0, 0),
    { id: 'bunker', name: 'Приёмная-9: бункер (старт)', group: 'суша', x: BUNKER_SPAWN.x, y: BUNKER_SPAWN.y + LAND_LIFT, z: BUNKER_SPAWN.z, yaw: BUNKER_SPAWN.yaw },
    land('residential', 'Приёмная-9: жилблок', -24, 26),
    land('south-gate', 'Выход на поверхность: южные ворота', SURFACE_ENTRY_SPAWN.x, SURFACE_ENTRY_SPAWN.z, SURFACE_ENTRY_SPAWN.yaw),
    // Служебная шахта бункера: точка рядом с выходом платформы на землю.
    land('shaft-top', 'Выход из бункера: шахтный лифт', BUNKER_SHAFT.x, BUNKER_SHAFT.z + 2.2, 0),
    land('south-post', 'Южный промерный пост', south.x, south.z),
    land('harbor-pier', 'Береговая стоянка: причал', harbor.x, harbor.z),
    land('river-source', 'Исток реки (сухое русло)', RIVER_SOURCE, riverZ(RIVER_SOURCE)),
    // Вода.
    water('sea', 'Море у берега', coastX(0) + 60, 0, SEA_LEVEL),
    water('river-mouth', 'Устье реки', RIVER_MOUTH, riverZ(RIVER_MOUTH), riverLevel(RIVER_MOUTH)),
    // Транспорт: багги, катер, подлодка, вертолёт.
    vehicle('buggy', 'Багги у ворот', BUGGY.spawn.x, heightAt(BUGGY.spawn.x, BUGGY.spawn.z) + LAND_LIFT, BUGGY.spawn.z, BUGGY.spawn.yaw),
    vehicle('boat', 'Катер у причала', boat.x, boat.y + VEHICLE_LIFT, boat.z, boat.yaw),
    vehicle('sub', 'Подлодка на стоянке', sub.x, sub.y + VEHICLE_LIFT, sub.z, sub.yaw),
    vehicle('helicopter', 'Вертолёт на площадке', HELIPAD.x, heightAt(HELIPAD.x, HELIPAD.z) + HELIPAD.clearance + VEHICLE_LIFT, HELIPAD.z, HELIPAD.yaw),
  ]
}
