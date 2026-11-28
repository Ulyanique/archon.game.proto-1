import { Canvas } from '../map/canvas'
import { Toolbar } from '../map/toolbar'
import { useMapController } from '../map/useMapController'
export { chunkColor, colCache, kindOf, MAP_KINDS, type MapKind } from '../map/model'
export function MapTab() {
  const ctx = useMapController()
  return (
    <div className="h-full flex flex-col">
      <Toolbar ctx={ctx} />
      <Canvas ctx={ctx} />
      <div className="text-[11px] text-stone-500 mt-1">
        Перетаскивание — сдвиг, колесо — масштаб. Неисследованные области скрыты; мир продолжается во все стороны. Зелёные пятна — зоны
        радиации, ◆ — активные задания. Фильтры сверху включают и выключают слои.
      </div>
    </div>
  )
}
