import { sceneProblem } from '../engine/scene/validate'
import type { SceneDocument } from '../engine/scene/types'
import { database } from './database'
import { DEFAULT_PROJECT, projectProblem, type ProjectDocument } from './types'

const API = typeof window !== 'undefined' ? new URL('./__studio/api/', window.location.href).href : '/__studio/api/'
const bundle = () => import('./bundled').then((module) => module.bundled)
export type StorageMode = 'repository' | 'browser'
export interface Draft { document: SceneDocument; savedAt: number }

async function request(path: string, init?: RequestInit): Promise<Response> {
  const response = await fetch(API + path, { ...init, headers: { 'x-archon-studio': '1', ...init?.headers } })
  if (response.ok || response.status === 404) return response
  const detail = await response.json().catch(() => null) as { error?: string } | null
  throw new Error(detail?.error ?? `Хранилище ответило ${response.status}`)
}
const checked = (value: unknown): SceneDocument => { const problem = sceneProblem(value); if (problem) throw new Error(`Сцену нельзя открыть: ${problem}`); return value as SceneDocument }

/**
 * Единая точка доступа к проекту. В dev-сервере источник истины — файлы репозитория,
 * в статической сборке — IndexedDB поверх сцен из бандла. Черновики всегда локальные.
 */
class ProjectStorage {
  private detected: Promise<StorageMode> | null = null
  mode(): Promise<StorageMode> {
    this.detected ??= fetch(`${API}status`).then(async (response) => (response.ok && (await response.json() as { ok?: boolean }).ok ? 'repository' as const : 'browser' as const)).catch(() => 'browser' as const)
    return this.detected
  }
  private async repository() { return (await this.mode()) === 'repository' }

  async scenes(): Promise<{ id: string; name: string }[]> {
    if (await this.repository()) return (await (await request('scenes')).json() as { scenes: { id: string; name: string }[] }).scenes
    const own = await database.keys('scenes').catch(() => [])
    const ids = [...new Set([...own, ...(await bundle()).scenes()])]
    const names = await Promise.all(ids.map((id) => this.scene(id).then((document) => document?.name, () => undefined)))
    return ids.map((id, index) => ({ id, name: names[index] ?? id })).sort((a, b) => a.name.localeCompare(b.name, 'ru'))
  }
  async scene(id: string): Promise<SceneDocument | null> {
    if (await this.repository()) { const response = await request(`scene?id=${encodeURIComponent(id)}`); return response.status === 404 ? null : checked(await response.json()) }
    const value = await database.get('scenes', id).catch(() => undefined) ?? await (await bundle()).scene(id)
    return value ? checked(value) : null
  }
  async saveScene(document: SceneDocument) {
    checked(document)
    if (await this.repository()) await request('scene', { method: 'POST', body: JSON.stringify(document) })
    else await database.put('scenes', document.id, document)
  }
  async removeScene(id: string) {
    if (await this.repository()) await request(`scene?id=${encodeURIComponent(id)}`, { method: 'DELETE' })
    else await database.remove('scenes', id)
    await this.discardDraft(id)
  }

  draft = (id: string) => database.get<Draft>('drafts', id).then((value) => (value && !sceneProblem(value.document) ? value : null)).catch(() => null)
  saveDraft = (document: SceneDocument) => database.put('drafts', document.id, { document, savedAt: Date.now() } satisfies Draft)
  discardDraft = (id: string) => database.remove('drafts', id).catch(() => undefined)

  async asset(id: string): Promise<ArrayBuffer> {
    if (await this.repository()) { const response = await request(`asset?id=${encodeURIComponent(id)}`); if (response.status !== 404) return response.arrayBuffer() }
    const bytes = await database.get<ArrayBuffer>('assets', id).catch(() => undefined) ?? await (await bundle()).asset(id)
    if (!bytes) throw new Error(`Файл модели «${id}» не найден`)
    return bytes
  }
  async saveAsset(id: string, bytes: ArrayBuffer) {
    if (await this.repository()) await request(`asset?id=${encodeURIComponent(id)}`, { method: 'POST', body: bytes, headers: { 'Content-Type': 'model/gltf-binary' } })
    else await database.put('assets', id, bytes)
  }

  async project(): Promise<ProjectDocument> {
    let value: unknown = null
    if (await this.repository()) { const response = await request('project'); value = response.status === 404 ? null : await response.json() }
    else value = await database.get('project', 'main').catch(() => undefined) ?? await (await bundle()).project()
    if (value && projectProblem(value)) { console.warn('[project]', projectProblem(value)); value = null }
    return (value as ProjectDocument | null) ?? DEFAULT_PROJECT
  }
  async saveProject(project: ProjectDocument) {
    const problem = projectProblem(project)
    if (problem) throw new Error(problem)
    if (await this.repository()) await request('project', { method: 'POST', body: JSON.stringify(project) })
    else await database.put('project', 'main', project)
  }
}
export const projectStorage = new ProjectStorage()
