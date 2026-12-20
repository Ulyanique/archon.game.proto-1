import { access, readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const htmlPath = path.join(root, 'dist/tools/level-editor.html')
const html = await readFile(htmlPath, 'utf8').catch(() => '')
if (!html.includes('<title>ARCHON · редактор уровней</title>')) {
  throw new Error('Production build must emit a dedicated /tools/level-editor.html page')
}
const script = html.match(/<script\b[^>]*\bsrc="([^"]+)"/i)?.[1]
if (!script || script.includes('index.html')) throw new Error('Level editor entry script is missing from the production page')
await access(path.resolve(path.dirname(htmlPath), script))
console.log('Production build includes the level-editor page and its entry script')
