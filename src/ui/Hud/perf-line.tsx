import { usePerf } from '../../engine/perf/store'

const short = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)} млн` : n >= 1000 ? `${Math.round(n / 1000)} тыс.` : String(n))

/** Две строки цифр: среднее скрывает рывки, поэтому рядом стоят 1 % медленных кадров и худший кадр. */
export function PerfLine({ fps }: { fps: number }) {
  const { low, worst, gpuMs, calls, triangles, actors, progress } = usePerf()
  return (
    <div className="text-[10px] text-stone-400 text-right tabular-nums leading-tight" aria-label="Производительность">
      <div>{fps} FPS · 1 % {low} · худший {worst} мс{gpuMs === null ? '' : ` · GPU ${gpuMs.toFixed(1)} мс`}</div>
      <div className="text-stone-500">{calls} вызовов · {short(triangles)} треуг. · {actors} существ</div>
      {progress !== null && <div className="text-amber-400">Замер {Math.round(progress * 100)} %</div>}
    </div>
  )
}
