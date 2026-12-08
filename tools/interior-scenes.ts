// Координаты берём из того же seed/генератора, что и игра, без ручных ID сайтов.
import { siteForCell, type Site } from '../src/engine/terrain'

export interface InteriorScene {
  id: string; site: string; type: string; origin: [number, number, number]
  eye: [number, number, number]; target: [number, number, number]
}
export function interiorScenes(): InteriorScene[] {
  const sites: Site[] = []
  for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) {
    const s = siteForCell(i, j); if (s) sites.push(s)
  }
  const nearest = (type: string) => {
    const s = sites.filter((s) => s.type === type).sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z))[0]
    if (!s) throw new Error(`Нет сайта ${type} в тестовом радиусе`)
    return s
  }
  const scene = (id: string, type: string, eye: [number, number, number], target: [number, number, number]): InteriorScene => {
    const s = nearest(type)
    return { id, site: s.id, type, origin: [s.x, s.y0, s.z], eye, target }
  }
  return [
    scene('archive-staff', 'archive', [5, 1.7, 7], [-9.6, 1.0, 6.6]),
    scene('bunker-desk', 'bunker', [-1.2, 1.7, 2.0], [3.4, 1.0, -1.2]),
    scene('lab-desks', 'lab', [-3.5, 1.7, 3.4], [3.2, 1.0, 1.4]),
    scene('hamlet-west', 'hamlet', [-8, 1.7, -2.1], [-12.2, 0.8, -4]),
    scene('hamlet-east', 'hamlet', [8, 1.7, 4.1], [12, 1.0, 0.4]),
    scene('ruin-room', 'ruin', [0, 1.7, 2.6], [-3, 0.9, -2]),
  ]
}
console.log(JSON.stringify(interiorScenes()))
