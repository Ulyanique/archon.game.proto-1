import { bulbFixture } from '../bulb'
import { metal } from '../resources'
import type { KitMeshContext } from './context'
export function buildStreetLamp(ctx: KitMeshContext) {
  const { p } = ctx

  p.cylinder('pole-flange', metal, 0.18, 0.06, [0, 0.05, 0])
  p.cylinder('tapered-pole', metal, 0.065, 4.3, [0, 2.18, 0])

  p.beam('outreach-arm', metal, [0, 4.32, 0], [0.42, 4.32, 0], 0.035)

  for (const x of [-0.11, 0.11]) for (const z of [-0.11, 0.11]) p.cylinder('anchor-bolt', metal, 0.016, 0.07, [x, 0.08, z])

  const fixture = bulbFixture()
  fixture.position.set(0.42, 4.14, 0)
  p.g.add(fixture)
}
