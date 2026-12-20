import { X } from '../ctx'
import type { LevelEnvironment } from './document'

/** Reapplies authored values after the normal atmosphere simulation updates its dynamic lighting. */
export function setLevelEnvironmentOverrides(environment?: LevelEnvironment): void {
  if (!environment) return
  const atmo = X.atmo
  if (environment.fogColor) atmo.fog.color.set(environment.fogColor)
  if (environment.fogDensity !== undefined) atmo.fog.density = environment.fogDensity
  if (environment.ambientColor) atmo.amb.color.set(environment.ambientColor)
  if (environment.ambientIntensity !== undefined) atmo.amb.intensity = environment.ambientIntensity
  if (environment.sunColor) atmo.sun.color.set(environment.sunColor)
  if (environment.sunIntensity !== undefined) atmo.sun.intensity = environment.sunIntensity
  if (environment.hemiColor) atmo.hemi.color.set(environment.hemiColor)
  if (environment.groundColor) atmo.hemi.groundColor.set(environment.groundColor)
  if (environment.hemiIntensity !== undefined) atmo.hemi.intensity = environment.hemiIntensity
  X.scene.fog = atmo.fog
}

/** Applies only explicit level-authored lighting overrides and restores the live world afterward. */
export function applyLevelEnvironment(environment?: LevelEnvironment): () => void {
  if (!environment) return () => {}
  const atmo = X.atmo
  const previous = {
    sceneFog: X.scene.fog,
    fogColor: atmo.fog.color.clone(),
    fogDensity: atmo.fog.density,
    ambientColor: atmo.amb.color.clone(),
    ambientIntensity: atmo.amb.intensity,
    sunColor: atmo.sun.color.clone(),
    sunIntensity: atmo.sun.intensity,
    hemiColor: atmo.hemi.color.clone(),
    groundColor: atmo.hemi.groundColor.clone(),
    hemiIntensity: atmo.hemi.intensity,
  }
  setLevelEnvironmentOverrides(environment)
  return () => {
    X.scene.fog = previous.sceneFog
    atmo.fog.color.copy(previous.fogColor)
    atmo.fog.density = previous.fogDensity
    atmo.amb.color.copy(previous.ambientColor)
    atmo.amb.intensity = previous.ambientIntensity
    atmo.sun.color.copy(previous.sunColor)
    atmo.sun.intensity = previous.sunIntensity
    atmo.hemi.color.copy(previous.hemiColor)
    atmo.hemi.groundColor.copy(previous.groundColor)
    atmo.hemi.intensity = previous.hemiIntensity
  }
}
