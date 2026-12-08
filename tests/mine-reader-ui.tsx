import './jsdomsetup'
import assert from 'node:assert/strict'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { G, newCharacter, useGame } from '../src/game/store'
import { minePower } from '../src/game/logic/mine-survey'
import { TerminalUI } from '../src/ui/Overlays/terminal'

const host = document.getElementById('root')!,
  root = createRoot(host)
try {
  await act(async () => {
    useGame.setState({ flags: {}, quests: {}, character: newCharacter(), terminal: { id: 'mine_board' } })
    root.render(<TerminalUI />)
  })
  assert.ok(host.querySelector('.paper-reader'))
  assert.equal(host.querySelector('.crt'), null, 'бумага не притворяется работающим монитором')
  assert.equal(host.querySelector('.scan'), null, 'нет CRT-развёртки на бумаге')
  const service = [...host.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent?.includes('Освещение и воздух'))!
  await act(async () => service.click())
  assert.ok(host.textContent?.includes('не весь уклон'))
  assert.ok(host.textContent?.includes('нет. Работающая вентиляция'))
  assert.equal(minePower().enabled, false)
  await act(async () => root.render(null))
  await act(async () => {
    useGame.setState({ terminal: { id: 'mine_record' } })
    root.render(<TerminalUI />)
  })
  const copy = host.querySelector<HTMLButtonElement>('button[aria-pressed]')!
  assert.ok(copy.textContent?.includes('Скопировать журнал проб'))
  assert.equal(G().flags['mine:record'], undefined, 'открытие футляра само по себе не копирует запись')
  const xp = G().character.xp
  await act(async () => copy.click())
  assert.equal(G().quests.side_mine.status, 'done')
  assert.ok(G().flags['mine:record'])
  assert.equal(G().character.xp, xp + 80)
  assert.equal(minePower().enabled, false, 'бумага читается личным фонарём без аккумуляторного света')
  await act(async () => {
    copy.focus()
    copy.click()
  })
  assert.equal(G().character.xp, xp + 80, 'повторная активация записи не фармит награду')
  assert.equal(document.activeElement, copy, 'запись — нативная фокусируемая кнопка')
  console.log('MINE READER UI OK: бумага без CRT/питания, маршрут/предупреждение, явное чтение, награда один раз, native focus')
} finally {
  await act(async () => root.unmount())
}
