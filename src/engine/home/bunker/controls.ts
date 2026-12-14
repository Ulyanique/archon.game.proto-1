import { addBunkerLamp } from './lighting'
import { BUNKER_FLOOR } from './geometry'
import type { BunkerGeometry } from './geometry'

export function buildBunkerHallControls(g: BunkerGeometry) {
  // Hall-mounted controls sit at the mouths of the shared rooms.
  g.box('bunker:radio-console', 'dark', [0.82, 0.46, 0.14], [8.1, BUNKER_FLOOR + 1.23, 8.22])
  g.box('bunker:radio-display', 'indicator', [0.42, 0.18, 0.025], [8.1, BUNKER_FLOOR + 1.29, 8.3])
  g.box('bunker:radio-speaker', 'metal', [0.16, 0.18, 0.025], [7.78, BUNKER_FLOOR + 1.28, 8.3])
  g.box('bunker:radio-antenna', 'metal', [0.04, 0.56, 0.04], [8.45, BUNKER_FLOOR + 1.62, 8.22])
  g.box('bunker:breaker-panel', 'metal', [0.82, 1.12, 0.14], [23.0, BUNKER_FLOOR + 1.1, 8.22])
  g.box('bunker:breaker-panel-face', 'dark', [0.58, 0.76, 0.045], [23.0, BUNKER_FLOOR + 1.1, 8.31])
  g.box('bunker:breaker-indicator', 'indicator', [0.18, 0.12, 0.025], [23.0, BUNKER_FLOOR + 1.38, 8.33])
  g.box('bunker:breaker-switch', 'green', [0.12, 0.24, 0.035], [23.0, BUNKER_FLOOR + 0.93, 8.33])
  for (let i = 0; i < 10; i++) g.box('bunker:hall-hazard-stripe', i % 2 ? 'dark' : 'orange', [0.32, 0.035, 0.06], [5.5 + i * 0.42, BUNKER_FLOOR + 0.018, 9.12])
  addBunkerLamp(g, 'spine', 15.0, 9.1, 3.2, 12.0)

}
