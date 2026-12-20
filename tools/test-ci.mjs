// Последовательный прогон всех тестовых групп без остановки на первом падении (P2 §1.2 п.4).
// Использование:
//   node tools/test-ci.mjs                   — прогнать typecheck и все test:* из scripts.test
//   node tools/test-ci.mjs --skip-typecheck  — пропустить typecheck (если он уже прошёл отдельным шагом CI)
//   node tools/test-ci.mjs --selftest        — самопроверка продолжения после ошибки и сводной таблицы
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

export function parseTestChain(testScript, skipTypecheck = false) {
  const parts = testScript
    .split('&&')
    .map((s) => s.trim())
    .filter(Boolean)
  const steps = []
  for (const part of parts) {
    const m = /^npm run ([a-z0-9:-]+)$/i.exec(part)
    const name = m ? m[1] : part
    if (skipTypecheck && name === 'typecheck') continue
    steps.push({ name, cmd: part })
  }
  return steps
}

export function runSteps(steps, runner) {
  const summary = []
  for (let i = 0; i < steps.length; i++) {
    const step = steps[i]
    const t0 = performance.now()
    const res = runner(step, i, steps.length)
    const ms = Math.round(performance.now() - t0)
    summary.push({
      name: step.name,
      ok: res.status === 0,
      code: res.status ?? 1,
      ms,
      tail: res.tail ?? '',
    })
  }
  return summary
}

if (process.argv.includes('--selftest')) {
  const fakeSteps = [
    { name: 'first-fail', cmd: 'fail' },
    { name: 'second-pass', cmd: 'pass' },
    { name: 'third-fail', cmd: 'fail2' },
    { name: 'fourth-pass', cmd: 'pass2' },
  ]
  const seen = []
  const summary = runSteps(fakeSteps, (s) => {
    seen.push(s.name)
    return s.cmd.startsWith('fail') ? { status: 1, tail: 'err:' + s.name } : { status: 0, tail: '' }
  })
  if (seen.length !== 4 || summary.filter((x) => !x.ok).length !== 2 || summary.filter((x) => x.ok).length !== 2) {
    console.error('TEST-CI SELFTEST FAILED', { seen, summary })
    process.exit(1)
  }
  console.log('TEST-CI SELFTEST OK: все 4 шага выполнены без ранней остановки')
  process.exit(0)
}

const pkg = JSON.parse(readFileSync(resolve(process.cwd(), 'package.json'), 'utf8'))
const skipTypecheck = process.argv.includes('--skip-typecheck')
const steps = parseTestChain(pkg.scripts.test, skipTypecheck)

const summary = runSteps(steps, (step, idx, total) => {
  console.log(`\n─── [${idx + 1}/${total}] ${step.name} ───`)
  const proc = spawnSync(step.cmd, {
    shell: true,
    encoding: 'utf8',
    maxBuffer: 32 * 1024 * 1024,
  })
  if (proc.stdout) process.stdout.write(proc.stdout)
  if (proc.stderr) process.stderr.write(proc.stderr)
  const combined = ((proc.stdout ?? '') + '\n' + (proc.stderr ?? '')).trim()
  const tail = combined.split('\n').slice(-8).join('\n')
  return { status: proc.status ?? 1, tail }
})

const failed = summary.filter((s) => !s.ok)
const totalSec = (summary.reduce((acc, s) => acc + s.ms, 0) / 1000).toFixed(1)

console.log('\n════════════════ СВОДКА ТЕСТОВЫХ ГРУПП ARCHON ════════════════')
for (const row of summary) {
  const badge = row.ok ? ' OK ' : 'FAIL'
  const sec = (row.ms / 1000).toFixed(2).padStart(6, ' ')
  console.log(`[${badge}] ${sec} с  ${row.name}`)
}
console.log('──────────────────────────────────────────────────────────────')
console.log(`Итого: ${summary.length - failed.length}/${summary.length} успешно за ${totalSec} с`)

if (failed.length > 0) {
  console.error(`\nУпавшие группы (${failed.length}): ${failed.map((f) => f.name).join(', ')}`)
  process.exit(1)
}
