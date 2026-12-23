import fs from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import path from 'node:path'
import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Plugin, PreviewServer, ViteDevServer } from 'vite'
import { isLevelDocument } from '../src/engine/level-editor/document'
import { isModelDocument } from '../src/engine/level-editor/model-document'

const API = '/__level-editor/api/'
const validName = (value: unknown): value is string => typeof value === 'string' && /^[a-zA-Z0-9_-]{1,64}$/.test(value)
const writeQueues = new Map<string, Promise<void>>()

async function atomicWrite(target: string, contents: string) {
  const temporary = `${target}.${randomUUID()}.tmp`
  try {
    await fs.writeFile(temporary, contents, 'utf8')
    await fs.rename(temporary, target)
  } finally {
    await fs.unlink(temporary).catch(() => {})
  }
}

async function withTargetWriteLock<T>(target: string, operation: () => Promise<T>): Promise<T> {
  const previous = writeQueues.get(target) ?? Promise.resolve()
  let release!: () => void
  const gate = new Promise<void>((resolve) => { release = resolve })
  const tail = previous.catch(() => {}).then(() => gate)
  writeQueues.set(target, tail)
  await previous.catch(() => {})
  try { return await operation() }
  finally {
    release()
    if (writeQueues.get(target) === tail) writeQueues.delete(target)
  }
}

/** Called only while holding the target lock: rotate the previous document before replacement. */
async function createDocumentWithoutOverwrite(target: string, contents: string) {
  const temporary = `${target}.${randomUUID()}.tmp`
  try {
    await fs.writeFile(temporary, contents, 'utf8')
    await fs.link(temporary, target)
  } finally {
    await fs.unlink(temporary).catch(() => {})
  }
}

async function withTargetWriteLocks<T>(targets: string[], operation: () => Promise<T>): Promise<T> {
  const ordered = [...new Set(targets)].sort()
  const acquire = (index: number): Promise<T> => index >= ordered.length
    ? operation()
    : withTargetWriteLock(ordered[index], () => acquire(index + 1))
  return acquire(0)
}

async function replaceDocumentWithBackupUnlocked(target: string, contents: string) {
  const oldContents = await fs.readFile(target, 'utf8').catch((error: NodeJS.ErrnoException) => {
    if (error.code === 'ENOENT') return null
    throw error
  })
  if (oldContents !== null) await atomicWrite(`${target}.bak`, oldContents)
  await atomicWrite(target, contents)
  return oldContents !== null
}

async function writeDocumentWithBackup(target: string, contents: string) {
  return withTargetWriteLock(target, () => replaceDocumentWithBackupUnlocked(target, contents))
}

async function restoreDocumentBackup(target: string, isValid: (document: unknown) => boolean) {
  return withTargetWriteLock(target, async () => {
    const backup = `${target}.bak`
    const contents = await fs.readFile(backup, 'utf8').catch((error: NodeJS.ErrnoException) => {
      if (error.code === 'ENOENT') return { state: 'missing' as const }
      throw error
    })
    if (typeof contents !== 'string') return contents
    let document: unknown
    try { document = JSON.parse(contents) } catch { return { state: 'invalid-json' as const } }
    if (!isValid(document)) return { state: 'invalid-document' as const }
    const hadPrevious = await replaceDocumentWithBackupUnlocked(target, contents.endsWith('\n') ? contents : `${contents}\n`)
    return { state: 'restored' as const, hadPrevious }
  })
}

type Next = (error?: Error) => void
type StorageMiddleware = (req: IncomingMessage, res: ServerResponse, next: Next) => void

function json(res: ServerResponse, status: number, data: unknown) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.end(JSON.stringify(data))
}

async function readBody(req: IncomingMessage) {
  let raw = ''
  for await (const chunk of req) {
    raw += chunk.toString()
    if (raw.length > 2_000_000) throw new Error('request too large')
  }
  return JSON.parse(raw)
}

function createStorageMiddleware(repositoryRoot: string): StorageMiddleware {
  const levelDir = path.resolve(repositoryRoot, 'levels/editor')
  const modelDir = path.resolve(repositoryRoot, 'assets/models/editor')

  return async (req, res, next) => {
    const url = new URL(req.url ?? '/', 'http://vite.local')
    if (!url.pathname.startsWith(API)) return next()
    try {
      await fs.mkdir(levelDir, { recursive: true })
      await fs.mkdir(modelDir, { recursive: true })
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
        if (!isLevelDocument(document) || document.name !== name) return json(res, 500, { error: 'Stored level has an invalid format' })
        return json(res, 200, { document })
      }
      if (req.method === 'POST' && url.pathname === `${API}restore-level-backup`) {
        const body = await readBody(req)
        if (!body || !validName(body.name)) return json(res, 400, { error: 'Invalid level name' })
        const target = path.join(levelDir, `${body.name}.json`)
        const result = await restoreDocumentBackup(target, (document) => isLevelDocument(document) && document.name === body.name)
        if (result.state === 'missing') return json(res, 404, { error: 'Level backup not found' })
        if (result.state === 'invalid-json') return json(res, 409, { error: 'Level backup is not valid JSON' })
        if (result.state === 'invalid-document') return json(res, 409, { error: 'Level backup has an invalid format' })
        return json(res, 200, { restored: body.name, path: path.relative(repositoryRoot, target), ...(result.hadPrevious ? { backup: path.relative(repositoryRoot, `${target}.bak`) } : {}) })
      }
      if (req.method === 'POST' && url.pathname === `${API}duplicate-level`) {
        const body = await readBody(req)
        if (!body || !validName(body.name) || !isLevelDocument(body.document) || body.document.name !== body.name) return json(res, 400, { error: 'Invalid level document or file name' })
        const target = path.join(levelDir, `${body.name}.json`)
        await createDocumentWithoutOverwrite(target, `${JSON.stringify(body.document, null, 2)}\n`)
        res.statusCode = 201
        return json(res, 201, { created: body.name, path: path.relative(repositoryRoot, target) })
      }
      if (req.method === 'POST' && url.pathname === `${API}rename-level`) {
        const body = await readBody(req)
        if (!body || !validName(body.oldName) || !validName(body.newName) || body.oldName === body.newName || !isLevelDocument(body.document) || body.document.name !== body.newName) return json(res, 400, { error: 'Invalid level rename request' })
        const source = path.join(levelDir, `${body.oldName}.json`)
        const sourceBackup = `${source}.bak`
        const target = path.join(levelDir, `${body.newName}.json`)
        const targetBackup = `${target}.bak`
        const result = await withTargetWriteLocks([source, target], async () => {
          const sourceContents = await fs.readFile(source, 'utf8').catch((error: NodeJS.ErrnoException) => {
            if (error.code === 'ENOENT') return null
            throw error
          })
          if (sourceContents === null) return { state: 'missing-source' as const }
          let previous: unknown
          try { previous = JSON.parse(sourceContents) } catch { return { state: 'invalid-source' as const } }
          if (!isLevelDocument(previous) || previous.name !== body.oldName) return { state: 'invalid-source' as const }
          const backupContents = await fs.readFile(sourceBackup, 'utf8').catch((error: NodeJS.ErrnoException) => {
            if (error.code === 'ENOENT') return null
            throw error
          })
          let backupDocument: unknown = null
          if (backupContents !== null) {
            try { backupDocument = JSON.parse(backupContents) } catch { return { state: 'invalid-backup' as const } }
            if (!isLevelDocument(backupDocument) || backupDocument.name !== body.oldName) return { state: 'invalid-backup' as const }
          }
          for (const candidate of [target, targetBackup]) {
            const exists = await fs.access(candidate).then(() => true).catch((error: NodeJS.ErrnoException) => {
              if (error.code === 'ENOENT') return false
              throw error
            })
            if (exists) return { state: 'target-exists' as const }
          }
          let createdTarget = false
          let createdBackup = false
          try {
            await createDocumentWithoutOverwrite(target, `${JSON.stringify(body.document, null, 2)}\n`)
            createdTarget = true
            if (backupDocument) {
              const renamedBackup = { ...backupDocument, name: body.newName }
              await createDocumentWithoutOverwrite(targetBackup, `${JSON.stringify(renamedBackup, null, 2)}\n`)
              createdBackup = true
            }
          } catch (error) {
            if (createdBackup) await fs.unlink(targetBackup).catch(() => {})
            if (createdTarget) await fs.unlink(target).catch(() => {})
            if ((error as NodeJS.ErrnoException).code === 'EEXIST') return { state: 'target-exists' as const }
            throw error
          }
          let cleanupWarning: string | undefined
          try {
            await fs.unlink(source)
            if (backupContents !== null) await fs.unlink(sourceBackup)
          } catch (error) {
            cleanupWarning = error instanceof Error ? error.message : 'Old level files could not be fully removed'
          }
          return { state: 'renamed' as const, hadBackup: backupContents !== null, cleanupWarning }
        })
        if (result.state === 'missing-source') return json(res, 404, { error: 'Level to rename was not found' })
        if (result.state === 'invalid-source') return json(res, 409, { error: 'Stored level is invalid and was not renamed' })
        if (result.state === 'invalid-backup') return json(res, 409, { error: 'Stored backup is invalid and was not renamed' })
        if (result.state === 'target-exists') return json(res, 409, { error: 'Level already exists' })
        return json(res, 200, { renamed: body.newName, path: path.relative(repositoryRoot, target), ...(result.hadBackup ? { backup: path.relative(repositoryRoot, targetBackup) } : {}), ...(result.cleanupWarning ? { warning: result.cleanupWarning } : {}) })
      }
      if (req.method === 'POST' && url.pathname === `${API}save`) {
        const body = await readBody(req)
        if (!body || !validName(body.name) || !isLevelDocument(body.document) || body.document.name !== body.name) return json(res, 400, { error: 'Invalid level document or file name' })
        const target = path.join(levelDir, `${body.name}.json`)
        const hadPrevious = await writeDocumentWithBackup(target, `${JSON.stringify(body.document, null, 2)}\n`)
        return json(res, 200, { saved: body.name, path: path.relative(repositoryRoot, target), ...(hadPrevious ? { backup: path.relative(repositoryRoot, `${target}.bak`) } : {}) })
      }
      if (req.method === 'GET' && url.pathname === `${API}models`) {
        const names = (await fs.readdir(modelDir)).filter((file) => file.endsWith('.json')).map((file) => file.slice(0, -5)).sort()
        return json(res, 200, { models: names })
      }
      if (req.method === 'GET' && url.pathname === `${API}model`) {
        const name = url.searchParams.get('name')
        if (!validName(name)) return json(res, 400, { error: 'Invalid model name' })
        const file = path.join(modelDir, `${name}.json`)
        const contents = await fs.readFile(file, 'utf8').catch(() => null)
        if (contents === null) return json(res, 404, { error: 'Model not found' })
        const document: unknown = JSON.parse(contents)
        if (!isModelDocument(document)) return json(res, 500, { error: 'Stored model has an invalid format' })
        return json(res, 200, { document })
      }
      if (req.method === 'POST' && url.pathname === `${API}restore-model-backup`) {
        const body = await readBody(req)
        if (!body || !validName(body.name)) return json(res, 400, { error: 'Invalid model name' })
        const target = path.join(modelDir, `${body.name}.json`)
        const result = await restoreDocumentBackup(target, (document) => isModelDocument(document) && document.name === body.name)
        if (result.state === 'missing') return json(res, 404, { error: 'Model backup not found' })
        if (result.state === 'invalid-json') return json(res, 409, { error: 'Model backup is not valid JSON' })
        if (result.state === 'invalid-document') return json(res, 409, { error: 'Model backup has an invalid format' })
        return json(res, 200, { restored: body.name, path: path.relative(repositoryRoot, target), ...(result.hadPrevious ? { backup: path.relative(repositoryRoot, `${target}.bak`) } : {}) })
      }
      if (req.method === 'POST' && url.pathname === `${API}save-model`) {
        const body = await readBody(req)
        if (!body || !validName(body.name) || !isModelDocument(body.document) || body.document.name !== body.name) return json(res, 400, { error: 'Invalid model document or file name' })
        const target = path.join(modelDir, `${body.name}.json`)
        const hadPrevious = await writeDocumentWithBackup(target, `${JSON.stringify(body.document, null, 2)}\n`)
        return json(res, 200, { saved: body.name, path: path.relative(repositoryRoot, target), ...(hadPrevious ? { backup: path.relative(repositoryRoot, `${target}.bak`) } : {}) })
      }
      return json(res, 404, { error: 'Unknown level editor endpoint' })
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Storage error'
      const code = (error as NodeJS.ErrnoException).code
      const status = code === 'EEXIST' ? 409 : message === 'request too large' ? 413 : 400
      return json(res, status, { error: code === 'EEXIST' ? 'Level already exists' : message })
    }
  }
}

/** Same-origin repository storage for dev and the local Vite preview server. */
export function levelEditorApiPlugin(repositoryRoot: string): Plugin {
  const middleware = createStorageMiddleware(repositoryRoot)
  const install = (server: Pick<ViteDevServer, 'middlewares'> | Pick<PreviewServer, 'middlewares'>) => { server.middlewares.use(middleware) }
  return {
    name: 'archon-level-editor-repository-storage',
    apply: 'serve',
    configureServer: install,
    configurePreviewServer: install,
  }
}
