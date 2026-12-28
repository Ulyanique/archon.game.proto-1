// HUD подлодки и флаг включения: чистые функции, без сцены.
import './stubs'
import assert from 'node:assert/strict'
import { formatSubmarineHud } from '../src/engine/vehicles/submarine/hud'
import { submarineEnabled } from '../src/engine/vehicles/submarine/runtime'

// 1. Под водой: глубина, скорость в км/ч, балласт в процентах.
{
  const s = formatSubmarineHud({ depth: 12.34, ballast: 0.5, speed: 2, planes: 0 })
  assert.ok(s.includes('ПОД ВОДОЙ'), 'под водой')
  assert.ok(s.includes('глубина 12.3 м'), `глубина: ${s}`)
  assert.ok(s.includes('скорость 7 км/ч'), `скорость: ${s}`)
  assert.ok(s.includes('балласт 50%'), `балласт: ${s}`)
  assert.ok(s.includes('рули ровно'), 'рули ровно')
}

// 2. Над водой: глубина не отрицательная, состояние «над водой».
{
  const s = formatSubmarineHud({ depth: -2, ballast: 0, speed: 0, planes: 0 })
  assert.ok(s.includes('НАД ВОДОЙ'), 'над водой')
  assert.ok(s.includes('глубина 0.0 м'), 'глубина не отрицательная')
}

// 3. Рули: знак отражается в тексте.
{
  assert.ok(formatSubmarineHud({ depth: 1, ballast: 0, speed: 0, planes: 1 }).includes('нос вниз'))
  assert.ok(formatSubmarineHud({ depth: 1, ballast: 0, speed: 0, planes: -1 }).includes('нос вверх'))
}

// 4. Флаг: по умолчанию включена; адрес или хранилище со значением 0 выключают.
{
  assert.equal(submarineEnabled('', null), true, 'по умолчанию включена')
  assert.equal(submarineEnabled('?submarine=1', null), true)
  assert.equal(submarineEnabled('?submarine=0', null), false)
  assert.equal(submarineEnabled('', '0'), false)
}

console.log('submarine-hud: ok (HUD под водой и над водой, рули, флаг)')
