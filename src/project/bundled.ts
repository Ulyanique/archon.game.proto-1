/// <reference types="vite/client" />
/** Сцены и модели, попавшие в сборку: статический сайт открывает их без сервера. */
const hasGlob = typeof import.meta.glob === 'function'
const scenes: Record<string, () => Promise<{ default: unknown }>> = hasGlob ? import.meta.glob<{ default: unknown }>('../../levels/scenes/*.json') : {}
const assets: Record<string, () => Promise<string>> = hasGlob ? import.meta.glob<string>('../../assets/studio/*.glb', { query: '?url', import: 'default' }) : {}
const projects: Record<string, () => Promise<{ default: unknown }>> = hasGlob ? import.meta.glob<{ default: unknown }>('../../levels/project.json') : {}
const nameOf = (path: string) => path.split('/').pop()!.replace(/\.(json|glb)$/, '')
const find = <T,>(items: Record<string, () => Promise<T>>, id: string) => Object.entries(items).find(([path]) => nameOf(path) === id)?.[1]

export const bundled = {
  scenes: () => Object.keys(scenes).map(nameOf),
  scene: async (id: string) => (await find(scenes, id)?.())?.default ?? null,
  asset: async (id: string) => { const url = await find(assets, id)?.(); return url ? (await fetch(url)).arrayBuffer() : null },
  project: async () => (await Object.values(projects)[0]?.())?.default ?? null,
}
