import type { Engine } from '../engine'
export function EngineStopTitleBackdrop(this: Engine): void {
  this.titleBg?.dispose()
  this.titleBg = undefined
}
