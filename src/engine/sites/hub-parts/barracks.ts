import type { B } from '../builder'

export function buildHubBarracks(b: B) {
  // казарма
  b.building(-34, 6, 8, 14, 3.6, 'e', 'concrete2', { doorW: 2.4 })
  for (let i = 0; i < 4; i++) {
    b.furn('bed', -36.6, 0.6 + i * 3.2, 0, Math.PI / 2) // двухъярусные нары вдоль стены
    b.furn('bed', -36.6, 0.6 + i * 3.2, 1.05, Math.PI / 2)
  }
  b.furn('lockerbank', -30.6, 0.8, 0, Math.PI / 2)
  b.furn('lockerbank', -30.6, 3.0, 0, Math.PI / 2)
  b.furn('table', -33.4, 11.2, 0, 0)
  b.furn('chair', -33.4, 12.4, 0, Math.PI)
  b.furn('cratebox', -31.4, 11.4, 0, 0.25)
  b.ceilLamp(-34, 6, 3.2, 'amber')
}
