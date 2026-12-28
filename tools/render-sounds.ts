// Просчитывает все звуки игры в WAV, чтобы их можно было послушать без игры.
// npm run render:sounds -- <папка>
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { SOUND_RECIPES } from '../src/engine/audio/bank/recipes'
import { RATE, seeded, type Wave } from '../src/engine/audio/synth/dsp'
import { hashStr } from '../src/engine/noise'

export function wav(wave: Wave) {
  const bytes = Buffer.alloc(44 + wave.length * 2)
  bytes.write('RIFF', 0); bytes.writeUInt32LE(36 + wave.length * 2, 4); bytes.write('WAVEfmt ', 8)
  bytes.writeUInt32LE(16, 16); bytes.writeUInt16LE(1, 20); bytes.writeUInt16LE(1, 22); bytes.writeUInt32LE(RATE, 24); bytes.writeUInt32LE(RATE * 2, 28); bytes.writeUInt16LE(2, 32); bytes.writeUInt16LE(16, 34)
  bytes.write('data', 36); bytes.writeUInt32LE(wave.length * 2, 40)
  wave.forEach((value, i) => bytes.writeInt16LE(Math.round(Math.max(-1, Math.min(1, value)) * 32767), 44 + i * 2))
  return bytes
}
const folder = process.argv[2] ?? 'preview/sounds'
mkdirSync(folder, { recursive: true })
let total = 0
for (const [key, { variants, make }] of SOUND_RECIPES) {
  const started = performance.now(), waves = Array.from({ length: variants }, (_, i) => make(seeded(hashStr(`${key}:${i}`)))), spent = performance.now() - started
  total += spent
  const [first] = waves as [Wave], mean = Math.sqrt(first.reduce((sum, value) => sum + value * value, 0) / first.length)
  let crossings = 0
  for (let i = 1; i < first.length; i++) if (first[i]! >= 0 !== first[i - 1]! >= 0) crossings++
  waves.forEach((wave, i) => writeFileSync(join(folder, `${key.replace(':', '-')}-${i + 1}.wav`), wav(wave)))
  console.log(`${key.padEnd(16)} ${(first.length / RATE).toFixed(2)} с  средняя громкость ${mean.toFixed(3)}  тембр ~${Math.round((crossings / first.length) * RATE / 2)} Гц  просчёт ${(spent / variants).toFixed(1)} мс`)
}
console.log(`Всего ${(total / 1000).toFixed(2)} с`)
