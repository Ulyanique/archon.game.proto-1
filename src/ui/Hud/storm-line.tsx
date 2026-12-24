import { useStorm } from '../../engine/weather/state'

const COVER = { open: 'Вы на открытом месте', lee: 'Подветренная сторона', roof: 'Вы в укрытии' }
const clock = (seconds: number) => (seconds < 60 ? 'меньше минуты' : `${Math.round(seconds / 60)} мин`)

/** Предупреждение о буре: откуда, когда и закрывает ли нынешнее место. */
export function StormLine() {
  const { phase, meters, seconds, from, shelter, hot } = useStorm()
  if (phase !== 'coming' && phase !== 'inside') return null
  const danger = phase === 'inside' && shelter === 'open'
  return (
    <div className={`panel px-2 py-1 w-full text-right border-l-2 ${danger ? 'border-red-500' : hot ? 'border-lime-500' : 'border-amber-600'}`} role="status">
      <div className="text-[10px] tracking-widest uppercase text-stone-400">{hot ? 'Горячая буря' : 'Буря'} · с {from}</div>
      <div className="text-[11px] text-stone-200 tabular-nums">{phase === 'coming' ? `${(meters / 1000).toFixed(1)} км · ${clock(seconds)}` : COVER[shelter]}</div>
    </div>
  )
}
