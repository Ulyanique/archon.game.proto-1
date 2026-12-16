import { BUNKER_FLOOR } from '../geometry'
import type { BunkerGeometry } from '../geometry'

/** Cable tray and vertical drops keep the corridor service wiring organized and legible. */
export function buildBunkerCirculationServices(g: BunkerGeometry) {
  const trayX0 = 6.2
  const trayX1 = 25.35
  const trayZ = 9.55
  g.box('bunker:cable-tray:back', 'dark', [trayX1 - trayX0, 0.1, 0.24], [(trayX0 + trayX1) / 2, BUNKER_FLOOR + 2.47, trayZ])
  g.box('bunker:cable-tray:cover', 'dark', [trayX1 - trayX0, 0.045, 0.19], [(trayX0 + trayX1) / 2, BUNKER_FLOOR + 2.59, trayZ])
  for (const [id, material, z] of [['power', 'orange', trayZ - 0.055], ['signal', 'green', trayZ], ['ground', 'metal', trayZ + 0.055]] as const)
    g.cylinder(`bunker:cable-tray:bundle:${id}`, 0.018, trayX1 - trayX0 - 0.3, [(trayX0 + trayX1) / 2, BUNKER_FLOOR + 2.54, z], material, [0, 0, Math.PI / 2])
  for (const side of [-1, 1])
    g.box(`bunker:cable-tray:edge-rail:${side}`, 'metal', [trayX1 - trayX0, 0.025, 0.025], [(trayX0 + trayX1) / 2, BUNKER_FLOOR + 2.53, trayZ + side * 0.105])
  for (let x = 7.2; x < 25; x += 3.6) {
    g.box('bunker:cable-tray:support', 'metal', [0.055, 0.18, 0.055], [x, BUNKER_FLOOR + 2.67, trayZ])
    g.box('bunker:cable-tray:label', 'orange', [0.16, 0.018, 0.025], [x, BUNKER_FLOOR + 2.58, trayZ + 0.14])
  }

  // Drops feed the receiver and breaker panel without crossing the clear head-height envelope.
  for (const [id, x] of [['radio', 8.1], ['breaker', 23.0]] as const) {
    g.box(`bunker:cable-drop:${id}`, 'metal', [0.06, 0.88, 0.06], [x, BUNKER_FLOOR + 2.0, 9.42])
    g.box(`bunker:cable-run:${id}`, 'metal', [0.06, 0.06, 1.05], [x, BUNKER_FLOOR + 1.55, 8.92])
    for (const y of [1.45, 2.0, 2.45])
      g.box(`bunker:cable-clip:${id}:${y}`, 'orange', [0.085, 0.055, 0.085], [x, BUNKER_FLOOR + y, 9.42])
  }

  // Numbered aisle markers are raised onto the side rail rather than painted on walking surfaces.
  for (let i = 0; i < 8; i++) {
    const x = 7.2 + i * 2.4
    g.box(`bunker:aisle-marker:${i + 1}`, i < 3 ? 'orange' : 'green', [0.22, 0.08, 0.035], [x, BUNKER_FLOOR + 1.92, 8.13])
  }
}
