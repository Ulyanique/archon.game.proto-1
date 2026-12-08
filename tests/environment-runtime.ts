// Эталон eaf0f39: атмосфера и динамические события до выделения построителей/рецептов.
import './stubs'
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { testAtmosphere } from './environment/atmosphere'
import { testEvents } from './environment/events'
import { result } from './environment/harness'
testAtmosphere()
await testEvents()
const fixture = new URL('./fixtures/environment-runtime.json', import.meta.url)
if (process.env.RECORD_ENVIRONMENT === '1') writeFileSync(fixture, JSON.stringify(result, null, 2) + '\n')
else assert.deepEqual(result, JSON.parse(readFileSync(fixture, 'utf8')), 'Изменены атмосфера, генерация событий, RNG или порядок эффектов')
console.log(`ENVIRONMENT RUNTIME OK: ${Object.keys(result).length} точных контрактов eaf0f39`)
