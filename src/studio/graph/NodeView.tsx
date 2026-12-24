import { memo } from 'react'
import type { FieldDef, GraphNode, GraphValue, GraphVec3, NodeDef, PinDef, PinType } from '../../engine/graph/types'
import { nodeValue } from '../../engine/graph/validate'
import { ColorField, NumberField, SelectField, TextField } from '../ui/fields'
import { layout, NODE_WIDTH } from './layout'

export const PIN_COLORS: Record<PinType, string> = { exec: '#f2f0ea', number: '#9cc48a', boolean: '#d0736b', string: '#cf86c4', vec3: '#e2c25f', color: '#e59a56', uv: '#7ab3d1', object: '#7d95e0', mesh: '#66c4ad', any: '#a4a29b' }
export interface NodeEvents {
  grab(event: React.PointerEvent, id: string): void
  pin(event: React.PointerEvent, id: string, side: 'in' | 'out', pin: PinDef): void
  value(id: string, key: string, value: GraphValue): void
}
interface Props { node: GraphNode; definition: NodeDef | undefined; selected: boolean; connected: string; issue: string | undefined; /** Сколько раз узел сработал в последнем запуске. */ runs?: number; objects: readonly (readonly [string, string])[]; events: NodeEvents }

function Value({ kind, value, min, max, step, options, objects, label, onChange }: { kind: PinType | FieldDef['kind']; value: GraphValue | undefined; min?: number; max?: number; step?: number; options?: FieldDef['options']; objects: Props['objects']; label: string; onChange(value: GraphValue): void }) {
  if (kind === 'number') return <NumberField label={label} value={typeof value === 'number' ? value : 0} min={min} max={max} step={step ?? 0.05} onChange={onChange} />
  if (kind === 'boolean') return <button type="button" className="st-toggle" role="switch" aria-checked={value === true} aria-label={label} onClick={() => onChange(value !== true)}><i /></button>
  if (kind === 'color') return <ColorField label={label} value={typeof value === 'string' && value.startsWith('#') ? value : '#ffffff'} onChange={onChange} />
  if (kind === 'select') return <SelectField label={label} value={String(value)} options={options ?? []} onChange={onChange} />
  if (kind === 'object') return <SelectField label={label} value={String(value ?? 'self')} options={objects} onChange={onChange} />
  if (kind === 'vec3') { const vector = (Array.isArray(value) ? value : [0, 0, 0]) as GraphVec3; return <div className="st-vec">{(['x', 'y', 'z'] as const).map((axis, index) => <NumberField key={axis} label={`${label} ${axis}`} tone={axis} value={vector[index]} step={step ?? 0.05} onChange={(next) => { const copy = [...vector] as GraphVec3; copy[index] = next; onChange(copy) }} />)}</div> }
  if (kind === 'any') return <TextField label={label} value={String(value ?? '')} onChange={(next) => onChange(next.trim() !== '' && Number.isFinite(Number(next)) ? Number(next) : next === 'true' ? true : next === 'false' ? false : next)} />
  if (kind === 'string' || kind === 'text' || kind === 'asset') return <TextField label={label} value={String(value ?? '')} max={400} onChange={onChange} />
  return null
}

export const NodeView = memo(function NodeView({ node, definition, selected, connected, issue, runs, objects, events }: Props) {
  if (!definition) return <div className="st-node" data-issue style={{ transform: `translate(${node.x}px,${node.y}px)`, width: NODE_WIDTH }} onPointerDown={(event) => events.grab(event, node.id)}><header>Неизвестный узел</header><p>{node.type}</p></div>
  const links = new Set(connected.split('|')), set = (key: string) => (value: GraphValue) => events.value(node.id, key, value)
  const pin = (side: 'in' | 'out', item: PinDef) => <button type="button" className="st-pin" data-side={side} data-exec={item.type === 'exec'} data-linked={links.has(`${side}:${item.id}`)} data-node={node.id} data-pin={item.id} aria-label={`${side === 'in' ? 'Вход' : 'Выход'} ${item.label || definition.label}`} style={{ '--pin': PIN_COLORS[item.type] } as React.CSSProperties} onPointerDown={(event) => events.pin(event, node.id, side, item)} />
  return (
    <div className="st-node" data-node-id={node.id} data-selected={selected} data-issue={issue ? true : undefined} data-pulse={runs ? runs % 2 : undefined} title={issue ?? definition.hint} style={{ transform: `translate(${node.x}px,${node.y}px)`, width: NODE_WIDTH }} onPointerDown={(event) => events.grab(event, node.id)}>
      <header data-category={definition.category}>{definition.label}{runs ? <b className="st-node-runs" title="Срабатываний за последний запуск">{runs > 999 ? '999+' : runs}</b> : null}</header>
      {layout(definition).rows.map((row, index) => {
        if (row.kind === 'exec') return <div className="st-node-row" key={index}>{row.input && pin('in', row.input)}<span /><span>{row.output?.label}</span>{row.output && pin('out', row.output)}</div>
        if (row.kind === 'out') return <div className="st-node-row" data-out key={index}><span>{row.pin.label}</span>{pin('out', row.pin)}</div>
        if (row.kind === 'field') return <div className="st-node-row" key={index}><span>{row.field.label}</span><div className="st-node-value"><Value kind={row.field.kind} value={nodeValue(node, definition, row.field.id)} min={row.field.min} max={row.field.max} step={row.field.step} options={row.field.options} objects={objects} label={row.field.label} onChange={set(row.field.id)} /></div></div>
        const free = !links.has(`in:${row.pin.id}`) && row.pin.value !== undefined
        return <div className="st-node-row" key={index}>{pin('in', row.pin)}<span>{row.pin.label}</span>{free && <div className="st-node-value" data-wide={row.pin.type === 'vec3'}><Value kind={row.pin.type} value={nodeValue(node, definition, row.pin.id)} min={row.pin.min} max={row.pin.max} step={row.pin.step} objects={objects} label={row.pin.label} onChange={set(row.pin.id)} /></div>}</div>
      })}
    </div>
  )
})
