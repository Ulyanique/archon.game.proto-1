// Только для headless-стендов: эмуляция выдачи pointer lock, не код игры.
// Реальный браузер пользователя обязан сам выдать разрешение.
export async function capturePointerForQA(page) {
  await page.evaluate(() => {
    Object.defineProperty(document, 'pointerLockElement', { configurable: true, get: () => document.getElementById('game') })
    document.dispatchEvent(new Event('pointerlockchange'))
  })
}

// Очередь активаций чанков обслуживается в render только при ui=false.
// Стенды замораживают кадр через ui=true (ready=false), поэтому сливаем её
// вручную: иначе динамический контент чанка (NPC, двери, предметы) не
// появляется, и проверка падает на «пустом» мире.
export async function drainChunkActivations(page) {
  await page.evaluate(() => {
    const q = window.__archon.engine.chunkActivations
    for (let i = 0; i < 1000 && q.size > 0; i++) q.update(1000)
  })
}
