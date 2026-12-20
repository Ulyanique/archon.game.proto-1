import { capturePointerForQA, drainChunkActivations } from './browser-session.mjs'
// Живые занятия: настоящий fixedStep и Rapier, без установки позиций NPC.
// node tools/routines-qa.mjs [outDir]
import puppeteer from 'puppeteer-core'
import chromium from '@sparticuz/chromium'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'

const out = resolve(process.argv[2] ?? 'preview/routines')
const scenes = [
  {id:'market-work', npc:'oskar', action:'sort', max:60, eye:[-11,1.7,20.8], target:[-14,1.25,16.3]},
  {id:'tim-carry', npc:'tim', action:'carry', max:90, offset:[3,1.7,3]},
  {id:'clinic-notes', npc:'ivonne', action:'inspect', max:120, offset:[2.2,1.7,1]},
  {id:'clinic-wait', npc:'ruth', action:'wait', max:120, eye:[19,1.7,5], target:[14.7,1.1,10.5]},
]
mkdirSync(out, { recursive: true })
const libDir = join(tmpdir(), 'al2023', 'lib')
if (!existsSync(join(libDir, 'libnspr4.so'))) {
  const { inflate } = await import(new URL('./lambdafs.js', import.meta.resolve('@sparticuz/chromium')).href)
  await inflate(join(process.cwd(), 'node_modules/@sparticuz/chromium/bin/al2023.tar.br'))
}
process.env.LD_LIBRARY_PATH = [libDir, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':')
process.env.FONTCONFIG_PATH ??= join(tmpdir(), 'fonts')
const browser = await puppeteer.launch({
  args: [...chromium.args, '--no-sandbox', '--disable-dev-shm-usage', '--disable-extensions', '--js-flags=--max-old-space-size=768', '--renderer-process-limit=1'],
  defaultViewport: { width: 1024, height: 640, deviceScaleFactor: 1 },
  executablePath: await chromium.executablePath(), headless: true, protocolTimeout: 600_000,
})
const results = []
try {
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
  await page.goto(process.env.SHOT_URL ?? 'http://127.0.0.1:4173/', { waitUntil: 'networkidle2', timeout: 120_000 })
  await page.waitForFunction(() => !!window.__archon?.engine?.ready, { timeout: 120_000 })
  const click = (label) => page.evaluate((l) => {
    const b = [...document.querySelectorAll('button')].find((b) => b.textContent?.includes(l))
    if (!b) throw new Error(`Нет кнопки ${l}`)
    b.click()
  }, label)
  await click('Новая игра')
  await page.waitForSelector('#create-tab-3')
  await page.click('#create-tab-3')
  await page.waitForFunction(() => [...document.querySelectorAll('button')].some((b) => b.textContent?.includes('Войти в мир')))
  await click('Войти в мир')
  await capturePointerForQA(page)
  // Вступление относится к первому входу, а не к сравнению освещения помещений.
  await page.addStyleTag({ content: '.intro-gate { display: none !important; }' })
  await page.evaluate(() => {
    // Кадры ставятся вручную: AI, ход часов и автоадаптация не меняют сравнение.
    window.__archon.engine.ready = false
  })
  await page.evaluate(()=>{
    const {X,G}=window.__archon
    X.world.clearAll();X.world.viewR=2;X.world.warm(0,0,1)
    G().time=9.5;G().flags.power=.35;X.now=0
  })
  await drainChunkActivations(page)
  for(const scene of scenes){
    const info=await page.evaluate(s=>{
      const {X,G,engine}=window.__archon, p=X.player
      p.pos.set(0,1,40);p.prev.copy(p.pos);p.vel.set(0,0,0);p.body.setTranslation(p.pos,true)
      const actor=X.actors.find(a=>a.npcId===s.npc)
      if(!actor)throw new Error('Нет NPC '+s.npc)
      const start=actor.pos.toArray()
      let matched=false,frames=0
      for(;frames<s.max*60;frames++){
        engine.fixedStep(1/60)
        const r=actor.routine
        if(r && (s.action==='carry' ? r.carrying&&actor.speedNow>.4 : r.action===s.action) && (s.npc!=='ruth'||actor.pos.x>10)) { matched=true;break }
      }
      if(!matched)throw new Error('Занятие не наступило: '+s.id+' '+actor.routine?.phase)
      const eye=s.eye??actor.pos.toArray().map((v,i)=>v+s.offset[i]), target=s.target??[actor.pos.x,actor.pos.y+1.1,actor.pos.z]
      p.pos.set(eye[0],eye[1]-.7,eye[2]);p.prev.copy(p.pos);p.body.setTranslation(p.pos,true);p.vel.set(0,0,0);p.swap=0;p.moving=false
      const dx=target[0]-eye[0],dy=target[1]-eye[1],dz=target[2]-eye[2]
      p.yaw=Math.atan2(-dx,-dz);p.pitch=Math.atan2(dy,Math.hypot(dx,dz))
      engine.eyeY=.7;engine.combat=false;engine.lightT=0
      engine.render(1,.2,true)
      return {id:s.id,simTime:X.now,frames,start,position:actor.pos.toArray(),phase:actor.routine?.phase,index:actor.routine?.index,carrying:actor.routine?.carrying,
        cargoVisible:actor.group.getObjectByName('routine-cargo')?.visible??false,
        clipboardVisible:actor.group.getObjectByName('routine-clipboard')?.visible??false,
        actors:X.actors.filter(a=>a.routine).map(a=>({npc:a.npcId,pos:a.pos.toArray(),phase:a.routine.phase,action:a.routine.action,index:a.routine.index}))}
    },scene)
    if(scene.action==='carry'&&!info.cargoVisible)throw new Error('Груз не виден')
    if(scene.action==='inspect'&&!info.clipboardVisible)throw new Error('Планшет не виден')
    await page.screenshot({path:join(out,scene.id+'.png')})
    results.push(info)
    writeFileSync(join(out,'report.json'),JSON.stringify({errors,scenes:results},null,2)+'\n')
    console.log(scene.id,JSON.stringify(info))
    if(errors.length)throw new Error(errors.join('\n'))
  }
} finally {await browser.close()}
