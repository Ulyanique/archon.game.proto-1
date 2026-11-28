import { ARCH } from '../../game/story'
import { CHUNK, heightAt } from '../terrain'
import { type Spec } from './types'

// ───── ЛЭП от хаба до Объекта К ─────
export const POLES: Spec[] = []

{
  const x0 = 62,
    z0 = 6,
    x1 = ARCH.x - 40,
    z1 = ARCH.z + 4
  const n = 9
  for (let i = 0; i <= n; i++) {
    const x = x0 + ((x1 - x0) * i) / n,
      z = z0 + ((z1 - z0) * i) / n
    POLES.push({ id: 'pole' + i, k: 'pole', x, y: heightAt(x, z), z })
  }
}

export const poleBuckets = new Map<string, Spec[]>()

for (const p of POLES) {
  const k = Math.floor(p.x / CHUNK) + ',' + Math.floor(p.z / CHUNK)
  ;(poleBuckets.get(k) ?? poleBuckets.set(k, []).get(k)!).push(p)
}

export const POLE_NEXT = POLES
