import { addBunkerLamp } from './lighting'
import { BUNKER_FLOOR } from './geometry'
import type { BunkerGeometry } from './geometry'

export function buildBunkerHallControls(g: BunkerGeometry) {
  // Hall-mounted controls sit at the mouths of the shared rooms.
  g.box('bunker:radio-console', 'dark', [0.82, 0.46, 0.14], [8.1, BUNKER_FLOOR + 1.23, 8.22])
  g.box('bunker:radio-display', 'indicator', [0.42, 0.18, 0.025], [8.1, BUNKER_FLOOR + 1.29, 8.3])
  g.box('bunker:radio-speaker', 'metal', [0.16, 0.18, 0.025], [7.78, BUNKER_FLOOR + 1.28, 8.3])
  g.box('bunker:radio-antenna', 'metal', [0.04, 0.56, 0.04], [8.45, BUNKER_FLOOR + 1.62, 8.22])
  // Пульт «Ночной линии»: полка, корпус с ползунками и микрофон на стойке.
  g.box('bunker:air-shelf', 'metal', [0.9, 0.04, 0.34], [9.6, BUNKER_FLOOR + 0.98, 8.38])
  g.box('bunker:air-desk', 'dark', [0.76, 0.1, 0.26], [9.6, BUNKER_FLOOR + 1.05, 8.37], [0.18, 0, 0])
  for (let i = 0; i < 6; i++) g.box('bunker:air-fader', i % 3 ? 'metal' : 'orange', [0.03, 0.03, 0.05], [9.34 + i * 0.09, BUNKER_FLOOR + 1.115, 8.4 + (i % 2) * 0.04], [0.18, 0, 0])
  g.box('bunker:air-tally', 'indicator', [0.12, 0.04, 0.03], [9.6, BUNKER_FLOOR + 1.52, 8.24])
  g.cylinder('bunker:air-mic-stand', 0.012, 0.32, [9.98, BUNKER_FLOOR + 1.16, 8.42])
  g.cylinder('bunker:air-mic', 0.035, 0.11, [9.95, BUNKER_FLOOR + 1.34, 8.45], 'dark', [0.9, 0, 0])
  g.box('bunker:breaker-panel', 'metal', [0.82, 1.12, 0.14], [23.0, BUNKER_FLOOR + 1.1, 8.22])
  g.box('bunker:breaker-panel-face', 'dark', [0.58, 0.76, 0.045], [23.0, BUNKER_FLOOR + 1.1, 8.31])
  g.box('bunker:breaker-indicator', 'indicator', [0.18, 0.12, 0.025], [23.0, BUNKER_FLOOR + 1.38, 8.33])
  g.box('bunker:breaker-switch', 'green', [0.12, 0.24, 0.035], [23.0, BUNKER_FLOOR + 0.93, 8.33])
  for (let i = 0; i < 10; i++) g.box('bunker:hall-hazard-stripe', i % 2 ? 'dark' : 'orange', [0.32, 0.035, 0.06], [5.5 + i * 0.42, BUNKER_FLOOR + 0.018, 9.12])
  addBunkerLamp(g, 'spine', 15.0, 9.1, 3.2, 12.0)
  // Рабочий свет у приёмника и пульта эфира: дальняя лампа коридора сюда не достаёт.
  addBunkerLamp(g, 'air-desk', 9.0, 9.2, 5.2, 7.0, 0xffc487)

}
