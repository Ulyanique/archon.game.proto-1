import type { KitMeshContext } from './kit-parts/context'
import { buildSign } from './kit-parts/sign'
import { kitBuilders } from './kit-registry'
import { tree } from './tree'
export function buildKit(ctx: KitMeshContext) {
  const { p, variant, kind } = ctx
  if (kind === 'tree' || kind === 'poplar') tree(p, variant, kind === 'poplar')
  else if (kind.startsWith('sign-')) buildSign(ctx)
  else kitBuilders.get(kind)?.(ctx)
}
