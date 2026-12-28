import { randomUUID } from 'node:crypto'
import fs from 'node:fs/promises'
import type { IncomingMessage, ServerResponse } from 'node:http'
import path from 'node:path'
import type { Plugin, PreviewServer, ViteDevServer } from 'vite'
import { sceneProblem } from '../src/engine/scene/validate'
import { projectProblem } from '../src/project/types'

const API = '/__studio/api/'
const MAX_JSON = 64 * 1024 * 1024, MAX_ASSET = 256 * 1024 * 1024
const ID = /^[a-zA-Z0-9_-]{1,80}$/
class HttpError extends Error { constructor(readonly status: number, message: string) { super(message) } }

const missing = (error: NodeJS.ErrnoException) => { if (error.code === 'ENOENT') return null; throw error }
/** Прежняя версия остаётся рядом как .bak; замена файла атомарна. */
async function replaceFile(target: string, contents: string | Buffer) {
  await fs.mkdir(path.dirname(target), { recursive: true })
  const temporary = `${target}.${randomUUID()}.tmp`
  try {
    await fs.writeFile(temporary, contents)
    await fs.copyFile(target, `${target}.bak`).catch(missing)
    await fs.rename(temporary, target)
  } finally { await fs.unlink(temporary).catch(() => {}) }
}
async function body(request: IncomingMessage, limit: number): Promise<Buffer> {
  const chunks: Buffer[] = []
  let size = 0
  for await (const chunk of request) { size += (chunk as Buffer).length; if (size > limit) throw new HttpError(413, 'Файл слишком большой'); chunks.push(chunk as Buffer) }
  return Buffer.concat(chunks)
}
const parse = (raw: Buffer): unknown => { try { return JSON.parse(raw.toString('utf8')) } catch { throw new HttpError(400, 'Повреждённый JSON') } }

export function createStudioMiddleware(root: string) {
  const scenes = path.resolve(root, 'levels/scenes'), assets = path.resolve(root, 'assets/studio'), project = path.resolve(root, 'levels/project.json')
  let queue: Promise<unknown> = Promise.resolve()
  const serial = <T,>(work: () => Promise<T>): Promise<T> => { const next = queue.then(work, work); queue = next.catch(() => {}); return next }
  const identifier = (url: URL) => { const id = url.searchParams.get('id') ?? ''; if (!ID.test(id)) throw new HttpError(400, 'Неверное имя'); return id }

  const handle = async (request: IncomingMessage, response: ServerResponse, url: URL) => {
    const route = `${request.method} ${url.pathname.slice(API.length)}`
    const json = (data: unknown) => { response.setHeader('Content-Type', 'application/json; charset=utf-8'); response.end(JSON.stringify(data)) }
    const file = async (target: string, type: string) => {
      const data = await fs.readFile(target).catch(missing)
      if (!data) throw new HttpError(404, 'Не найдено')
      response.setHeader('Content-Type', type)
      response.setHeader('Cache-Control', 'no-store')
      response.end(data)
    }
    // Нестандартный заголовок нельзя прислать с чужого сайта без разрешения CORS.
    if (request.method !== 'GET' && request.headers['x-archon-studio'] !== '1') throw new HttpError(403, 'Запись разрешена только студии')
    switch (route) {
      case 'GET status': return json({ ok: true })
      case 'GET scenes': {
        const names = (await fs.readdir(scenes).catch(missing) ?? []).filter((name) => name.endsWith('.json'))
        const list = await Promise.all(names.map(async (name) => {
          const id = name.slice(0, -5)
          try { return { id, name: String((JSON.parse(await fs.readFile(path.join(scenes, name), 'utf8')) as { name?: string }).name ?? id) } } catch { return { id, name: `${id} — файл повреждён` } }
        }))
        return json({ scenes: list.sort((a, b) => a.name.localeCompare(b.name, 'ru')) })
      }
      case 'GET scene': return file(path.join(scenes, `${identifier(url)}.json`), 'application/json; charset=utf-8')
      case 'POST scene': {
        const document = parse(await body(request, MAX_JSON))
        const problem = sceneProblem(document)
        if (problem) throw new HttpError(422, `Сцена не сохранена: ${problem}`)
        const { id } = document as { id: string }
        if (!ID.test(id)) throw new HttpError(400, 'Неверное имя сцены')
        await serial(() => replaceFile(path.join(scenes, `${id}.json`), `${JSON.stringify(document)}\n`))
        return json({ ok: true })
      }
      case 'DELETE scene': {
        const target = path.join(scenes, `${identifier(url)}.json`)
        await serial(() => fs.rename(target, `${target}.bak`).catch(missing))
        return json({ ok: true })
      }
      case 'GET asset': return file(path.join(assets, `${identifier(url)}.glb`), 'model/gltf-binary')
      case 'POST asset': {
        const id = identifier(url), data = await body(request, MAX_ASSET)
        if (data.subarray(0, 4).toString('latin1') !== 'glTF') throw new HttpError(422, 'Ожидался файл GLB')
        await serial(() => replaceFile(path.join(assets, `${id}.glb`), data))
        return json({ ok: true })
      }
      // Проект без файла — обычное состояние, а не ошибка: действует встроенное меню.
      case 'GET project': return await fs.access(project).then(() => true, () => false) ? file(project, 'application/json; charset=utf-8') : json(null)
      case 'POST project': {
        const document = parse(await body(request, MAX_JSON)), problem = projectProblem(document)
        if (problem) throw new HttpError(422, problem)
        await serial(() => replaceFile(project, `${JSON.stringify(document, null, 2)}\n`))
        return json({ ok: true })
      }
      default: throw new HttpError(404, 'Неизвестный запрос')
    }
  }
  return (request: IncomingMessage, response: ServerResponse, next: (error?: Error) => void) => {
    const url = new URL(request.url ?? '/', 'http://studio.local')
    if (!url.pathname.startsWith(API)) return next()
    handle(request, response, url).catch((error: unknown) => {
      response.statusCode = error instanceof HttpError ? error.status : 500
      response.setHeader('Content-Type', 'application/json; charset=utf-8')
      response.end(JSON.stringify({ error: error instanceof Error ? error.message : String(error) }))
    })
  }
}

/** Хранилище студии для dev-сервера и локального просмотра сборки. */
export function studioApiPlugin(root: string): Plugin {
  const middleware = createStudioMiddleware(root)
  const install = (server: Pick<ViteDevServer, 'middlewares'> | Pick<PreviewServer, 'middlewares'>) => { server.middlewares.use(middleware) }
  return { name: 'archon-studio-storage', apply: 'serve', configureServer: install, configurePreviewServer: install }
}
