import { useEffect, useRef, useState, type ReactNode } from 'react'
import { settle } from '../state/store'
import { Icon, type IconName } from './icons'
import { evaluateNumber, formatNumber } from './number'

interface NumberProps { value: number; onChange(value: number): void; onEnd?(): void; min?: number; max?: number; step?: number; label?: string; unit?: string; tone?: 'x' | 'y' | 'z'; mixed?: boolean; disabled?: boolean }
/** Число: протянуть мышью, ввести значение или выражение. Shift точнее в 10 раз, Ctrl грубее. */
export function NumberField({ value, onChange, onEnd = settle, min = -Infinity, max = Infinity, step = 0.1, label, unit, tone, mixed, disabled }: NumberProps) {
  const [draft, setDraft] = useState<string | null>(null)
  const input = useRef<HTMLInputElement>(null)
  const drag = useRef<{ x: number; value: number; moved: boolean } | null>(null)
  const clamp = (next: number) => Math.min(max, Math.max(min, Math.round(next * 1e5) / 1e5))
  const finish = (accept: boolean) => {
    if (draft === null) return
    const next = accept ? evaluateNumber(draft) : null
    setDraft(null)
    if (next !== null && clamp(next) !== value) { onChange(clamp(next)); onEnd() }
  }
  useEffect(() => { if (draft !== null) input.current?.select() }, [draft === null]) // eslint-disable-line react-hooks/exhaustive-deps
  const nudge = (direction: number, event: { shiftKey: boolean; ctrlKey: boolean }) => { onChange(clamp(value + direction * step * (event.shiftKey ? 0.1 : event.ctrlKey ? 10 : 1))); onEnd() }
  if (draft !== null) return <input ref={input} className="st-num st-num-edit" autoFocus value={draft} aria-label={label} onChange={(event) => setDraft(event.target.value)} onBlur={() => finish(true)} onKeyDown={(event) => { event.stopPropagation(); if (event.key === 'Enter') finish(true); if (event.key === 'Escape') finish(false) }} />
  const ratio = Number.isFinite(min) && Number.isFinite(max) && max > min && max - min <= 200 ? (value - min) / (max - min) : null
  return (
    <div className="st-num" role="spinbutton" tabIndex={disabled ? -1 : 0} aria-label={label} aria-valuenow={value} aria-disabled={disabled} data-tone={tone}
      onPointerDown={(event) => { if (disabled || event.button !== 0) return; drag.current = { x: event.clientX, value, moved: false }; event.currentTarget.setPointerCapture(event.pointerId) }}
      onPointerMove={(event) => { const state = drag.current; if (!state) return; const shift = event.clientX - state.x; if (!state.moved && Math.abs(shift) < 3) return; state.moved = true; onChange(clamp(Math.round((state.value + shift * step * (event.shiftKey ? 0.05 : event.ctrlKey ? 5 : 0.5)) / (step / 10)) * (step / 10))) }}
      onPointerUp={() => { const state = drag.current; drag.current = null; if (state?.moved) onEnd(); else if (state) setDraft(formatNumber(value)) }}
      onPointerCancel={() => { drag.current = null; onEnd() }}
      onKeyDown={(event) => { if (event.key === 'ArrowUp' || event.key === 'ArrowRight') { event.preventDefault(); nudge(1, event) } else if (event.key === 'ArrowDown' || event.key === 'ArrowLeft') { event.preventDefault(); nudge(-1, event) } else if (event.key === 'Enter') { event.preventDefault(); setDraft(formatNumber(value)) } else if (/^[\d.,-]$/.test(event.key)) { event.preventDefault(); setDraft(event.key) } }}>
      {ratio !== null && <i style={{ width: `${Math.min(1, Math.max(0, ratio)) * 100}%` }} />}
      <span>{mixed ? '—' : formatNumber(value)}{unit && <em>{unit}</em>}</span>
    </div>
  )
}
export const Row = ({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) => <div className="st-row" title={hint}><span className="st-row-label">{label}</span><div className="st-row-value">{children}</div></div>
export const NumberRow = ({ label, hint, ...props }: NumberProps & { label: string; hint?: string }) => <Row label={label} hint={hint}><NumberField label={label} {...props} /></Row>
export function VectorRow({ label, value, onChange, step = 0.1, mixed }: { label: string; value: readonly number[]; onChange(axis: 0 | 1 | 2, value: number): void; step?: number; mixed?: readonly boolean[] }) {
  return <Row label={label}><div className="st-vec">{(['x', 'y', 'z'] as const).map((axis, index) => <NumberField key={axis} label={`${label} ${axis.toUpperCase()}`} tone={axis} value={value[index]} step={step} mixed={mixed?.[index]} onChange={(next) => onChange(index as 0 | 1 | 2, next)} />)}</div></Row>
}
export function TextField({ value, onChange, placeholder, multiline, label, max = 160 }: { value: string; onChange(value: string): void; placeholder?: string; multiline?: boolean; label?: string; max?: number }) {
  const [draft, setDraft] = useState(value)
  useEffect(() => setDraft(value), [value])
  const save = () => { if (draft !== value) onChange(draft) }
  const props = { className: 'st-text', value: draft, placeholder, maxLength: max, 'aria-label': label, onChange: (event: { target: { value: string } }) => setDraft(event.target.value), onBlur: save }
  if (multiline) return <textarea {...props} rows={2} onKeyDown={(event) => event.stopPropagation()} />
  return <input {...props} onKeyDown={(event) => { event.stopPropagation(); if (event.key === 'Enter') event.currentTarget.blur(); if (event.key === 'Escape') setDraft(value) }} />
}
export function ColorField({ value, onChange, label }: { value: string; onChange(value: string): void; label?: string }) {
  return <label className="st-color"><i style={{ background: value }} /><input type="color" value={value} aria-label={label} onChange={(event) => onChange(event.target.value)} onBlur={settle} /><span>{value.toUpperCase()}</span></label>
}
export const ColorRow = ({ label, ...props }: { label: string; value: string; onChange(value: string): void }) => <Row label={label}><ColorField label={label} {...props} /></Row>
export function SelectField<T extends string>({ value, options, onChange, label }: { value: T; options: readonly (readonly [T, string])[]; onChange(value: T): void; label?: string }) {
  return <select className="st-select" value={value} aria-label={label} onChange={(event) => onChange(event.target.value as T)} onKeyDown={(event) => event.stopPropagation()}>{options.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select>
}
export function Segments<T extends string>({ value, options, onChange, label }: { value: T; options: readonly (readonly [T, string])[]; onChange(value: T): void; label?: string }) {
  return <div className="st-segments" role="radiogroup" aria-label={label}>{options.map(([id, name]) => <button key={id} type="button" role="radio" aria-checked={id === value} onClick={() => onChange(id)}>{name}</button>)}</div>
}
export const Toggle = ({ value, onChange, label }: { value: boolean; onChange(value: boolean): void; label: string }) => <Row label={label}><button type="button" className="st-toggle" role="switch" aria-checked={value} aria-label={label} onClick={() => onChange(!value)}><i /></button></Row>
export function Section({ title, children, action, closed }: { title: string; children: ReactNode; action?: ReactNode; closed?: boolean }) {
  const [open, setOpen] = useState(!closed)
  return <section className="st-section" data-open={open}><header><button type="button" aria-expanded={open} onClick={() => setOpen(!open)}><Icon name="chevron" size={10} />{title}</button>{action}</header>{open && <div className="st-section-body">{children}</div>}</section>
}
export const IconButton = ({ icon, label, keys, active, onClick, disabled, size }: { icon: IconName; label: string; keys?: string; active?: boolean; onClick(): void; disabled?: boolean; size?: number }) => <button type="button" className="st-icon" aria-label={label} aria-pressed={active} title={keys ? `${label} · ${keys}` : label} disabled={disabled} onClick={onClick}><Icon name={icon} size={size} /></button>
