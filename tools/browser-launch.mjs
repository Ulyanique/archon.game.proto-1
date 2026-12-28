// Общий запуск headless Chromium для браузерных стендов редактора.
import puppeteer from 'puppeteer-core'
import chromium from '@sparticuz/chromium'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'

export async function launchQaBrowser({ width = 1600, height = 950, args = [], protocolTimeout = 180_000 } = {}) {
  const libs = join(tmpdir(), 'al2023', 'lib')
  if (!existsSync(join(libs, 'libnspr4.so'))) {
    const { inflate } = await import(new URL('./lambdafs.js', import.meta.resolve('@sparticuz/chromium')).href)
    await inflate(join(process.cwd(), 'node_modules/@sparticuz/chromium/bin/al2023.tar.br'))
  }
  process.env.LD_LIBRARY_PATH = [libs, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':')
  process.env.FONTCONFIG_PATH ??= join(tmpdir(), 'fonts')
  return puppeteer.launch({
    args: [...chromium.args, '--no-sandbox', '--disable-dev-shm-usage', '--disable-extensions', ...args],
    defaultViewport: { width, height, deviceScaleFactor: 1 },
    executablePath: await chromium.executablePath(),
    headless: true,
    protocolTimeout,
  })
}
