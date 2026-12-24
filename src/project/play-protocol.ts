import type { GraphTrace } from '../engine/logic/trace'
import type { SceneDocument } from '../engine/scene/types'

export const PLAY_CHANNEL = 'archon-studio-play'
export interface PlayStats { objects: number; batches: number; lamps: number; activeLights: number; bakes: number; bodies: number; errors: [string, string][]; logicErrors: readonly { owner: string | null; message: string }[] }
/** Что исполнила логика с прошлой посылки. */
export interface PlayTrace { graphs: GraphTrace[]; errors: readonly { owner: string | null; node?: string; message: string }[] }
export type PlayMessage = { type: 'play'; document: SceneDocument } | { type: 'stop' }
export type PlayReport = { type: 'ready' } | { type: 'started'; ms: number; stats: PlayStats } | ({ type: 'trace' } & PlayTrace) | { type: 'stopped' } | { type: 'failed'; error: string }
