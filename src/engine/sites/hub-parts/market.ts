import type { B } from '../builder'

export function buildHubMarket(b: B) {
  // торговая лавка + навес
  b.box(-14, 0.6, 17.3, 6, 1.2, 1.1, 'metal')
  for (const dx of [-3, 3]) b.box(-14 + dx, 1.7, 14.4, 0.2, 3.4, 0.2, 'dark')
  b.box(-14, 3.45, 16, 7, 0.2, 5, 'green')
  b.ceilLamp(-14, 15.8, 3.2, 'hub')
  b.crate(-18.5, 15.2)
  b.crate(-18.4, 16.4)
  b.barrel(-10.2, 14.6)
}
