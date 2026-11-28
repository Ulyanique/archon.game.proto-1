import { useEffect, useRef, useState } from 'react'
import { CHUNK, SITE_CELL, heightAt, radAt, siteForCell } from '../../../engine/terrain'
import { questMarkers } from '../../../game/logic'
import { useGame } from '../../../game/store'
import { Title } from '../../kit'

export const colCache = new Map<string, string>()

export function chunkColor(cx: number, cz: number): string {
  const k = cx + ',' + cz
  let c = colCache.get(k)
  if (c) return c
  const x = cx * CHUNK + CHUNK / 2,
    z = cz * CHUNK + CHUNK / 2
  const h = heightAt(x, z),
    r = radAt(x, z)
  const l = Math.max(0.15, Math.min(0.75, 0.3 + h / 120))
  const R = Math.round(255 * (l * 0.85 + r * 0.1)),
    G = Math.round(255 * (l * 0.9 + r * 0.25)),
    B = Math.round(255 * (l * 0.8 - r * 0.1))
  c = `rgb(${R},${G},${B})`
  colCache.set(k, c)
  return c
}

export const MAP_KINDS = [
  { id: 'hub', name: 'Поселения', color: '#6fa86a' },
  { id: 'archive', name: 'Объект К', color: '#c0463a' },
  { id: 'hostile', name: 'Опасные', color: '#b8603a' },
  { id: 'site', name: 'Прочие сайты', color: '#d9962b' },
] as const

export type MapKind = (typeof MAP_KINDS)[number]['id']

export const kindOf = (type: string): MapKind =>
  type === 'hub' || type === 'hamlet' ? 'hub' : type === 'archive' ? 'archive' : type === 'raidcamp' || type === 'camp' ? 'hostile' : 'site'

export function MapTab() {
  const s = useGame()
  const ref = useRef<HTMLCanvasElement>(null)
  const [view, setView] = useState({ x: s.pose.x, z: s.pose.z, zoom: 0.5 })
  const [kinds, setKinds] = useState<Record<MapKind, boolean>>({ hub: true, archive: true, hostile: true, site: true })
  const [showQuests, setShowQuests] = useState(true)
  const drag = useRef<{ x: number; y: number } | null>(null)
  useEffect(() => {
    const c = ref.current
    if (!c) return
    const g = c.getContext('2d')!
    const W = c.width,
      H = c.height
    g.fillStyle = '#05080a'
    g.fillRect(0, 0, W, H)
    const toX = (x: number) => W / 2 + (x - view.x) * view.zoom,
      toY = (z: number) => H / 2 + (z - view.z) * view.zoom
    const sz = CHUNK * view.zoom
    for (const k of s.discovered) {
      const [cx, cz] = k.split(',').map(Number)
      const px = toX(cx * CHUNK),
        py = toY(cz * CHUNK)
      if (px < -sz || py < -sz || px > W || py > H) continue
      g.fillStyle = chunkColor(cx, cz)
      g.fillRect(px, py, sz + 0.6, sz + 0.6)
    }
    g.strokeStyle = 'rgba(217,150,43,.07)'
    g.lineWidth = 1
    for (let x = Math.floor((view.x - W / 2 / view.zoom) / 256) * 256; x < view.x + W / 2 / view.zoom; x += 256) {
      g.beginPath()
      g.moveTo(toX(x), 0)
      g.lineTo(toX(x), H)
      g.stroke()
    }
    for (let z = Math.floor((view.z - H / 2 / view.zoom) / 256) * 256; z < view.z + H / 2 / view.zoom; z += 256) {
      g.beginPath()
      g.moveTo(0, toY(z))
      g.lineTo(W, toY(z))
      g.stroke()
    }
    // сайты в открытых областях
    const ci0 = Math.floor((view.x - W / 2 / view.zoom + SITE_CELL / 2) / SITE_CELL),
      ci1 = Math.floor((view.x + W / 2 / view.zoom + SITE_CELL / 2) / SITE_CELL)
    const cj0 = Math.floor((view.z - H / 2 / view.zoom + SITE_CELL / 2) / SITE_CELL),
      cj1 = Math.floor((view.z + H / 2 / view.zoom + SITE_CELL / 2) / SITE_CELL)
    g.font = '11px monospace'
    for (let j = cj0; j <= cj1; j++)
      for (let i = ci0; i <= ci1; i++) {
        const st = siteForCell(i, j)
        if (!st) continue
        if (!kinds[kindOf(st.type)]) continue
        const key = Math.floor(st.x / CHUNK) + ',' + Math.floor(st.z / CHUNK)
        if (!s.discovered.includes(key) && st.type !== 'hub') continue
        const px = toX(st.x),
          py = toY(st.z)
        g.strokeStyle = '#d9962b'
        g.fillStyle =
          st.type === 'hub'
            ? '#6fa86a'
            : st.type === 'archive'
              ? '#c0463a'
              : st.type === 'raidcamp' || st.type === 'camp'
                ? '#b8603a'
                : '#d9962b'
        g.beginPath()
        g.arc(px, py, st.type === 'hub' ? 7 : 5, 0, 7)
        g.fill()
        g.stroke()
        g.fillStyle = '#e8dcc0'
        g.fillText(st.name, px + 9, py + 4)
      }
    if (showQuests)
      for (const m of questMarkers()) {
        const px = toX(m.x),
          py = toY(m.z)
        g.fillStyle = '#ffd060'
        g.save()
        g.translate(px, py)
        g.rotate(Math.PI / 4)
        g.fillRect(-5, -5, 10, 10)
        g.restore()
        g.fillStyle = '#ffe9a0'
        g.fillText(m.title, px + 10, py - 8)
      }
    const ppx = toX(s.pose.x),
      ppy = toY(s.pose.z)
    g.save()
    g.translate(ppx, ppy)
    g.rotate(-s.pose.yaw + Math.PI)
    g.fillStyle = '#fff'
    g.beginPath()
    g.moveTo(0, 9)
    g.lineTo(6, -6)
    g.lineTo(-6, -6)
    g.closePath()
    g.fill()
    g.restore()
  }, [view, s.discovered, s.pose, s.quests, kinds, showQuests])
  return (
    <div className="h-full flex flex-col">
      <div className="flex justify-between items-center mb-2">
        <Title>Карта мира · бесконечна · исследовано {s.discovered.length} секторов</Title>
        <div className="flex gap-1 items-center">
          {MAP_KINDS.map((k) => (
            <button
              key={k.id}
              className={`btn text-[10px] ${kinds[k.id] ? 'border-amber-500' : 'opacity-40'}`}
              onClick={() => setKinds((m) => ({ ...m, [k.id]: !m[k.id] }))}
            >
              <span className="inline-block w-2 h-2 mr-1 align-middle" style={{ background: k.color }} />
              {k.name}
            </button>
          ))}
          <button className={`btn text-[10px] ${showQuests ? 'border-amber-500' : 'opacity-40'}`} onClick={() => setShowQuests((v) => !v)}>
            ◆ Задания
          </button>
          <button className="btn" onClick={() => setView({ x: s.pose.x, z: s.pose.z, zoom: view.zoom })}>
            ◎ Я
          </button>
          <button className="btn" onClick={() => setView({ ...view, zoom: Math.min(2, view.zoom * 1.4) })}>
            +
          </button>
          <button className="btn" onClick={() => setView({ ...view, zoom: Math.max(0.08, view.zoom / 1.4) })}>
            −
          </button>
        </div>
      </div>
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
      <div className="text-[11px] text-stone-500 mt-1">
        Перетаскивание — сдвиг, колесо — масштаб. Неисследованные области скрыты; мир продолжается во все стороны. Зелёные пятна — зоны
        радиации, ◆ — активные задания. Фильтры сверху включают и выключают слои.
      </div>
    </div>
  )
}
