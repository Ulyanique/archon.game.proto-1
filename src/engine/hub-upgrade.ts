export type { HubShell } from './hub-upgrade/context'
import { upgradeBuildings } from './hub-upgrade/buildings'
import { createHubContext, type HubShell } from './hub-upgrade/context'
import { upgradeInteriors } from './hub-upgrade/interiors'
import { upgradeLandscape } from './hub-upgrade/landscape'
import { upgradeEntrance } from './hub-upgrade/entrance'
import { upgradeLegacy } from './hub-upgrade/legacy'
import type { Spec } from './sites'
export function upgradeHub(source: Spec[], sourceShells: HubShell[]): Spec[] {
  const ctx = createHubContext(source, sourceShells)
  upgradeLegacy(ctx)
  upgradeBuildings(ctx)
  upgradeInteriors(ctx)
  upgradeLandscape(ctx)
  upgradeEntrance(ctx)
  return ctx.out
}
