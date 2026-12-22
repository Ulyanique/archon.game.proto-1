// Платформа, сейвы, Service Worker, упаковка и CI-раннер (P2 §1.2 п.4, §5–§8).
import './stubs'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import vm from 'node:vm'
import ts from 'typescript'
import { deleteSave, listSaves, readSave, writeSave } from '../src/engine/saves'
import { fnv } from '../src/engine/saves/checksum'
import { rawGet, rawPut, resetDbConnection, SaveQuotaError } from '../src/engine/saves/storage'

// ───────────────────────── 1. IndexedDB: одно соединение, _bak, deleteSave и QuotaExceededError ─────────────────────────
{
  const g = globalThis as any
  const prevIdb = g.indexedDB
  const prevLs = g.localStorage

  let openCalls = 0
  let failAllQuotas = false
  let failIfBackupPresent = false
  let abortWrites = false
  const idbStore = new Map<string, any>()
  let lastDb: any = null

  const lsMap = new Map<string, string>()
  g.localStorage = {
    getItem: (k: string) => lsMap.get(k) ?? null,
    setItem: (k: string, v: string) => {
      if (failAllQuotas) {
        const err: any = new Error('QuotaExceededError')
        err.name = 'QuotaExceededError'
        throw err
      }
      lsMap.set(k, v)
    },
    removeItem: (k: string) => lsMap.delete(k),
  }

  g.indexedDB = {
    open(_name: string, _ver: number) {
      openCalls++
      const req: any = { result: null, error: null, onupgradeneeded: null, onsuccess: null, onerror: null, onblocked: null }
      queueMicrotask(() => {
        const db: any = {
          objectStoreNames: { contains: () => true },
          createObjectStore: () => {},
          onversionchange: null,
          onclose: null,
          close() {},
          transaction(_st: string, _mode?: string) {
            const tx: any = { oncomplete: null, onerror: null, onabort: null, error: null }
            let wrote = false
            tx.objectStore = () => ({
              get(key: string) {
                const q: any = { result: undefined, onsuccess: null, onerror: null }
                queueMicrotask(() => {
                  q.result = idbStore.get(key)
                  q.onsuccess?.()
                  if (!wrote) tx.oncomplete?.()
                })
                return q
              },
              put(rec: any) {
                wrote = true
                queueMicrotask(() => {
                  if (abortWrites) {
                    const err: any = new Error('Injected IndexedDB transaction abort')
                    err.name = 'AbortError'
                    tx.error = err
                    tx.onabort?.()
                    return
                  }
                  if (failAllQuotas || (failIfBackupPresent && idbStore.has(rec.slot + '_bak'))) {
                    const err: any = new Error('QuotaExceededError')
                    err.name = 'QuotaExceededError'
                    tx.error = err
                    tx.onerror?.()
                    return
                  }
                  idbStore.set(rec.slot, structuredClone(rec))
                  tx.oncomplete?.()
                })
              },
              delete(key: string) {
                queueMicrotask(() => {
                  idbStore.delete(key)
                  tx.oncomplete?.()
                })
              },
            })
            return tx
          },
        }
        lastDb = db
        req.result = db
        req.onsuccess?.()
      })
      return req
    },
  }

  try {
    resetDbConnection()
    await writeSave('slot1', { character: { level: 2 }, hp: 90 }, 'Первая запись')
    await writeSave('slot1', { character: { level: 3 }, hp: 100 }, 'Вторая запись')
    assert.equal(openCalls, 1, 'Соединение IndexedDB должно открываться один раз и переиспользоваться')

    // Резервная копия создана, но не дублируется в listSaves()
    assert.ok(await rawGet('slot1_bak'), 'Автоматическая резервная копия slot1_bak должна существовать')
    const listed = await listSaves()
    assert.deepEqual(
      listed.map((s) => s.slot),
      ['slot1'],
      'listSaves() не должен дублировать служебные _bak слоты',
    )

    // Освобождение старого _bak при нехватке квоты под основную запись
    failIfBackupPresent = true
    await writeSave('slot1', { character: { level: 4 }, hp: 110 }, 'Третья запись впритык к квоте')
    failIfBackupPresent = false
    const loaded = await readSave('slot1')
    assert.equal(loaded?.data.character.level, 4, 'При дефиците места старый _bak очищается ради свежего сохранения')

    // deleteSave удаляет и основной слот, и _bak (не воскрешает удалённый сейв!)
    await writeSave('slot1', { character: { level: 5 }, hp: 115 }, 'Четвёртая запись')
    assert.ok(await rawGet('slot1_bak'))
    await deleteSave('slot1')
    assert.equal(await readSave('slot1'), null, 'После deleteSave резервная копия _bak тоже удалена')
    assert.equal(openCalls, 1, 'Все операции прошли на одном открытом соединении')

    // Закрытие соединения браузером приводит к прозрачному переоткрытию
    lastDb.onclose?.()
    await writeSave('auto', { character: { level: 1 }, hp: 80 }, 'Авто')
    assert.equal(openCalls, 2, 'После onclose соединение прозрачно переоткрывается')

    // Прерывание IDB-транзакции должно переключить запись на localStorage, а чтение — увидеть свежий fallback.
    const realNow = Date.now
    let stamp = realNow()
    Date.now = () => ++stamp
    try {
      await writeSave('recovery', { character: { level: 2 }, hp: 41 }, 'До сбоя транзакции')
      abortWrites = true
      await writeSave('recovery', { character: { level: 3 }, hp: 99 }, 'После аварийного abort')
    } finally {
      abortWrites = false
      Date.now = realNow
    }
    const recoveredAfterAbort = await readSave('recovery')
    assert.equal(recoveredAfterAbort?.data.hp, 99, 'новая localStorage-запись должна побеждать устаревшую IDB primary после abort')
    const corruptFallback = JSON.parse(lsMap.get('archon.save.recovery')!)
    corruptFallback.sum = 'corrupted-fallback'
    lsMap.set('archon.save.recovery', JSON.stringify(corruptFallback))
    assert.equal((await readSave('recovery'))?.data.hp, 41, 'повреждённый localStorage fallback не должен затмить целую IDB запись')

    // Более старое и timestamp-colliding IDB writes cannot replace the intact current record.
    const raceRecord = (ts: number, hp: number, label: string) => {
      const json = JSON.stringify({ v: 2, character: { level: 1 }, hp })
      return { slot: 'race', json, sum: fnv(json), ts, label, level: 1 }
    }
    await rawPut(raceRecord(20_000, 200, 'fresh writer'))
    await rawPut(raceRecord(10_000, 100, 'delayed stale writer'))
    await rawPut(raceRecord(20_000, 300, 'same timestamp writer'))
    const raceWinner = await rawGet('race')
    assert.equal(JSON.parse(raceWinner.json).hp, 200, 'older/equal timestamp writes must not replace the first intact IDB checkpoint')

    // A fresh tab or a rolled-back system clock must still advance beyond the persisted slot timestamp.
    const clockSlot = 'clock-rollback'
    const clockFuture = Date.now() + 60 * 60 * 1000
    const clockJson = JSON.stringify({ v: 2, character: { level: 1 }, hp: 400 })
    await rawPut({ slot: clockSlot, json: clockJson, sum: fnv(clockJson), ts: clockFuture, label: 'future checkpoint', level: 1 })
    const currentNow = Date.now
    Date.now = () => 10
    try {
      await writeSave(clockSlot, { character: { level: 2 }, hp: 401 }, 'save after system clock rollback')
    } finally {
      Date.now = currentNow
    }
    const clockWinner = await rawGet(clockSlot)
    assert.equal(JSON.parse(clockWinner.json).hp, 401, 'writeSave should not silently retain old data after a clock rollback')
    assert.ok(clockWinner.ts > clockFuture, 'new save timestamp should advance beyond the persisted checkpoint')
    await deleteSave(clockSlot)

    // With IDB absent, simultaneous same-tab saves use monotonic timestamps and retain the newest localStorage record.
    const idb = g.indexedDB
    const previousNow = Date.now
    const sameNow = Date.now()
    g.indexedDB = undefined
    resetDbConnection()
    Date.now = () => sameNow
    let fallbackOnlyHp: number | undefined
    try {
      await Promise.all([
        writeSave('fallback-race', { character: { level: 2 }, hp: 301 }, 'local fallback writer A'),
        writeSave('fallback-race', { character: { level: 3 }, hp: 302 }, 'local fallback writer B'),
      ])
      fallbackOnlyHp = (await readSave('fallback-race'))?.data.hp
    } finally {
      Date.now = previousNow
      await deleteSave('fallback-race')
      g.indexedDB = idb
      resetDbConnection()
    }
    assert.equal(fallbackOnlyHp, 302, 'monotonic timestamps should retain the newest fallback-only write')
    assert.equal(await readSave('fallback-race'), null, 'fallback-only QA slot should be cleaned up')

    // Полное исчерпание квоты выбрасывает SaveQuotaError, а не проглатывается молча
    failAllQuotas = true
    await assert.rejects(
      () => writeSave('slot2', { character: { level: 6 }, hp: 120 }, 'Переполнение'),
      (err: unknown) => err instanceof SaveQuotaError,
      'Переполнение квоты должно выбрасывать SaveQuotaError',
    )
  } finally {
    resetDbConnection()
    g.indexedDB = prevIdb
    g.localStorage = prevLs
  }
  console.log('ok   сейвы: переиспользование соединения IDB, очистка _bak, deleteSave и SaveQuotaError')
}

// ───────────────────────── 2. Service Worker: стратегии кэша, фильтрация и SKIP_WAITING ─────────────────────────
{
  const swCode = readFileSync('public/sw.js', 'utf8').replace('__ARCHON_SW_VERSION__', 'testbuild01')
  const listeners: Record<string, Array<(e: any) => void>> = {}
  const cacheMap = new Map<string, Map<string, any>>()
  cacheMap.set('archon-v1', new Map([['https://archon.local/old.js', { status: 200, body: 'old' }]]))

  let skipWaitingCalls = 0
  let claimed = false
  let networkOnline = true
  let fetchCount = 0

  const cachesMock = {
    async open(name: string) {
      if (!cacheMap.has(name)) cacheMap.set(name, new Map())
      const bucket = cacheMap.get(name)!
      return {
        async addAll(urls: string[]) {
          for (const u of urls) {
            const abs = new URL(u, 'https://archon.local/').href
            bucket.set(abs, { status: 200, type: 'basic', body: 'precached:' + u, clone() { return this } })
          }
        },
        async match(reqOrUrl: any) {
          const key = typeof reqOrUrl === 'string' ? new URL(reqOrUrl, 'https://archon.local/').href : reqOrUrl.url
          return bucket.get(key)
        },
        async put(req: any, res: any) {
          bucket.set(req.url, res)
        },
      }
    },
    async keys() {
      return [...cacheMap.keys()]
    },
    async delete(name: string) {
      return cacheMap.delete(name)
    },
  }

  const selfMock: any = {
    location: new URL('https://archon.local/sw.js'),
    skipWaiting: async () => {
      skipWaitingCalls++
    },
    clients: {
      matchAll: async () => [{ id: 'tab-1' }], // уже открытая вкладка: install не должен форсировать skipWaiting
      claim: async () => {
        claimed = true
      },
    },
    addEventListener(type: string, fn: (e: any) => void) {
      ;(listeners[type] ??= []).push(fn)
    },
  }

  const fetchMock = async (req: any) => {
    fetchCount++
    if (!networkOnline) throw new Error('offline')
    return {
      status: 200,
      type: 'basic',
      body: `net:${req.url}#${fetchCount}`,
      clone() {
        return { ...this }
      },
    }
  }

  vm.runInNewContext(swCode, { self: selfMock, caches: cachesMock, fetch: fetchMock, URL })

  // Install поверх контролируемой вкладки не вызывает skipWaiting до команды SKIP_WAITING
  let installDone: Promise<unknown> | null = null
  listeners.install[0]({ waitUntil: (p: Promise<unknown>) => (installDone = p) })
  await installDone
  assert.equal(skipWaitingCalls, 0, 'При живой вкладке install ждёт явного SKIP_WAITING')

  listeners.message[0]({ data: { type: 'SKIP_WAITING' } })
  assert.equal(skipWaitingCalls, 1, 'Сообщение SKIP_WAITING активирует новый воркер')

  // Activate удаляет устаревший кэш archon-v1 и сохраняет archon-testbuild01
  let activateDone: Promise<unknown> | null = null
  listeners.activate[0]({ waitUntil: (p: Promise<unknown>) => (activateDone = p) })
  await activateDone
  assert.equal(cacheMap.has('archon-v1'), false, 'Старый кэш archon-v1 должен удаляться при activate')
  assert.equal(cacheMap.has('archon-testbuild01'), true, 'Актуальный кэш сборки остаётся')
  assert.equal(claimed, true)

  const dispatchFetch = async (req: { url: string; method?: string; mode?: string }): Promise<any> => {
    let responded: Promise<any> | undefined
    listeners.fetch[0]({
      request: { method: 'GET', mode: 'cors', ...req },
      respondWith: (p: Promise<any>) => {
        responded = p
      },
    })
    return responded ? await responded : null
  }

  // Белый список: POST, сторонний домен и /api/* игнорируются
  assert.equal(await dispatchFetch({ url: 'https://archon.local/assets/a.js', method: 'POST' }), null)
  assert.equal(await dispatchFetch({ url: 'https://analytics.example/hit.js' }), null)
  assert.equal(await dispatchFetch({ url: 'https://archon.local/api/telemetry' }), null)

  // Cache-first для /assets/*
  const c0 = fetchCount
  const asset1 = await dispatchFetch({ url: 'https://archon.local/assets/engine-1234.js' })
  assert.ok(asset1)
  assert.equal(fetchCount, c0 + 1)
  const asset2 = await dispatchFetch({ url: 'https://archon.local/assets/engine-1234.js' })
  assert.ok(asset2)
  assert.equal(fetchCount, c0 + 1, 'Повторный запрос хешированного чанка /assets/* обслуживается из кэша без сети')
  assert.equal(asset1.body, asset2.body)

  // Network-first для index.html с офлайн-откатом к свежему кэшу
  const htmlOnline = await dispatchFetch({ url: 'https://archon.local/index.html', mode: 'navigate' })
  assert.ok(htmlOnline)
  assert.ok(String(htmlOnline.body).startsWith('net:https://archon.local/index.html'))
  networkOnline = false
  const htmlOffline = await dispatchFetch({ url: 'https://archon.local/index.html', mode: 'navigate' })
  assert.ok(htmlOffline)
  assert.equal(htmlOffline.body, htmlOnline.body, 'В офлайне навигация отдаёт последний сохранённый свежий HTML')
  console.log('ok   service worker: версионный кэш, фильтрация путей, network-first HTML, cache-first /assets/ и SKIP_WAITING')
}

// ───────────────────────── 3. Манифест, PNG-иконки, HTML-метаданные, конфиги и test:ci ─────────────────────────
{
  const pkg = JSON.parse(readFileSync('package.json', 'utf8'))
  assert.equal(pkg.name, 'archon')
  assert.equal(pkg.engines?.node, '>=22')
  assert.equal(readFileSync('.nvmrc', 'utf8').trim(), '22')

  const tsconfig = ts.readConfigFile('tsconfig.json', ts.sys.readFile).config
  assert.equal(tsconfig.compilerOptions.target, 'ES2022', 'tsconfig target синхронизирован с vite build.target')

  const html = readFileSync('index.html', 'utf8')
  assert.match(html, /<meta\s+name="description"/i)
  assert.match(html, /property="og:title"/i)
  assert.match(html, /property="og:image"\s+content="\.\/icon-512\.png"/i)
  assert.match(html, /rel="apple-touch-icon"\s+href="\.\/icon-192\.png"/i)

  const manifest = JSON.parse(readFileSync('public/manifest.webmanifest', 'utf8'))
  const sizes = manifest.icons.map((i: any) => i.sizes)
  assert.ok(sizes.includes('192x192') && sizes.includes('512x512') && sizes.includes('any'))

  const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
  for (const [file, dim] of [
    ['public/icon-192.png', 192],
    ['public/icon-512.png', 512],
  ] as const) {
    assert.ok(existsSync(file), `Отсутствует ${file}`)
    const buf = readFileSync(file)
    assert.deepEqual(buf.subarray(0, 8), pngMagic, `${file}: неверная сигнатура PNG`)
    assert.equal(buf.toString('ascii', 12, 16), 'IHDR')
    assert.equal(buf.readUInt32BE(16), dim)
    assert.equal(buf.readUInt32BE(20), dim)
  }

  // Самопроверка раннера test:ci без раннего выхода
  const selftest = spawnSync(process.execPath, ['tools/test-ci.mjs', '--selftest'], { encoding: 'utf8' })
  assert.equal(selftest.status, 0, selftest.stderr || selftest.stdout)
  console.log('ok   упаковка, манифест, PNG 192/512, мета-теги, синхронизация ES2022/Node 22 и test:ci --selftest')
}

console.log('P2 PLATFORM OK: сейвы, service worker, упаковка и CI-раннер проверены')
