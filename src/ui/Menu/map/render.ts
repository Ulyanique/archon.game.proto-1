import { drawHarbors } from './layers/harbors'
import { drawSubsurface } from './layers/subsurface'
import { drawWater } from './layers/water'
import type { GameState } from '../../../game/store'
import { drawPlayer } from './layers/player'
import { drawQuests } from './layers/quests'
import { drawSites } from './layers/sites'
import { drawStorm } from './layers/storm'
import { drawRoads } from './layers/roads'
import { drawTerrain } from './layers/terrain'
import type { MapKind } from './model'
export interface MapView {
  x: number
  z: number
  zoom: number
}
export interface MapDrawContext {
  g: CanvasRenderingContext2D
  W: number
  H: number
  toX: (x: number) => number
  toY: (z: number) => number
  view: MapView
  s: GameState
  kinds: Record<MapKind, boolean>
  showQuests: boolean
}
export function renderMap(c: HTMLCanvasElement, view: MapView, s: GameState, kinds: Record<MapKind, boolean>, showQuests: boolean) {
  const g = c.getContext('2d')!
  const W = c.width,
    H = c.height
  g.fillStyle = '#05080a'
  g.fillRect(0, 0, W, H)
  const toX = (x: number) => W / 2 + (x - view.x) * view.zoom,
    toY = (z: number) => H / 2 + (z - view.z) * view.zoom

  const ctx = { g, W, H, toX, toY, view, s, kinds, showQuests }
  drawTerrain(ctx)
  drawWater(ctx)
  drawRoads(ctx)
  drawSites(ctx)
  drawSubsurface(ctx)
  drawHarbors(ctx)
  drawStorm(ctx)
  drawQuests(ctx)
  drawPlayer(ctx)
}
