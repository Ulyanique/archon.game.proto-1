import type { AudioManager } from '../manager'
import { sfxRecipes } from '../recipes/registry'
export function AudioManagerSfx(this: AudioManager, name: string): void {
  if (!this.ready) return
  const o = this.sfxBus
  sfxRecipes.get(name)?.call(this, o)
}
