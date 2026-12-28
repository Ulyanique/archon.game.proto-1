import { BUNKER_FLOOR } from './geometry'
import { addBunkerLamp } from './lighting'
import type { BunkerGeometry } from './geometry'

export function buildBunkerAirlock(g: BunkerGeometry) {
  // Sealed inner airlock hatch, pressure wheel, hazard striping and inspection lamp.
  g.box('bunker:airlock-hatch', 'metal', [0.16, 2.45, 1.38], [2.28, BUNKER_FLOOR + 1.25, 9.1])
  g.box('bunker:airlock-hatch-reinforcement', 'dark', [0.045, 2.05, 1.02], [2.17, BUNKER_FLOOR + 1.25, 9.1])
  g.cylinder('bunker:airlock-wheel', 0.23, 0.07, [2.08, BUNKER_FLOOR + 1.32, 9.1], 'orange', [0, 0, Math.PI / 2])
  g.cylinder('bunker:airlock-wheel-hub', 0.08, 0.1, [2.02, BUNKER_FLOOR + 1.32, 9.1], 'metal', [0, 0, Math.PI / 2])
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2
    g.box('bunker:airlock-wheel-spoke', 'metal', [0.035, 0.34, 0.035], [2.0, BUNKER_FLOOR + 1.32 + Math.sin(angle) * 0.16, 9.1 + Math.cos(angle) * 0.16], [angle, 0, Math.PI / 2])
  }
  for (let i = 0; i < 7; i++) g.box('bunker:airlock-hazard-mark', i % 2 ? 'dark' : 'orange', [0.08, 0.04, 0.18], [2.06, BUNKER_FLOOR + 0.16, 8.58 + i * 0.17])
  // Светильник перенесён в коридор: над шахтой лифт проходит через высоту 3 м.
  addBunkerLamp(g, 'airlock', 4.7, 9.1, 1.8, 4.2, 0xffbd66)

}
