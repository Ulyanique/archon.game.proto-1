import { Bar } from '../../kit'
import type { InventoryViewState } from './useInventoryController'
export function Weight({ ctx }: { ctx: InventoryViewState }) {
  const { s, wt, cm } = ctx
  return <Bar value={wt} max={cm} label={`Вес · ${s.money} кр.`} color="#d9962b" warn={wt > cm} />
}
