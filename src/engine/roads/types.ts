export type RoadKind = 'surface' | 'bridge' | 'tunnel'
export interface RoadPoint {
  x: number
  y: number
  z: number
}
export interface RoadSegment {
  id: string
  a: RoadPoint
  b: RoadPoint
  kind: RoadKind
  width: number
  length: number
  /** Metres along route; keeps dash phase continuous across chunk boundaries. */
  chainage: number
}
export interface RoadRoute {
  id: string
  segments: RoadSegment[]
  cost: number
  expanded: number
}
export interface RoadPlanOptions {
  height: (x: number, z: number) => number
  blocked?: (x: number, z: number) => boolean
  cell?: number
  margin?: number
  maxGrade?: number
  maxExpanded?: number
}
export const ROAD_WIDTH = 6
export const ROAD_SHOULDER = 1.2
export const TUNNEL_CLEARANCE = 4.5
