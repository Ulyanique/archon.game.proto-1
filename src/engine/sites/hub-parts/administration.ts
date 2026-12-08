import type { B } from '../builder'

export function buildHubAdministration(b: B) {
  // Администрация
  b.building(-18, -16, 14, 10, 4.2, 's', 'concrete', { doorW: 2.8 })
  b.terminal(-23.2, -20.4, 0, 'admin', 0)
  b.box(-12.5, 0.45, -19.5, 1.8, 0.9, 0.9, 'metal')
  b.box(-12.5, 1.0, -19.5, 0.4, 0.3, 0.5, 'screen', { solid: false })
  b.box(-15.5, 0.4, -18.2, 3.0, 0.8, 1.2, 'metal')
  // кабинет: стол со стулом, картотека, полки, койка дежурного
  b.furn('desk', -21.4, -19.8, 0, 0)
  b.furn('chair', -21.4, -18.6, 0, Math.PI)
  b.furn('shelf', -12.4, -14.2, 0, -Math.PI / 2)
  b.furn('shelf', -12.4, -16.6, 0, -Math.PI / 2)
  b.furn('table', -22.6, -12.8, 0, 0)
  b.furn('chair', -22.6, -11.7, 0, Math.PI)
  b.furn('chair', -23.8, -13.6, 0, -0.4)
  b.furn('cratebox', -13.2, -20.6, 0, 0.3)
  b.furn('barrelfire', -17.5, -12.6, 0, 0)
  b.ceilLamp(-18, -16, 3.7, 'hub')
  b.ceilLamp(-22, -16, 3.7, 'hub')
}
