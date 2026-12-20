import type { ShopControllerState } from './useShopController'
export function Header({ ctx }: { ctx: ShopControllerState }) {
  const { s, def, cash } = ctx
  return (
    <div className="flex justify-between items-baseline mb-2">
      <div className="text-lg text-amber-300">{def.name}</div>
      <div className="flex gap-4 text-sm">
        <span className="text-amber-400">Ваши кредиты: {s.money}</span>
        <span className={cash <= 0 ? 'text-red-400' : cash < 100 ? 'text-amber-500' : 'text-stone-400'}>
          Касса: {cash === Infinity ? '∞' : cash} кр.
        </span>
      </div>
    </div>
  )
}
