// node tools/compare-modularity.mjs <beforeDir> <afterDir> [report.json]
// Входы: tools/hub-qa.mjs с SHOT_STABLE=1, одинаковые камеры/quality.
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { PNG } from 'pngjs'

const [before, after, output] = process.argv.slice(2)
assert.ok(before && after, 'Нужны каталоги до и после рефакторинга')
const json = (dir, file) => JSON.parse(readFileSync(join(dir, file), 'utf8'))
const old = json(before, 'report.json'), current = json(after, 'report.json')
assert.deepEqual(old.errors, [])
assert.deepEqual(current.errors, [])
assert.deepEqual(old.viewport, current.viewport)
assert.deepEqual(old.scenes.map(s => s.id), current.scenes.map(s => s.id))
const textures = json(before, 'canvas-textures.json')
assert.ok(textures.length > 0)
assert.deepEqual(json(after, 'canvas-textures.json'), textures, 'Изменились пиксели или параметры CanvasTexture')
const scenes = []
for (const [index, original] of old.scenes.entries()) {
  const scene = current.scenes[index]
  for (const key of ['calls', 'triangles']) assert.equal(scene.frame[key], original.frame[key], `${scene.id}: ${key}`)
  for (const key of ['ao', 'assigned', 'lights', 'quality', 'chunks']) assert.deepEqual(scene[key], original[key], `${scene.id}: ${key}`)
  const a = PNG.sync.read(readFileSync(join(before, `${scene.id}.png`)))
  const b = PNG.sync.read(readFileSync(join(after, `${scene.id}.png`)))
  assert.equal(a.width, b.width); assert.equal(a.height, b.height)
  let sum = 0, max = 0, above3 = 0
  for (let i = 0; i < a.data.length; i += 4) {
    let pixelMax = 0
    for (let c = 0; c < 3; c++) {
      const diff = Math.abs(a.data[i + c] - b.data[i + c])
      sum += diff; pixelMax = Math.max(pixelMax, diff)
    }
    max = Math.max(max, pixelMax)
    if (pixelMax > 3) above3++
  }
  const pixels = a.width * a.height
  const result = { id: scene.id, mae: sum / (pixels * 3), max, above3Percent: above3 / pixels * 100, calls: scene.frame.calls, triangles: scene.frame.triangles }
  // Не маскируем заметные расхождения допуском: среднее <0.2/255,
  // >99.9% пикселей различаются не более чем на 3 уровня RGB.
  assert.ok(result.mae < 0.2 && result.above3Percent < 0.1, `${scene.id}: визуальная регрессия ${JSON.stringify(result)}`)
  scenes.push(result)
}
const report = { canvasTextures: textures.length, canvasHashesEqual: true, scenes }
if (output) writeFileSync(output, JSON.stringify(report, null, 2) + '\n')
console.log(JSON.stringify(report, null, 2))
