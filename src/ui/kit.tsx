import type { ReactNode } from 'react'

export const Bar = ({ value, max, color = '#d9962b', label, h = 8, warn }: { value: number; max: number; color?: string; label?: string; h?: number; warn?: boolean }) => (
  <div className="w-full">
    {label && <div className="flex justify-between text-[10px] tracking-widest uppercase text-stone-400 mb-0.5"><span>{label}</span><span>{Math.round(value)}/{Math.round(max)}</span></div>}
    <div className="bg-black/70 border border-white/10" style={{ height: h }}>
      <div style={{ width: `${Math.max(0, Math.min(100, (value / max) * 100))}%`, background: warn ? '#c0463a' : color, height: '100%', transition: 'width .15s' }} />
    </div>
  </div>
)

export const Tag = ({ children, tone = 'amber' }: { children: ReactNode; tone?: 'amber' | 'green' | 'red' | 'gray' }) => {
  const c = { amber: 'text-amber-400 border-amber-600/50', green: 'text-green-400 border-green-700/50', red: 'text-red-400 border-red-700/50', gray: 'text-stone-400 border-stone-600/50' }[tone]
  return <span className={`inline-block border px-1.5 py-[1px] text-[10px] tracking-wider uppercase ${c}`}>{children}</span>
}

export const Title = ({ children, right }: { children: ReactNode; right?: ReactNode }) => (
  <div className="flex items-center justify-between border-b border-amber-700/30 pb-1 mb-2"><div className="panel-t">{children}</div>{right}</div>
)

export function repLabel(v: number) {
  if (v >= 70) return ['Герой', 'text-green-400']
  if (v >= 30) return ['Союзник', 'text-green-300']
  if (v >= 8) return ['Дружелюбны', 'text-lime-300']
  if (v > -8) return ['Нейтральны', 'text-stone-300']
  if (v > -30) return ['Недоверие', 'text-amber-400']
  if (v > -70) return ['Враждебны', 'text-orange-500']
  return ['Враг', 'text-red-500']
}
