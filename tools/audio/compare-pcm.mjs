import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { gunzipSync } from 'node:zlib'
export const pcmPath = (dir, name) => join(dir, name.replaceAll(':', '-') + '.f32.gz')
export function comparePcm(report, before, baselineDir, out) {
  assert.deepEqual(Object.keys(report.samples), Object.keys(before.samples))
  report.comparison = []
  for (const [name, sample] of Object.entries(report.samples)) {
    const old = before.samples[name]
    assert.equal(sample.frames, old.frames)
    assert.equal(sample.sampleRate, old.sampleRate)
    assert.ok(Math.abs(sample.peak - old.peak) < 1e-6, name + ': peak')
    assert.ok(Math.abs(sample.rms - old.rms) < 1e-7, name + ': RMS')
    const cmp = { name, exact: sample.sha256 === old.sha256 }
    if (baselineDir && existsSync(pcmPath(baselineDir, name))) {
      const rawA = gunzipSync(readFileSync(pcmPath(baselineDir, name))),
        rawB = gunzipSync(readFileSync(pcmPath(out, name)))
      assert.equal(rawA.length, rawB.length)
      const a = new Float32Array(rawA.buffer, rawA.byteOffset, rawA.length / 4),
        b = new Float32Array(rawB.buffer, rawB.byteOffset, rawB.length / 4)
      let max = 0,
        energy = 0
      for (let i = 0; i < a.length; i++) {
        const delta = Math.abs(a[i] - b[i])
        max = Math.max(max, delta)
        energy += delta * delta
      }
      cmp.maxSampleDelta = max
      cmp.rmsSampleDelta = Math.sqrt(energy / a.length)
      assert.ok(max < 1e-6 && cmp.rmsSampleDelta < 1e-7, name + ': изменились PCM samples')
    }
    report.comparison.push(cmp)
  }
  report.exactMatches = report.comparison.filter((c) => c.exact).length
}
