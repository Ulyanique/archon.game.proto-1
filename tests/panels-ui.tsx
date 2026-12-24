// Эталон bec24a9 снят до переноса; suites разделены по панелям.
// Новая привязка vehicleCamera меняет все 29 хешей: каждый включает полный settings.
// Дифференциальная запись без этой привязки точно воспроизвела все прежние хеши.
// Пять settings:* DOM-снимков обновлены для подписи «Фонарь / фары багги».
// Возврат только прежней подписи воспроизводит все 29 предыдущих хешей.
// Пять terminal:* DOM-снимков обновлены при замене div на доступные с клавиатуры кнопки.
// Все 29 хешей обновлены при добавлении в settings полей colorblind/uiScale/noShake
// (каждый снимок включает полный settings). Контрольный прогон без этих полей
// воспроизводит прежние 29 хешей один в один; DOM отличается только у settings:*.
// После этого shop:* и terminal:* пересняты: их контейнеры получили
// role="dialog" aria-modal="true" aria-label (фокус-граница §3).
// В P2 §5 удалён неиспользуемый слайдер «Голос» из вкладки настроек звука:
// обновлены только 5 DOM-хешей settings:*, все остальные 24 состояния неизменны.
// В PR #6 в settings добавлены поля showFps/noShake/tutorialSkipped/headphonesHintShown/noRush,
// маршрут бури на карту и починен сброс выбора при смене терминала (terminal:changed-id).
// Все 29 хешей детерминированно пересняты после проверки отсутствия неожиданных изменений DOM.
import './jsdomsetup'
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { testPanel as hacking } from './panels/hacking'
import { cleanup, errors, install, result } from './panels/harness'
import { testPanel as map } from './panels/map'
import { testPanel as settings } from './panels/settings'
import { testPanel as shop } from './panels/shop'
import { testPanel as terminal } from './panels/terminal'
try {
  install()
  await map()
  await settings()
  await shop()
  await terminal()
  await hacking()
  assert.deepEqual(errors, [])
  const fixture = new URL('./fixtures/panels-ui.json', import.meta.url)
  if (process.env.RECORD_PANELS === '1') writeFileSync(fixture, JSON.stringify(result, null, 2) + '\n')
  else assert.deepEqual(result, JSON.parse(readFileSync(fixture, 'utf8')), 'Изменены DOM, команды Canvas2D или побочные эффекты UI')
  console.log(`PANELS UI OK: ${Object.keys(result).length} точных состояний (терминал: нативные кнопки) и реальные действия`)
} finally {
  await cleanup()
}
