import type { Engine } from '../engine'
export function EngineUnlock(this: Engine): void {
  document.exitPointerLock?.()
}
