import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import type { AddressInfo } from 'node:net'
import { createScene } from '../src/engine/scene/create'
import { DEFAULT_PROJECT } from '../src/project/types'
import { createStudioMiddleware } from '../tools/studio-api'

const root = await fs.mkdtemp(path.join(os.tmpdir(), 'archon-studio-'))
const middleware = createStudioMiddleware(root)
const server = createServer((request, response) => middleware(request, response, () => { response.statusCode = 418; response.end() }))
await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`, api = `${base}/__studio/api/`
const write = (route: string, body?: BodyInit, method = 'POST', headers: Record<string, string> = { 'x-archon-studio': '1' }) => fetch(api + route, { method, headers, ...(body ? { body } : {}) })
try {
  assert.equal((await fetch(`${base}/index.html`)).status, 418, 'чужие адреса проходят мимо')
  assert.equal((await fetch(`${api}status`)).status, 200)
  assert.deepEqual(await (await fetch(`${api}scenes`)).json(), { scenes: [] })
  const scene = createScene('level-1', 'Уровень', 'room')
  assert.equal((await write('scene', JSON.stringify(scene), 'POST', {})).status, 403, 'без заголовка студии запись закрыта')
  assert.equal((await write('scene', JSON.stringify(scene))).status, 200)
  assert.deepEqual(await (await fetch(`${api}scene?id=level-1`)).json(), JSON.parse(JSON.stringify(scene)))
  assert.deepEqual(await (await fetch(`${api}scenes`)).json(), { scenes: [{ id: 'level-1', name: 'Уровень' }] })

  // Повреждённый документ не портит сохранённый файл, прежняя версия остаётся копией.
  assert.equal((await write('scene', JSON.stringify({ ...scene, version: 7 }))).status, 422)
  assert.equal((await write('scene', '{')).status, 400)
  await Promise.all(Array.from({ length: 6 }, (_, index) => write('scene', JSON.stringify({ ...scene, name: `Версия ${index}` }))))
  const file = path.join(root, 'levels/scenes/level-1.json')
  assert.match((JSON.parse(await fs.readFile(file, 'utf8')) as { name: string }).name, /^Версия \d$/)
  assert.match((JSON.parse(await fs.readFile(`${file}.bak`, 'utf8')) as { name: string }).name, /^Версия \d$/)
  assert.deepEqual((await fs.readdir(path.dirname(file))).filter((name) => name.endsWith('.tmp')), [], 'временных файлов не остаётся')

  for (const id of ['../../package', 'a/b', '', '%2e%2e']) assert.equal((await fetch(`${api}scene?id=${id}`)).status, 400, `имя «${id}»`)
  assert.equal((await write('scene', JSON.stringify({ ...scene, id: '..' }))).status, 400)
  assert.equal((await write('asset?id=rock', new Uint8Array([1, 2, 3, 4]))).status, 422, 'принимается только GLB')
  const glb = new TextEncoder().encode('glTF-data')
  assert.equal((await write('asset?id=rock', glb)).status, 200)
  assert.deepEqual(new Uint8Array(await (await fetch(`${api}asset?id=rock`)).arrayBuffer()), glb)

  assert.equal(await (await fetch(`${api}project`)).json(), null)
  assert.equal((await write('project', JSON.stringify({ ...DEFAULT_PROJECT, startScene: 'level-1' }))).status, 200)
  assert.equal(((await (await fetch(`${api}project`)).json()) as { startScene: string }).startScene, 'level-1')
  assert.equal((await write('scene?id=level-1', undefined, 'DELETE')).status, 200)
  assert.equal((await fetch(`${api}scene?id=level-1`)).status, 404)
  await fs.access(`${file}.bak`) // Удалённую сцену можно вернуть вручную.
} finally { server.close(); await fs.rm(root, { recursive: true, force: true }) }
console.log('STUDIO API OK: запись, копии, проверка, имена, модели, проект')
