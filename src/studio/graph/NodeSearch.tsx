import { useMemo, useState } from 'react'
import type { NodeDef, NodeRegistry, PinDef } from '../../engine/graph/types'
import { pinsCompatible } from '../../engine/graph/validate'

export interface SearchRequest { x: number; y: number; world: { x: number; y: number }; from?: { node: string; side: 'in' | 'out'; pin: PinDef } }
/** Первый совместимый пин узла: провод, брошенный в пустоту, соединяется сам. */
export const matchingPin = (definition: NodeDef, from: NonNullable<SearchRequest['from']>) => (from.side === 'out' ? definition.inputs.find((pin) => pinsCompatible(from.pin.type, pin.type)) : definition.outputs.find((pin) => pinsCompatible(pin.type, from.pin.type)))

export function NodeSearch({ registry, request, onPick, onClose }: { registry: NodeRegistry; request: SearchRequest; onPick(definition: NodeDef): void; onClose(): void }) {
  const [query, setQuery] = useState(''), [index, setIndex] = useState(0)
  const items = useMemo(() => {
    const words = query.toLowerCase().trim().split(/\s+/).filter(Boolean)
    return [...registry.values()].filter((item) => !item.sink && (!request.from || matchingPin(item, request.from)) && words.every((word) => `${item.label} ${item.category} ${item.keywords ?? ''} ${item.type}`.toLowerCase().includes(word)))
  }, [registry, request, query])
  const active = Math.min(index, items.length - 1)
  return <>
    <div className="st-shade" onPointerDown={onClose} />
    <div className="st-node-search" style={{ left: request.x, top: request.y }} role="dialog" aria-label="Добавить узел">
      <input autoFocus value={query} placeholder="Узел" aria-label="Поиск узла" onChange={(event) => { setQuery(event.target.value); setIndex(0) }} onKeyDown={(event) => { event.stopPropagation(); if (event.key === 'Escape') onClose(); if (event.key === 'ArrowDown') { event.preventDefault(); setIndex(Math.min(items.length - 1, active + 1)) } if (event.key === 'ArrowUp') { event.preventDefault(); setIndex(Math.max(0, active - 1)) } if (event.key === 'Enter' && items[active]) onPick(items[active]) }} />
      <ul>{items.map((item, at) => <li key={item.type}>{(at === 0 || items[at - 1].category !== item.category) && <small>{item.category}</small>}<button type="button" ref={at === active ? (element) => element?.scrollIntoView({ block: 'nearest' }) : undefined} data-active={at === active} title={item.hint} onPointerEnter={() => setIndex(at)} onClick={() => onPick(item)}>{item.label}</button></li>)}{!items.length && <li><small>Подходящих узлов нет</small></li>}</ul>
    </div>
  </>
}
