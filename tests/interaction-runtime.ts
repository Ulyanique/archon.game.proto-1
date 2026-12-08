// Эталон 58bfd4a снят до переноса; suites разделены по обязанностям.
import './stubs'
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { chooseDialogue, currentNode, npcName, openDialogue } from '../src/game/logic/dialogue'
import { testDialogue } from './interaction-runtime/dialogue'
import { testDoors } from './interaction-runtime/doors'
import { cleanup, install, reset, result } from './interaction-runtime/harness'
import { testMovement } from './interaction-runtime/movement'
import { testProps } from './interaction-runtime/props'

try {
  install()
  testMovement()
  testDialogue()
  testDoors()
  testProps()
  reset()
  assert.equal(currentNode(), null)
  chooseDialogue(0)
  openDialogue('unknown')
  assert.equal(npcName('unknown'), 'unknown')
  const fixture = new URL('./fixtures/interaction-runtime.json', import.meta.url)
  if (process.env.RECORD_INTERACTION === '1') writeFileSync(fixture, JSON.stringify(result, null, 2) + '\n')
  else assert.deepEqual(result, JSON.parse(readFileSync(fixture, 'utf8')), 'Изменены движение, диалоги или взаимодействия')
  console.log(`INTERACTION RUNTIME OK: ${Object.keys(result).length} точных трасс 58bfd4a`)
} finally {
  cleanup()
}
