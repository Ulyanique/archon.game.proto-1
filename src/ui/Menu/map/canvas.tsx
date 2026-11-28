import type { MapControllerState } from './useMapController'
export function Canvas({ ctx }: { ctx: MapControllerState }) {
  const { ref, setView, drag } = ctx
  return (
    <canvas
      ref={ref}
      width={1180}
      height={600}
      className="border border-amber-700/30 w-full flex-1 min-h-0 cursor-grab bg-black"
      style={{ objectFit: 'contain' }}
      onMouseDown={(e) => {
        drag.current = { x: e.clientX, y: e.clientY }
      }}
      onMouseUp={() => {
        drag.current = null
      }}
      onMouseLeave={() => {
        drag.current = null
      }}
      onMouseMove={(e) => {
        if (!drag.current) return
        const sc = 1180 / (e.currentTarget.clientWidth || 1180)
        setView((v) => ({
          ...v,
          x: v.x - ((e.clientX - drag.current!.x) * sc) / v.zoom,
          z: v.z - ((e.clientY - drag.current!.y) * sc) / v.zoom,
        }))
        drag.current = { x: e.clientX, y: e.clientY }
      }}
      onWheel={(e) => setView((v) => ({ ...v, zoom: Math.max(0.08, Math.min(2, v.zoom * (e.deltaY < 0 ? 1.15 : 0.87))) }))}
    />
  )
}
