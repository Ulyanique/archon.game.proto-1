import assert from 'node:assert/strict'
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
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
  const level = { version: 1, name: 'assembly-playtest', spawn: [0, 0, 0], objects: [{ id: 'placed-assembly', name: 'Test assembly', model: 'box', position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1], assembly: { version: 1, name: model.name, parts: model.parts } }] }
  const savedLevel = await fetch(`${api}/save`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: level.name, document: level }) })
  assert.equal(savedLevel.status, 200, 'a level with an inline model assembly passes validation and persists')
  const loadedLevel = await fetch(`${api}/level?name=assembly-playtest`).then((response) => response.json()) as { document: typeof level }
  assert.deepEqual(loadedLevel.document, level, 'a playtest level round-trips its assembly snapshot')
  assert.equal((await fetch(`${api}/save-model`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: '../escape', document: model }) })).status, 400)
  const behaviorModel = { ...model, parts: [{ ...model.parts[0], behavior: { kind: 'enemy', id: 'raider' } }] }
  assert.equal((await fetch(`${api}/save-model`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: model.name, document: behaviorModel }) })).status, 400)
  console.log('level editor model-assembly repository API safety passed')
} finally {
  await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()))
  await rm(root, { recursive: true, force: true })
}
