import type { HUB_BUILDINGS } from '../../hub-layout'
import type { HubContext, HubShell } from '../context'
/** Общий контекст одного здания; ресурсы и счётчик ID принадлежат HubContext. */
export type BuildingContext = Pick<HubContext, 'out' | 'original' | 'add' | 'box' | 'kit'> & {
  shell: HubShell
  b: (typeof HUB_BUILDINGS)[number]
  remove: Set<string>
  freshStart: number
  clinic: boolean
  wallMat: string
}
