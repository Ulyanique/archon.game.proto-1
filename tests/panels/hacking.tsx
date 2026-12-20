// Эталон bec24a9: записан до выделения контроллеров и слоёв панелей.
import '../jsdomsetup'
import assert from 'node:assert/strict'
import { act } from 'react'
import { mulberry } from '../../src/engine/noise'
import { newCharacter, useGame } from '../../src/game/store'
import { HACK_WORDS, HackGame } from '../../src/ui/Overlays/hacking'

import { button, click, host, original, record, reset, root, state, timers } from './harness'
export async function testPanel() {
  const def = { title: 'Тест', header: 'Тест', entries: [], hack: 0 }
  for (const variant of ['win', 'dud', 'lock', 'too-high']) {
    await reset()
    let wins = 0,
      closed = 0
    await act(async () => useGame.setState({ character: { ...newCharacter(), invested: { hacking: variant === 'dud' ? 100 : 0 } } }))
    const r = mulberry(173),
      words = [...HACK_WORDS].sort(() => r() - 0.5).slice(0, 6),
      answer = words[Math.floor(r() * words.length)]
    Math.random = mulberry(173)
    globalThis.setTimeout = ((fn: () => void, ms?: number, ...args: unknown[]) =>
      ms === 1000 ? (timers.push(fn), -timers.length) : original.setTimeout(fn, ms, ...args)) as typeof setTimeout
    globalThis.clearTimeout = ((id: ReturnType<typeof setTimeout>) => {
      if (Number(id) >= 0) original.clearTimeout(id)
    }) as typeof clearTimeout
    await act(async () =>
      root.render(
        <HackGame
          id="qa"
          def={variant === 'too-high' ? { ...def, hack: 150 } : def}
          onWin={() => {
            wins++
          }}
          onClose={() => {
            closed++
          }}
        />,
      ),
    )
    record('hack:' + variant + ':initial')
    if (variant === 'win') {
      await click(button(answer))
      assert.equal(wins, 1)
      assert.equal(state().character.xp, 50)
    }
    if (variant === 'dud') {
      await click(button('[ убрать'))
      assert.equal([...host.querySelectorAll('button')].filter((b) => b.textContent === '......').length, 1)
    }
    if (variant === 'lock') {
      const wrong = words.find((w) => w !== answer)!
      for (let i = 0; i < 3; i++) await click(button(wrong))
      assert.ok(host.textContent?.includes('Блокировка: 20'))
      const tick = timers.pop()!
      assert.ok(tick)
      await act(async () => tick())
      assert.ok(host.textContent?.includes('Блокировка: 19'))
    }
    if (variant === 'too-high') assert.ok(host.textContent?.includes('СИСТЕМА ТРЕБУЕТ ВЗЛОМ'))
    record('hack:' + variant + ':after')
    await click(button('[ ОТКЛЮЧИТЬСЯ'))
    assert.equal(closed, 1)
    globalThis.setTimeout = original.setTimeout
    globalThis.clearTimeout = original.clearTimeout
  }
}
