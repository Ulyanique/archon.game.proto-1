import { isDriving } from '../vehicles/buggy'
import { G, useGame } from '../../game/store'
import { X } from '../ctx'
import type { Engine } from '../engine'
import { _dir } from '../engine-config'
import { camForward } from '../player'
export function EngineInteract(this: Engine, dt: number): void {
  this.interactT -= dt
  if (this.interactT > 0) return
  this.interactT = 0.05
  const s = G()
  const P = X.player
  if (s.menu || s.dialogue || s.terminal || s.shop || P.dead || isDriving()) {
    if (s.interactPrompt) useGame.setState({ interactPrompt: null })
    this.cur = null
    return
  }
  camForward(this._f)
  const cam = X.camera.position
  let best: any = null
  let bs = 0
  for (const it of X.interactables) {
    const p = it.pos()
    const dx = p.x - cam.x,
      dy = p.y - cam.y,
      dz = p.z - cam.z
    const d = Math.hypot(dx, dy, dz)
    if (d > 3.3 + it.radius * 0.5) continue
    const dot = (dx * this._f.x + dy * this._f.y + dz * this._f.z) / (d || 1)
    const need = d < it.radius + 0.5 ? 0.35 : 0.9 - it.radius * 0.05
    if (dot < need) continue
    const pr = it.prompt()
    if (!pr) continue
    const score = dot * 2 - d * 0.2
    if (score > bs) {
      bs = score
      best = { it, pr, d }
    }
  }
  if (best) {
    // линия видимости до объекта
    const hit = X.phys.raycast(cam, _dir.copy(best.it.pos()).sub(cam).normalize(), best.d, P.body, (c) => {
      const o = X.phys.owners.get(c.handle)
      return !o || o.kind === 'static' || o.kind === 'terrain' || o.kind === 'vehicle'
    })
    if (hit && hit.dist < best.d - 1.1) best = null
  }
  const key = G().settings.bindings.use.replace('Key', '')
  this.cur = best ? { act: best.it.act, prompt: best.pr } : null
  const text = best ? `[${key}] ${best.pr}` : null
  // подсказка хвата
  let hold: string | null = null
  if (P.held) hold = '[ЛКМ] бросить · [F] отпустить'
  else if (!best) {
    const h = X.phys.raycast(cam, this._f, 3.2, P.body, (c) => X.phys.owners.get(c.handle)?.kind !== 'actor')
    if (h?.owner?.kind === 'prop' && (h.owner.ref as any).kind !== 'grenade')
      hold = `[${G().settings.bindings.grab.replace('Key', '')}] схватить (${Math.round((h.owner.ref as any).mass)} кг)`
  }
  if (text !== s.interactPrompt || hold !== s.holdPrompt) useGame.setState({ interactPrompt: text, holdPrompt: hold })
}
