import type { SceneDocument } from '../engine/scene/types'

export const PLAY_CHANNEL = 'archon-studio-play'
export interface PlayStats { objects: number; batches: number; lamps: number; activeLights: number; bakes: number; bodies: number; errors: [string, string][]; logicErrors: readonly { owner: string | null; message: string }[] }
export type PlayMessage = { type: 'play'; document: SceneDocument } | { type: 'stop' }
export type PlayReport = { type: 'ready' } | { type: 'started'; ms: number; stats: PlayStats } | { type: 'stopped' } | { type: 'failed'; error: string }
