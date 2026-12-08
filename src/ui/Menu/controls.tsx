export function Slider({
  label,
  value,
  min,
  max,
  step,
  onChange,
  fmt,
}: {
  label: string
  value: number
  min: number
  max: number
  step: number
  onChange: (v: number) => void
  fmt?: (v: number) => string
}) {
  return (
    <label className="flex items-center gap-3 text-xs py-1">
      <span className="w-44 text-stone-400">{label}</span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(+e.target.value)}
        className="flex-1 accent-amber-500"
      />
      <span className="w-12 text-right text-amber-300">{fmt ? fmt(value) : value}</span>
    </label>
  )
}

export function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex items-center gap-3 text-xs py-1 cursor-pointer">
      <span className="w-44 text-stone-400">{label}</span>
      <button className={`btn ${value ? 'good' : ''}`} onClick={() => onChange(!value)}>
        {value ? 'Вкл' : 'Выкл'}
      </button>
    </label>
  )
}
