import { applyEffects, flag, setFlag } from '../../../game/logic'
import { G } from '../../../game/store'
import { check } from '../checks'

export function generatorAction() {
  const st = G
  return {
    prompt: () => 'Осмотреть генератор',
    act: () => {
      const pw = Math.round(((flag('power') ?? 0.35) as number) * 100)
      if (!flag('gen_checked')) {
        setFlag('gen_checked', true)
        const r = check('science', 55)
        if (r !== 'fail') {
          st().note('Анализ линии: часть мощности уходит на восток — в Объект К.', 'good')
          applyEffects([
            { t: 'flag', k: 'knows_archive' },
            { t: 'quest', id: 'main_power', stage: 'found' },
            { t: 'xp', n: r === 'success' ? 120 : 50 },
          ])
        } else st().note('Показания противоречивы. Генератор ворчит.', 'warn')
      } else st().note(`ТГ-9: мощность ${pw}%. ${flag('power_fixed') ? 'Реле стабилизировано.' : ''}`)
    },
  }
}
