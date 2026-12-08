// Эталон 58bfd4a: записан до выделения стадий движения, диалогов, дверей и props.
import '../stubs'
import assert from 'node:assert/strict'
import { bus } from '../../src/game/logic/bus'
import { chooseDialogue, closeDialogue, nodeText, npcName, openDialogue, reqLabel } from '../../src/game/logic/dialogue'
import { SKILLS } from '../../src/game/rules'
import { G, useGame } from '../../src/game/store'
import { DIALOGUES, type Dialogue } from '../../src/game/story'

import { record, reset, views } from './harness'

export function testDialogue() {
  // Все существующие узлы/реплики: видимость, текст, переход, эффекты, история и RNG.
  for (const [npc, d] of Object.entries(DIALOGUES))
    for (const profile of ['base', 'skilled', 'cached', 'failed']) {
      reset()
      if (profile === 'skilled')
        useGame.setState({
          character: { ...G().character, invested: Object.fromEntries(SKILLS.map((s) => [s.id, 100])) },
          money: 1000,
          companion: { ...G().companion, active: true },
        })
      openDialogue(npc)
      record(`entry:${npc}:${profile}`, [G().dialogue, npcName(npc)])
      for (const [node, n] of Object.entries(d.nodes))
        for (let idx = 0; idx < n.c.length; idx++) {
          reset()
          if (profile === 'skilled')
            useGame.setState({
              character: { ...G().character, invested: Object.fromEntries(SKILLS.map((s) => [s.id, 100])) },
              money: 1000,
              companion: { ...G().companion, active: true },
            })
          if (npc === 'crowe' && node === 'hub')
            useGame.setState({ quests: { main_power: { stage: 'search', status: 'active', log: [] } } })
          const c = n.c[idx]
          if (c.check && (profile === 'cached' || profile === 'failed'))
            useGame.setState({ flags: { ['chk:' + c.check.id]: profile === 'cached' ? 'success' : 'fail' } })
          useGame.setState({ dialogue: { npc, node, history: Array.from({ length: 26 }, (_, i) => ({ name: 'Ранее', text: String(i) })) } })
          const before = [nodeText(n), views(), reqLabel(c.if ?? {})]
          chooseDialogue(idx)
          record(`choice:${npc}:${node}:${idx}:${profile}`, [before, G().dialogue])
        }
    }
  const qa: Dialogue = {
    entry: () => 'start',
    nodes: {
      start: { who: 'Тест', t: () => 'Динамическая реплика', c: [] },
      next: { t: 'Продолжение', eff: [{ t: 'flag', k: 'entered-next' }], c: [] },
    },
  }
  DIALOGUES.__qa = qa
  try {
    for (const variant of [
      'success',
      'partial',
      'fail',
      'cached',
      'failed',
      'once',
      'end',
      'end-next',
      'missing',
      'reopen',
      'close',
      'invalid',
    ]) {
      reset()
      qa.nodes.start.c = [
        {
          text: 'Ответ',
          next: 'next',
          once: 'once-qa',
          check: { id: 'qa', skill: 'science', diff: 50 },
          eff: [{ t: 'flag', k: 'ok' }],
          effPartial: [{ t: 'flag', k: 'partial' }],
          effFail: [{ t: 'flag', k: 'fail' }],
        },
      ]
      const c = qa.nodes.start.c[0]
      if (variant === 'success') useGame.setState({ character: { ...G().character, invested: { science: 100 } } })
      if (variant === 'partial') c.check!.diff = 25
      if (variant === 'fail') c.check!.diff = 100
      if (variant === 'cached' || variant === 'failed') useGame.setState({ flags: { 'chk:qa': variant === 'cached' ? 'success' : 'fail' } })
      if (variant === 'once') useGame.setState({ flags: { 'once-qa': true } })
      if (variant === 'end' || variant === 'end-next') {
        c.check = undefined
        c.end = true
        if (variant === 'end') c.next = undefined
      }
      if (variant === 'missing') {
        c.check = undefined
        c.next = 'unknown'
      }
      if (variant === 'reopen' || variant === 'close') {
        c.check = undefined
        c.eff = [{ t: 'shop', id: '__qa' }]
      }
      const off = bus.on('openShop', (id: string) => {
        if (id === '__qa') {
          if (variant === 'reopen') openDialogue('crowe')
          else closeDialogue()
        }
      })
      openDialogue('__qa')
      const before = views()
      chooseDialogue(variant === 'invalid' ? 99 : 0)
      if (['success', 'partial', 'fail'].includes(variant))
        assert.equal(G().flags['chk:qa'], variant, 'Сценарий действительно покрывает нужный исход проверки')
      record(`dialogue-special:${variant}`, [before, G().dialogue])
      off()
    }
  } finally {
    delete DIALOGUES.__qa
  }
}
