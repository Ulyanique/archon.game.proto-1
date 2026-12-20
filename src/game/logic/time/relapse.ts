import { G, useGame } from '../../store'
import { setFlag } from '../flags'

export function applyPowerRelapse(t1: number) {
  const rel = G().flags.power_relapse
  if (rel && t1 > rel) {
    setFlag('power_relapse', 0)
    setFlag('power', 0.3)
    setFlag('power_fixed', false)
    const q = G().quests.main_power
    if (q && q.outcome === 'partial') {
      useGame.setState({
        quests: {
          ...G().quests,
          main_power: {
            ...q,
            status: 'active',
            stage: G().flags.knows_archive ? 'found' : 'search',
            outcome: undefined,
            log: [...q.log, 'Свет снова погас: временный ремонт не выдержал. Причину нужно устранить.'],
          },
        },
      })
    }
    G().note('«Приёмная-9» снова погружается во тьму — ремонт не выдержал.', 'bad')
  }
}
