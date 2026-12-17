import fs from 'node:fs/promises'
import path from 'node:path'
import type { Plugin } from 'vite'
import { isLevelDocument } from '../src/engine/level-editor/document'

const API = '/__level-editor/api/'
const validName = (value: unknown): value is string => typeof value === 'string' && /^[a-zA-Z0-9_-]{1,64}$/.test(value)

function json(res: import('node:http').ServerResponse, status: number, data: unknown) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.end(JSON.stringify(data))
}

async function readBody(req: import('node:http').IncomingMessage) {
  let raw = ''
  for await (const chunk of req) {
    raw += chunk.toString()
    if (raw.length > 2_000_000) throw new Error('request too large')
  }
  return JSON.parse(raw)
}

/** Dev-only, same-origin file API. It only reads/writes JSON inside the repository's levels/editor folder. */
export function levelEditorApiPlugin(repositoryRoot: string): Plugin {
  const levelDir = path.resolve(repositoryRoot, 'levels/editor')
  return {
    name: 'archon-level-editor-repository-storage',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const url = new URL(req.url ?? '/', 'http://vite.local')
        if (!url.pathname.startsWith(API)) return next()
        try {
          await fs.mkdir(levelDir, { recursive: true })
          if (req.method === 'GET' && url.pathname === `${API}levels`) {
            const names = (await fs.readdir(levelDir)).filter((file) => file.endsWith('.json')).map((file) => file.slice(0, -5)).sort()
            return json(res, 200, { levels: names })
          }
          if (req.method === 'GET' && url.pathname === `${API}level`) {
            const name = url.searchParams.get('name')
            if (!validName(name)) return json(res, 400, { error: 'Invalid level name' })
            const file = path.join(levelDir, `${name}.json`)
            const contents = await fs.readFile(file, 'utf8').catch(() => null)
            if (contents === null) return json(res, 404, { error: 'Level not found' })
            const document: unknown = JSON.parse(contents)
            if (!isLevelDocument(document)) return json(res, 500, { error: 'Stored level has an invalid format' })
            return json(res, 200, { document })
          }
          if (req.method === 'POST' && url.pathname === `${API}save`) {
            const body = await readBody(req)
            if (!body || !validName(body.name) || !isLevelDocument(body.document)) return json(res, 400, { error: 'Invalid level document or file name' })
            const target = path.join(levelDir, `${body.name}.json`)
            const temporary = `${target}.tmp`
            await fs.writeFile(temporary, `${JSON.stringify(body.document, null, 2)}\n`, 'utf8')
            await fs.rename(temporary, target)
            return json(res, 200, { saved: body.name, path: path.relative(repositoryRoot, target) })
          }
          return json(res, 404, { error: 'Unknown level editor endpoint' })
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Storage error'
          return json(res, message === 'request too large' ? 413 : 400, { error: message })
        }
      })
    },
  }
}
