export function LoadingOverlay({ progress, label, leaving = false }: { progress: number; label: string; leaving?: boolean }) {
  const value = Math.max(0, Math.min(100, Math.round(progress)))
  return (
    <div className={`load-screen${leaving ? ' is-leaving' : ''}`} role="status" aria-live="polite" aria-label="Загрузка ARCHON">
      <section className="load-card">
        <div className="load-brand"><span className="load-brand-mark">A</span><span>ARCHON</span><span className="load-brand-divider">/</span><span className="load-brand-context">WORLD SYSTEMS</span></div>
        <div className="load-stage"><span className="load-spinner" aria-hidden="true" />{label}</div>
        <div className="load-track" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={value} aria-label={label}>
          <div className="load-fill" style={{ width: `${value}%` }} />
        </div>
        <div className="load-meta"><span>Подготовка сцены</span><span>{String(value).padStart(2, '0')}%</span></div>
      </section>
    </div>
  )
}
