import type { B } from '../builder'

export function buildHubChapel(b: B) {
  // часовня
  b.building(-30, -32, 8, 8, 4, 's', 'plasterB', { doorW: 2.2 })
  b.terminal(-33.3, -34.8, 0, 'church', 0)
  b.box(-30, 0.5, -35.4, 2.2, 1.0, 0.8, 'concrete')
  b.box(-30, 1.7, -35.6, 0.15, 1.6, 0.15, 'metal', { solid: false })
  b.box(-30, 2.0, -35.6, 0.9, 0.12, 0.12, 'metal', { solid: false })
  b.ceilLamp(-30, -32, 3.5, 'green')
  b.ceilLamp(-33, -35, 2.6, 'green')
  for (let i = 0; i < 3; i++) {
    b.furn('chair', -32.6, -31.2 + i * 1.6, 0, Math.PI / 2)
    b.furn('chair', -27.6, -31.2 + i * 1.6, 0, -Math.PI / 2)
  }
  b.furn('barrelfire', -30, -28.6, 0, 0) // свечи/огонь у входа
}
