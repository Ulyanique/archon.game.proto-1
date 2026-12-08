import type { B } from '../builder'

export function buildHubMarket(b: B) {
  // торговая лавка + навес
  b.box(-14, 0.6, 17.3, 6, 1.2, 1.1, 'metal')
  for (const dx of [-3, 3]) b.box(-14 + dx, 1.7, 14.4, 0.2, 3.4, 0.2, 'dark')
  b.box(-14, 3.45, 16, 7, 0.2, 5, 'green')
  b.ceilLamp(-14, 15.8, 3.2, 'hub')
  // Ящики у южной кромки навеса: коридор между прилавком и западной
  // частью площади остаётся проходимым для NPC.
  b.crate(-18.6, 12.9)
  b.crate(-17.7, 12.2)
  b.barrel(-10.2, 14.6)
}
