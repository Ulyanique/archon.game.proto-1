import { spawnSpec } from '../../interact'
import { heightAt } from '../../terrain'
import { spec } from '../shared'
import type { EventBuildContext } from '../types'
export function buildEventAmbush(ctx: EventBuildContext) {
  const { cx, cz, ck } = ctx

  const n = 2 + Math.floor(Math.random() * 3)
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2
    spawnSpec(
      spec(i, 'enemy', cx + Math.sin(a) * 14, heightAt(cx + Math.sin(a) * 14, cz + Math.cos(a) * 14), cz + Math.cos(a) * 14, {
        type: i === 0 && Math.random() < 0.5 ? 'raider_heavy' : 'raider',
        alert: true,
      }),
      ck,
    )
    // засада не должна быть «вечной» в сейве: id фиксирован клеткой
  }
}
