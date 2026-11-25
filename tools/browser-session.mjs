// Только для headless-стендов: эмуляция выдачи pointer lock, не код игры.
// Реальный браузер пользователя обязан сам выдать разрешение.
export async function capturePointerForQA(page) {
  await page.evaluate(() => {
    Object.defineProperty(document, 'pointerLockElement', { configurable: true, get: () => document.getElementById('game') })
    document.dispatchEvent(new Event('pointerlockchange'))
  })
}
