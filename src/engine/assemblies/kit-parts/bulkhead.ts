import { bulbFixture } from '../bulb'
import type { KitMeshContext } from './context'
export function buildBulkhead(ctx: KitMeshContext) {
  const { p } = ctx
  p.g.add(bulbFixture())
}
