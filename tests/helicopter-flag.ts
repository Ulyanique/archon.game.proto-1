// Вертолёт: включён по умолчанию; выключается явно флагом 0 в адресе или хранилище.
import './stubs'
import assert from 'node:assert/strict'
import { helicopterEnabled } from '../src/engine/vehicles/helicopter/runtime'

assert.equal(helicopterEnabled('', null), true, 'по умолчанию включён')
assert.equal(helicopterEnabled('?helicopter=1', null), true)
assert.equal(helicopterEnabled('?helicopter=0', null), false)
assert.equal(helicopterEnabled('', '0'), false)
console.log('helicopter-flag: ok (вертолёт включён по умолчанию, выключается флагом 0)')
