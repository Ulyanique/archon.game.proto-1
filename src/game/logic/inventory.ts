import { ITEMS } from '../data'
import { derived } from '../rules'
import { G, useGame } from '../store'

// ───── инвентарь ─────
export const count = (id: string) => G().inventory[id] ?? 0

export const hasItem = (id: string) => count(id) > 0

export function addItem(id: string, n = 1, silent = false) {
  if (n <= 0 || !ITEMS[id]) return
  useGame.setState((s) => ({ inventory: { ...s.inventory, [id]: (s.inventory[id] ?? 0) + n } }))
  if (!silent) G().note(`Получено: ${ITEMS[id].name}${n > 1 ? ' ×' + n : ''}`, 'good')
  autoQuick(id)
}

export function removeItem(id: string, n = 1) {
  const have = count(id)
  const left = have - n
  useGame.setState((s) => {
    const inv = { ...s.inventory }
    if (left <= 0) delete inv[id]
    else inv[id] = left
    return { inventory: inv }
  })
}

export function autoQuick(id: string) {
  const it = ITEMS[id]
  if (!it) return
  if (!(it.cat === 'weapon' || it.cat === 'medicine')) return
  const q = G().quick
  if (q.includes(id)) return
  const i = q.indexOf(null)
  if (i >= 0) {
    const nq = [...q]
    nq[i] = id
    useGame.setState({ quick: nq })
  }
}

export function weightOf(): number {
  const s = G()
  let w = 0
  for (const [id, n] of Object.entries(s.inventory)) w += (ITEMS[id]?.weight ?? 0) * n
  return Math.round(w * 10) / 10
}

export const carryMax = () => derived(G().character).carry + (G().companion.active ? 40 : 0)
