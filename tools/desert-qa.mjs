// Реальный Chromium: стартовый горизонт во всех четырёх направлениях.
// Production preview должен быть запущен; SHOT_URL задаёт его адрес.
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { spawnSync } from 'node:child_process'
const out = resolve(process.argv[2] ?? 'preview/desert')
mkdirSync(out, { recursive: true })
const scenes = [
  { id: 'desert-north', target: [0, 5, -120] },
  { id: 'desert-east', target: [120, 5, 58] },
  { id: 'desert-south', target: [0, 5, 178] },
  { id: 'desert-west', target: [-120, 5, 58] },
].map((s) => ({ ...s, origin: [0, 0, 0], eye: [0, 1.7, 58] }))
const sceneFile = join(out, 'scenes.json')
writeFileSync(sceneFile, JSON.stringify(scenes, null, 2) + '\n')
const result = spawnSync(process.execPath, ['tools/hub-qa.mjs', out], {
  env: { ...process.env, SHOT_STABLE: '1', SHOT_SCENES: sceneFile },
  stdio: 'inherit',
})
if (result.error) throw result.error
assert.equal(result.status, 0, 'Chromium-стенд не завершился успешно')
const report = JSON.parse(readFileSync(join(out, 'report.json'), 'utf8'))
assert.deepEqual(report.errors, [])
assert.equal(report.scenes.length, 4)
for (const s of report.scenes) assert.equal(s.megaStructures, 0, 'Башни в стартовой пустыне: ' + s.id)
console.log('DESERT BROWSER OK: четыре направления, 0 городских башен, ошибок браузера нет')
