// Строка HUD вертолёта: состояние на земле и в воздухе, подъём и снижение, округление.
import assert from 'node:assert/strict'
import { formatHelicopterHud } from '../src/engine/vehicles/helicopter/hud'

const ground = formatHelicopterHud({ altitude: 0.1, speed: 0, collective: 0, vertical: 0 })
assert.match(ground, /НА ЗЕМЛЕ/)
assert.match(ground, /на стоянке/)
const climb = formatHelicopterHud({ altitude: 12.34, speed: 10, collective: 0.6, vertical: 2.04 })
assert.match(climb, /В ВОЗДУХЕ/)
assert.match(climb, /высота 12\.3 м/)
assert.match(climb, /скорость 36 км\/ч/)
assert.match(climb, /шаг 60%/)
assert.match(climb, /подъём 2\.0 м\/с/)
const sink = formatHelicopterHud({ altitude: 5, speed: 0, collective: 0.1, vertical: -3.2 })
assert.match(sink, /снижение 3\.2 м\/с/)
const hover = formatHelicopterHud({ altitude: 5, speed: 0, collective: 0.42, vertical: 0.05 })
assert.match(hover, /зависание/)
console.log('helicopter-hud: ok (земля, подъём, снижение, зависание)')
