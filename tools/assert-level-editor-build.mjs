import { access, readFile, readdir } from 'node:fs/promises'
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
const editorEntryPath = path.resolve(path.dirname(htmlPath), script)
await access(editorEntryPath)
const editorAssetsPath = path.join(root, 'dist/assets')
const editorAssetBundles = await Promise.all((await readdir(editorAssetsPath, { recursive: true })).filter((file) => file.endsWith('.js')).map((file) => readFile(path.join(editorAssetsPath, file), 'utf8')))
if (!editorAssetBundles.some((bundle) => bundle.includes('starter-bunker'))) {
  throw new Error('Production editor bundle must include repository levels for static-host read-only loading')
}

const gameHtmlPath = path.join(root, 'dist/index.html')
const gameHtml = await readFile(gameHtmlPath, 'utf8')
const gameScript = gameHtml.match(/<script\b[^>]*\bsrc="([^"]+)"/i)?.[1]
if (!gameScript) throw new Error('Production game entry script is missing')
const gameBundle = await readFile(path.resolve(path.dirname(gameHtmlPath), gameScript), 'utf8')
if (!gameBundle.includes('Редактор ARCHON') || !gameBundle.includes('/tools/studio.html') || !gameBundle.includes('archon:open-editor')) {
  throw new Error('Production main menu must launch the ARCHON studio')
}
const studioHtml = await readFile(path.join(root, 'dist/tools/studio.html'), 'utf8').catch(() => '')
if (!studioHtml.includes('<title>ARCHON · студия</title>')) throw new Error('Production build must emit the studio page')
if (!editorAssetBundles.some((bundle) => bundle.includes('/tools/level-editor.html'))) throw new Error('Studio must keep a way into the legacy level editor')
console.log('Production build includes the studio, the legacy editor page, bundled level data, and main-menu launcher')
