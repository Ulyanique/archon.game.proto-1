import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { addNode, connect, duplicateNodes, removeNodes, setNodeValue } from '../../engine/graph/edit'
import type { Graph, NodeRegistry, PinDef } from '../../engine/graph/types'
import { findOutput, validateGraph } from '../../engine/graph/validate'
import { GEOMETRY_REGISTRY } from '../../engine/geometry-graph/nodes'
import { LOGIC_REGISTRY } from '../../engine/logic/nodes'
import { MATERIAL_REGISTRY } from '../../engine/material-graph/nodes'
import { traceKey, useTrace } from '../play/trace'
import { graphOf, setGraph } from '../state/commands'
import { edit, objectById, setStudio, settle, studio, toast, useStudio, type GraphTarget } from '../state/store'
import { IconButton, TextField } from '../ui/fields'
import { Thumb } from '../ui/Thumb'
import { arrange, graphBounds, nodeHeight, NODE_WIDTH, nearestPin, pinPoint, wirePath } from './layout'
import { matchingPin, NodeSearch, type SearchRequest } from './NodeSearch'
import { NodeView, PIN_COLORS, type NodeEvents } from './NodeView'

const REGISTRIES: Record<GraphTarget['type'], NodeRegistry> = { material: MATERIAL_REGISTRY, geometry: GEOMETRY_REGISTRY, logic: LOGIC_REGISTRY }
interface Wire { node: string; side: 'in' | 'out'; pin: PinDef; x: number; y: number }
type Drag = { kind: 'pan'; x: number; y: number } | { kind: 'nodes'; x: number; y: number; start: Map<string, { x: number; y: number }>; moved: boolean } | { kind: 'box'; x: number; y: number; base: string[] } | { kind: 'wire' }

/** Один редактор на три графа: материал, форму и логику. */
export function GraphEditor({ target }: { target: GraphTarget }) {
  const graph = useStudio((state) => (state.document ? graphOf(state.document, target) : null)), registry = REGISTRIES[target.type]
  const name = useStudio((state) => (target.type === 'material' ? state.document?.materials.find((item) => item.id === target.id)?.name : objectById(state.document, target.id)?.name) ?? 'Уровень')
  const sceneObjects = useStudio((state) => state.document?.objects)
  const objects = useMemo(() => [['self', 'Этот объект'], ...(sceneObjects ?? []).map((item) => [item.id, item.name])] as [string, string][], [sceneObjects])
  const box = useRef<HTMLDivElement>(null), drag = useRef<Drag | null>(null)
  const [view, setView] = useState({ x: 40, y: 40, zoom: 0.85 }), [selected, setSelected] = useState<readonly string[]>([]), [wire, setWire] = useState<Wire | null>(null), [search, setSearch] = useState<SearchRequest | null>(null), [marquee, setMarquee] = useState<{ x: number; y: number; width: number; height: number } | null>(null)
  const issues = useMemo(() => (graph ? validateGraph(graph, registry) : []), [graph, registry])
  const targetKey = `${target.type}:${target.id}`
  const live = useTrace((state) => (target.type === 'logic' ? state.graphs[traceKey(target.id)] : undefined))

  const write = (next: Graph, label: string, key?: string) => setGraph(target, next, label, key ? `${targetKey}:${key}` : undefined)
  const world = (event: { clientX: number; clientY: number }) => { const area = box.current!.getBoundingClientRect(); return { x: (event.clientX - area.left - view.x) / view.zoom, y: (event.clientY - area.top - view.y) / view.zoom } }
  const fit = () => { const area = box.current, current = graphOf(studio().document!, target); if (!area || !current) return; const bounds = graphBounds(current.nodes, registry), zoom = Math.min(1, Math.max(0.5, Math.min((area.clientWidth - 200) / bounds.width, (area.clientHeight - 40) / bounds.height)))
    // Если граф не помещается читаемым, виден его выход — с него начинают чтение.
    const spare = area.clientWidth - 180 - bounds.width * zoom, below = area.clientHeight - bounds.height * zoom
    setView({ zoom, x: (spare > 0 ? spare / 2 : spare) - bounds.x * zoom, y: (below > 0 ? below / 2 : 16) - bounds.y * zoom }) }
  useLayoutEffect(() => { fit(); setSelected([]); setSearch(null) }, [targetKey]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const element = box.current!
    const wheel = (event: WheelEvent) => { if ((event.target as Element).closest('.st-node-search')) return; event.preventDefault(); const area = element.getBoundingClientRect(), px = event.clientX - area.left, py = event.clientY - area.top; setView((value) => { if (event.shiftKey) return { ...value, x: value.x - event.deltaY }; const zoom = Math.min(2, Math.max(0.2, value.zoom * Math.exp(-Math.max(-120, Math.min(120, event.deltaY)) * 0.0014))); return { zoom, x: px - ((px - value.x) / value.zoom) * zoom, y: py - ((py - value.y) / value.zoom) * zoom } }) }
    element.addEventListener('wheel', wheel, { passive: false })
    return () => element.removeEventListener('wheel', wheel)
  }, [])

  const latest = { graph, view, selected, world, write }
  const current = useRef(latest)
  current.current = latest
  const [events] = useState<NodeEvents>(() => ({
    grab: (event, id) => {
      if (event.button !== 0 || (event.target as Element).closest('input,select,textarea,button,.st-num,.st-color')) { if (event.button === 0) event.stopPropagation(); return }
      event.stopPropagation()
      box.current!.focus({ preventScroll: true })
      const { graph, selected } = current.current, many = event.shiftKey || event.ctrlKey || event.metaKey
      const next = many ? (selected.includes(id) ? selected.filter((item) => item !== id) : [...selected, id]) : selected.includes(id) ? selected : [id]
      setSelected(next)
      drag.current = { kind: 'nodes', x: event.clientX, y: event.clientY, start: new Map(graph!.nodes.filter((node) => next.includes(node.id)).map((node) => [node.id, { x: node.x, y: node.y }])), moved: false }
      box.current!.setPointerCapture(event.pointerId)
    },
    pin: (event, id, side, pin) => {
      if (event.button !== 0) return
      event.stopPropagation()
      const { graph, world, write } = current.current, at = world(event)
      const taken = side === 'in' ? graph!.links.find((link) => link.to === id && link.in === pin.id) : undefined
      // Провод снимается с занятого входа и переносится, как в Unreal.
      if (taken && pin.type !== 'exec') { const node = graph!.nodes.find((item) => item.id === taken.from)!, output = findOutput(REGISTRIES[studio().graph!.type].get(node.type), taken.out); write({ ...graph!, links: graph!.links.filter((link) => link !== taken) }, 'Отсоединить'); if (output) setWire({ node: taken.from, side: 'out', pin: output, ...at }) } else setWire({ node: id, side, pin, ...at })
      drag.current = { kind: 'wire' }
      box.current!.setPointerCapture(event.pointerId)
    },
    value: (id, key, value) => { const { graph, write } = current.current; write(setNodeValue(graph!, id, key, value), 'Параметр узла', `${id}:${key}`) },
  }))
  const join = (from: Wire, node: string, side: string, pin: string) => {
    if (!graph || side === from.side) return
    const link = from.side === 'out' ? { from: from.node, out: from.pin.id, to: node, in: pin } : { from: node, out: pin, to: from.node, in: from.pin.id }
    const result = connect(graph, registry, link)
    if (result.error) toast(result.error, 'error'); else write(result.graph, 'Соединить')
  }
  /** Радиус притяжения одинаков на экране при любом масштабе. */
  const magnet = (from: Wire, at: { x: number; y: number }) => graph && nearestPin(graph, registry, { node: from.node, side: from.side, pin: from.pin.id }, at, 22 / view.zoom)
  const move = (event: React.PointerEvent) => {
    const state = drag.current
    if (!state || !graph) return
    if (state.kind === 'pan') { setView({ ...view, x: view.x + event.clientX - state.x, y: view.y + event.clientY - state.y }); drag.current = { kind: 'pan', x: event.clientX, y: event.clientY } } else if (state.kind === 'wire') { const at = world(event), pin = wire && magnet(wire, at); setWire((value) => value && { ...value, x: pin?.x ?? at.x, y: pin?.y ?? at.y }) } else if (state.kind === 'nodes') {
      const dx = (event.clientX - state.x) / view.zoom, dy = (event.clientY - state.y) / view.zoom
      if (!state.moved && Math.hypot(dx, dy) < 3) return
      state.moved = true
      write({ ...graph, nodes: graph.nodes.map((node) => { const start = state.start.get(node.id); return start ? { ...node, x: Math.round((start.x + dx) / 8) * 8, y: Math.round((start.y + dy) / 8) * 8 } : node }) }, 'Переместить узлы', 'move')
    } else {
      const at = world(event), area = { x: Math.min(at.x, state.x), y: Math.min(at.y, state.y), width: Math.abs(at.x - state.x), height: Math.abs(at.y - state.y) }
      setMarquee(area)
      setSelected([...new Set([...state.base, ...graph.nodes.filter((node) => node.x < area.x + area.width && node.x + NODE_WIDTH > area.x && node.y < area.y + area.height && node.y + nodeHeight(registry.get(node.type)) > area.y).map((node) => node.id)])])
    }
  }
  const up = (event: React.PointerEvent) => {
    const state = drag.current
    drag.current = null
    setMarquee(null)
    if (state?.kind === 'nodes') settle()
    if (state?.kind !== 'wire' || !wire) return
    setWire(null)
    const under = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>('.st-pin')
    if (under) return join(wire, under.dataset.node!, under.dataset.side!, under.dataset.pin!)
    const close = magnet(wire, world(event))
    if (close) return join(wire, close.node, close.side, close.pin)
    const area = box.current!.getBoundingClientRect()
    if (Math.hypot(wire.x - (pinPoint(graph!, registry, wire.node, wire.side, wire.pin.id)?.x ?? 0), wire.y - (pinPoint(graph!, registry, wire.node, wire.side, wire.pin.id)?.y ?? 0)) > 24) setSearch({ x: event.clientX - area.left, y: event.clientY - area.top, world: world(event), from: wire })
  }
  const openSearch = (event: { clientX: number; clientY: number }) => { const area = box.current!.getBoundingClientRect(); setSearch({ x: Math.min(event.clientX - area.left, area.width - 250), y: Math.min(event.clientY - area.top, Math.max(0, area.height - 260)), world: world(event) }) }
  const key = (event: React.KeyboardEvent) => {
    if (!graph) return
    const ctrl = event.ctrlKey || event.metaKey, done = () => { event.preventDefault(); event.stopPropagation() }
    if (event.code === 'Delete' || event.code === 'Backspace') { done(); write(removeNodes(graph, new Set(selected), registry), 'Удалить узлы'); setSelected([]) } else if (ctrl && event.code === 'KeyD') { done(); const result = duplicateNodes(graph, new Set(selected), registry); write(result.graph, 'Дублировать узлы'); setSelected(result.ids) } else if (ctrl && event.code === 'KeyA') { done(); setSelected(graph.nodes.map((node) => node.id)) } else if (event.code === 'KeyF' && !ctrl) { done(); fit() } else if (event.code === 'Tab' || (event.code === 'Space' && !ctrl)) { done(); const area = box.current!.getBoundingClientRect(); openSearch({ clientX: area.left + area.width / 2 - 120, clientY: area.top + 40 }) } else if (event.code === 'Escape') { done(); if (selected.length) setSelected([]); else setStudio({ graph: null }) }
  }
  if (!graph) return null
  const connected = new Map<string, string[]>()
  for (const link of graph.links) { connected.set(link.from, [...(connected.get(link.from) ?? []), `out:${link.out}`]); connected.set(link.to, [...(connected.get(link.to) ?? []), `in:${link.in}`]) }
  const errors = issues.filter((issue) => issue.level === 'error'), from = wire && pinPoint(graph, registry, wire.node, wire.side, wire.pin.id)
  return (
    <section className="st-graph" aria-label="Узловой редактор">
      <header>
        <b>{{ material: 'Материал', geometry: 'Форма', logic: 'Логика' }[target.type]}</b>
        {target.type === 'material' ? <TextField label="Имя материала" value={name} max={80} onChange={(value) => { if (value.trim()) edit('Переименовать материал', (draft) => { draft.materials.find((item) => item.id === target.id)!.name = value.trim() }) }} /> : <span>{name}</span>}
        <em data-error={errors.length > 0}>{errors[0]?.message ?? issues[0]?.message ?? `${graph.nodes.length} узл.`}</em>
        <IconButton icon="plus" size={14} label="Добавить узел" keys="Space" onClick={() => { const area = box.current!.getBoundingClientRect(); openSearch({ clientX: area.left + 20, clientY: area.top + 20 }) }} />
        <button type="button" className="st-link" onClick={() => { write(arrange(graph, registry), 'Разложить узлы'); requestAnimationFrame(fit) }}>Разложить</button>
        <button type="button" className="st-link" onClick={fit}>Всё</button>
        <IconButton icon="close" size={13} label="Закрыть" keys="Esc" onClick={() => setStudio({ graph: null })} />
      </header>
      <div ref={box} className="st-graph-area" tabIndex={0} style={{ backgroundPosition: `${view.x}px ${view.y}px`, backgroundSize: `${24 * view.zoom}px ${24 * view.zoom}px` }}
        onPointerDown={(event) => { if ((event.target as Element).closest('.st-node-search')) return; box.current!.focus({ preventScroll: true }); if (event.button === 1 || event.button === 2 || (event.button === 0 && event.altKey)) { event.preventDefault(); drag.current = { kind: 'pan', x: event.clientX, y: event.clientY }; box.current!.setPointerCapture(event.pointerId) } else if (event.button === 0) { const base = event.shiftKey ? [...selected] : []; setSelected(base); drag.current = { kind: 'box', ...world(event), base }; box.current!.setPointerCapture(event.pointerId) } }}
        onPointerMove={move} onPointerUp={up} onPointerCancel={() => { drag.current = null; setWire(null); setMarquee(null) }} onContextMenu={(event) => event.preventDefault()} onDoubleClick={(event) => { if (event.target === event.currentTarget || (event.target as Element).tagName === 'svg') openSearch(event) }} onKeyDown={key}>
        <div className="st-graph-world" style={{ transform: `translate(${view.x}px,${view.y}px) scale(${view.zoom})` }}>
          <svg className="st-wires" aria-hidden="true">
            {graph.links.map((link) => { const a = pinPoint(graph, registry, link.from, 'out', link.out), b = pinPoint(graph, registry, link.to, 'in', link.in), source = graph.nodes.find((node) => node.id === link.from), type = source && findOutput(registry.get(source.type), link.out)?.type; return a && b && <path key={link.id} d={wirePath(a, b)} stroke={PIN_COLORS[type ?? 'any']} strokeWidth={type === 'exec' ? 2.6 : 1.8} data-ran={type === 'exec' && !!live?.runs[link.from] && !!live.runs[link.to]} onDoubleClick={(event) => { event.stopPropagation(); write({ ...graph, links: graph.links.filter((item) => item !== link) }, 'Удалить связь') }} /> })}
            {live && graph.links.map((link) => { const value = live.values[`${link.from}:${link.out}`], a = pinPoint(graph, registry, link.from, 'out', link.out), b = pinPoint(graph, registry, link.to, 'in', link.in); return value !== undefined && a && b && <text key={link.id} x={(a.x + b.x) / 2} y={(a.y + b.y) / 2 - 5} textAnchor="middle">{value}</text> })}
            {wire && from && <path d={wire.side === 'out' ? wirePath(from, wire) : wirePath(wire, from)} stroke={PIN_COLORS[wire.pin.type]} strokeWidth={2} strokeDasharray="5 4" />}
          </svg>
          {graph.nodes.map((node) => <NodeView key={node.id} node={node} definition={registry.get(node.type)} selected={selected.includes(node.id)} connected={(connected.get(node.id) ?? []).join('|')} issue={live?.errors[node.id] ?? issues.find((issue) => issue.node === node.id)?.message} runs={live?.runs[node.id]} objects={objects} events={events} />)}
          {marquee && <div className="st-marquee" style={{ display: 'block', left: marquee.x, top: marquee.y, width: marquee.width, height: marquee.height }} />}
        </div>
        {target.type === 'material' && <div className="st-graph-preview"><Thumb preview={{ graph }} live /></div>}
        {!graph.nodes.length && <p className="st-hint">Пробел — добавить первый узел</p>}
        {search && <NodeSearch registry={registry} request={search} onClose={() => { setSearch(null); box.current?.focus() }} onPick={(definition) => {
          const added = addNode(graph, definition.type, search.world.x, search.world.y - 20)
          let next = added.graph
          const pin = search.from && matchingPin(definition, search.from)
          if (search.from && pin) { const link = search.from.side === 'out' ? { from: search.from.node, out: search.from.pin.id, to: added.id, in: pin.id } : { from: added.id, out: pin.id, to: search.from.node, in: search.from.pin.id }, result = connect(next, registry, link); if (!result.error) next = result.graph }
          write(next, `Узел: ${definition.label}`)
          setSelected([added.id]); setSearch(null); box.current?.focus()
        }} />}
      </div>
    </section>
  )
}
