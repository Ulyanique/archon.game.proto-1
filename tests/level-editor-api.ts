import assert from 'node:assert/strict'
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { levelEditorApiPlugin } from '../tools/level-editor-api'

const root = await mkdtemp(join(tmpdir(), 'archon-model-api-'))
let middleware: (req: IncomingMessage, res: ServerResponse, next: (error?: Error) => void) => void = () => { throw new Error('API middleware was not installed') }
const plugin = levelEditorApiPlugin(root)
const configure = plugin.configureServer as unknown as (server: unknown) => void
configure({ middlewares: { use: (handler: typeof middleware) => { middleware = handler } } })
let previewMiddleware: typeof middleware | null = null
const configurePreview = plugin.configurePreviewServer as unknown as (server: unknown) => void
configurePreview({ middlewares: { use: (handler: typeof middleware) => { previewMiddleware = handler } } })
assert.equal(typeof previewMiddleware, 'function', 'the repository API is installed in Vite preview as well as dev')
const server = createServer((req, res) => middleware(req, res, () => { res.statusCode = 404; res.end('not found') }))
await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
const address = server.address()
assert.ok(address && typeof address !== 'string')
const api = `http://127.0.0.1:${address.port}/__level-editor/api`
const model = {
  version: 1,
  name: 'test-assembly',
  parts: [{ id: 'base', name: 'Base', model: 'box', position: [0, 0, 0], rotation: [0, 0, 0], scale: [2, 0.2, 1] }],
}
try {
  const initial = await fetch(`${api}/models`).then((response) => response.json()) as { models: string[] }
  assert.deepEqual(initial.models, [])
  const saved = await fetch(`${api}/save-model`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: model.name, document: model }) })
  assert.equal(saved.status, 200)
  assert.deepEqual(await saved.json(), { saved: 'test-assembly', path: 'assets/models/editor/test-assembly.json' })
  const listed = await fetch(`${api}/models`).then((response) => response.json()) as { models: string[] }
  assert.deepEqual(listed.models, ['test-assembly'])
  const loaded = await fetch(`${api}/model?name=test-assembly`).then((response) => response.json()) as { document: typeof model }
  assert.deepEqual(loaded.document, model)
  assert.equal((await readFile(join(root, 'assets/models/editor/test-assembly.json'), 'utf8')).endsWith('\n'), true)
  assert.equal((await fetch(`${api}/restore-model-backup`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: model.name }) })).status, 404, 'the first save has no fabricated backup to restore')
  const changedModel = { ...model, parts: [{ ...model.parts[0], position: [1, 0, 0] }] }
  const updatedModel = await fetch(`${api}/save-model`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: model.name, document: changedModel }) })
  assert.deepEqual(await updatedModel.json(), { saved: 'test-assembly', path: 'assets/models/editor/test-assembly.json', backup: 'assets/models/editor/test-assembly.json.bak' }, 'overwriting an existing model rotates the exact previous document to a backup')
  assert.deepEqual(JSON.parse(await readFile(join(root, 'assets/models/editor/test-assembly.json.bak'), 'utf8')), model)
  const restoredModel = await fetch(`${api}/restore-model-backup`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: model.name }) })
  assert.deepEqual(await restoredModel.json(), { restored: 'test-assembly', path: 'assets/models/editor/test-assembly.json', backup: 'assets/models/editor/test-assembly.json.bak' })
  const restoredModelDoc = await fetch(`${api}/model?name=test-assembly`).then((response) => response.json()) as { document: typeof model }
  assert.deepEqual(restoredModelDoc.document, model, 'restoring a backup atomically recovers the previous authored model')
  assert.deepEqual(JSON.parse(await readFile(join(root, 'assets/models/editor/test-assembly.json.bak'), 'utf8')), changedModel, 'restore rotates the replaced version into backup so recovery is reversible')
  const concurrentModels = [4, 5].map((x) => ({ ...model, parts: [{ ...model.parts[0], position: [x, 0, 0] }] }))
  const concurrentResponses = await Promise.all(concurrentModels.map((document) => fetch(`${api}/save-model`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: model.name, document }) })))
  assert.ok(concurrentResponses.every((response) => response.status === 200), 'concurrent saves to one target both complete successfully')
  const concurrentLive = JSON.parse(await readFile(join(root, 'assets/models/editor/test-assembly.json'), 'utf8')) as typeof model
  const concurrentBackup = JSON.parse(await readFile(join(root, 'assets/models/editor/test-assembly.json.bak'), 'utf8')) as typeof model
  assert.deepEqual(new Set([concurrentLive.parts[0].position[0], concurrentBackup.parts[0].position[0]]), new Set([4, 5]), 'same-target saves serialize so primary and backup remain distinct complete writes')
  await writeFile(join(root, 'assets/models/editor/test-assembly.json.bak'), '{ damaged')
  const invalidRestore = await fetch(`${api}/restore-model-backup`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: model.name }) })
  assert.equal(invalidRestore.status, 409, 'malformed backups are rejected before touching the current document')
  assert.deepEqual((await fetch(`${api}/model?name=test-assembly`).then((response) => response.json()) as { document: typeof model }).document, concurrentLive)
  const level = { version: 1, name: 'assembly-playtest', spawn: [0, 0, 0], objects: [{ id: 'placed-assembly', name: 'Test assembly', model: 'box', position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1], assembly: { version: 1, name: model.name, parts: model.parts } }] }
  const savedLevel = await fetch(`${api}/save`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: level.name, document: level }) })
  assert.equal(savedLevel.status, 200, 'a level with an inline model assembly passes validation and persists')
  const loadedLevel = await fetch(`${api}/level?name=assembly-playtest`).then((response) => response.json()) as { document: typeof level }
  assert.deepEqual(loadedLevel.document, level, 'a playtest level round-trips its assembly snapshot')
  const duplicateLevel = structuredClone(level); duplicateLevel.name = 'assembly-playtest-copy'
  const duplicateResponse = await fetch(`${api}/duplicate-level`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: duplicateLevel.name, document: duplicateLevel }) })
  assert.equal(duplicateResponse.status, 201, 'duplicating a level creates a new repository document')
  assert.deepEqual(await duplicateResponse.json(), { created: duplicateLevel.name, path: 'levels/editor/assembly-playtest-copy.json' })
  assert.ok((await fetch(`${api}/levels`).then((response) => response.json()) as { levels: string[] }).levels.includes(duplicateLevel.name), 'the level list exposes a newly created copy')
  assert.deepEqual(JSON.parse(await readFile(join(root, 'levels/editor/assembly-playtest-copy.json'), 'utf8')), duplicateLevel)
  const duplicateOverwrite = { ...duplicateLevel, spawn: [99, 0, 0] }
  const duplicateConflict = await fetch(`${api}/duplicate-level`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: duplicateLevel.name, document: duplicateOverwrite }) })
  assert.equal(duplicateConflict.status, 409, 'duplicate-level is create-only and refuses to overwrite an existing document')
  assert.deepEqual(JSON.parse(await readFile(join(root, 'levels/editor/assembly-playtest-copy.json'), 'utf8')), duplicateLevel, 'a conflicting duplicate leaves its original document untouched')
  const raceDocuments = [0, 1].map((x) => ({ ...level, name: 'duplicate-race', spawn: [x, 0, 0] }))
  const raceResponses = await Promise.all(raceDocuments.map((document) => fetch(`${api}/duplicate-level`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: document.name, document }) })))
  assert.deepEqual(raceResponses.map((response) => response.status).sort(), [201, 409], 'simultaneous duplicate attempts publish exactly one new file')
  const raceResult = JSON.parse(await readFile(join(root, 'levels/editor/duplicate-race.json'), 'utf8')) as typeof level
  assert.ok(raceDocuments.some((document) => JSON.stringify(document) === JSON.stringify(raceResult)), 'the winning concurrent duplicate is a complete document')
  const changedLevel = structuredClone(level)
  changedLevel.objects[0].position = [3, 0, 0]
  const updatedLevel = await fetch(`${api}/save`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: level.name, document: changedLevel }) })
  assert.deepEqual(await updatedLevel.json(), { saved: level.name, path: 'levels/editor/assembly-playtest.json', backup: 'levels/editor/assembly-playtest.json.bak' })
  assert.deepEqual(JSON.parse(await readFile(join(root, 'levels/editor/assembly-playtest.json.bak'), 'utf8')), level)
  const restoredLevel = await fetch(`${api}/restore-level-backup`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: level.name }) })
  assert.deepEqual(await restoredLevel.json(), { restored: level.name, path: 'levels/editor/assembly-playtest.json', backup: 'levels/editor/assembly-playtest.json.bak' })
  const restoredLevelDoc = await fetch(`${api}/level?name=assembly-playtest`).then((response) => response.json()) as { document: typeof level }
  assert.deepEqual(restoredLevelDoc.document, level, 'level backup restoration recovers the prior level document')
  const renamedLevel = { ...level, name: 'assembly-playtest-renamed' }
  const renameConflict = await fetch(`${api}/rename-level`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ oldName: level.name, newName: duplicateLevel.name, document: { ...level, name: duplicateLevel.name } }) })
  assert.equal(renameConflict.status, 409, 'rename refuses to replace an existing destination')
  assert.deepEqual((await fetch(`${api}/level?name=assembly-playtest`).then((response) => response.json()) as { document: typeof level }).document, level, 'a failed rename leaves the source level untouched')
  assert.deepEqual(JSON.parse(await readFile(join(root, 'levels/editor/assembly-playtest.json.bak'), 'utf8')), changedLevel, 'a failed rename also preserves the source backup')
  const renamedResponse = await fetch(`${api}/rename-level`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ oldName: level.name, newName: renamedLevel.name, document: renamedLevel }) })
  assert.deepEqual(await renamedResponse.json(), { renamed: renamedLevel.name, path: 'levels/editor/assembly-playtest-renamed.json', backup: 'levels/editor/assembly-playtest-renamed.json.bak' })
  const namesAfterRename = (await fetch(`${api}/levels`).then((response) => response.json()) as { levels: string[] }).levels
  assert.ok(namesAfterRename.includes(renamedLevel.name) && !namesAfterRename.includes(level.name), 'refreshing the repository list shows the rename and removes the old name')
  assert.equal((await fetch(`${api}/level?name=assembly-playtest`)).status, 404, 'the old level name is no longer listed as a loadable document')
  assert.deepEqual((await fetch(`${api}/level?name=assembly-playtest-renamed`).then((response) => response.json()) as { document: typeof level }).document, renamedLevel)
  const renamedBackup = { ...changedLevel, name: renamedLevel.name }
  assert.deepEqual(JSON.parse(await readFile(join(root, 'levels/editor/assembly-playtest-renamed.json.bak'), 'utf8')), renamedBackup, 'rename carries the previous saved version into the new backup path')
  assert.equal((await fetch(`${api}/save`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: level.name, document: { ...level, name: 'different-file' } }) })).status, 400, 'a level cannot be saved under a different document name')
  assert.equal((await fetch(`${api}/save-model`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: '../escape', document: model }) })).status, 400)
  const behaviorModel = { ...model, parts: [{ ...model.parts[0], behavior: { kind: 'enemy', id: 'raider' } }] }
  assert.equal((await fetch(`${api}/save-model`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: model.name, document: behaviorModel }) })).status, 400)
  console.log('level editor model-assembly repository API safety passed')
} finally {
  await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()))
  await rm(root, { recursive: true, force: true })
}
