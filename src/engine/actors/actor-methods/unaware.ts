import type { Actor } from '../actor'
export function ActorUnaware(this: Actor): boolean {
  return this.state === 'idle' || this.state === 'patrol'
}
