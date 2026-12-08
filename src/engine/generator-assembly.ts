// Типовой открытый дизель-генератор на салазках. Масштаб — метры, панель с +Z.
// Конструктивная интерпретация, не модель конкретного производителя.
import * as THREE from 'three'
import { Parts, label, batchStaticAssembly } from './assemblies'
import { finishMaterial } from './finishes'
import { wearPatch } from './weathering'
import { mat } from './materials'

const steel=new THREE.MeshStandardMaterial({color:'#7b8580',metalness:.7,roughness:.48})
const iron=new THREE.MeshStandardMaterial({color:'#383e3b',metalness:.45,roughness:.78})
const amber=new THREE.MeshStandardMaterial({color:'#d7bd72',emissive:'#b18432',emissiveIntensity:.65})
export function generatorAssembly(){
  const p=new Parts(), coating=finishMaterial('paintedSteel','#ac8749'), green=finishMaterial('paintedSteel','#6a7d69')
  // Салазки, поперечины и резиновые виброопоры вместо монолитного нижнего ящика.
  for(const z of [-.6,.6]){
    p.box('skid-rail',iron,[2.65,.16,.14],[0,.14,z])
    for(const x of [-1.1,1.1])p.box('mounting-foot',steel,[.25,.04,.3],[x,.045,z])
  }
  for(const x of [-1.06,0,1.06])p.box('skid-crossmember',iron,[.12,.13,1.28],[x,.2,0])
  p.round('belly-fuel-tank',coating,[1.45,.22,.95],[-.38,.33,0])
  p.cylinder('fuel-filler',steel,.065,.05,[-.85,.47,.42])
  for(const x of [-.82,.35])for(const z of [-.36,.36]){
    p.cylinder('rubber-isolator',mat('rubber'),.07,.12,[x,.49,z])
    p.cylinder('isolator-bolt',steel,.018,.16,[x,.52,z])
  }
  // Картер и ряд цилиндров, отдельная головка, трубки впрыска и выпускной коллектор.
  p.round('engine-crankcase',green,[1.1,.43,.68],[-.35,.76,0])
  for(let i=0;i<4;i++){
    const x=-.77+i*.27
    p.round('cylinder-head',iron,[.22,.27,.58],[x,1.1,0])
    p.box('rocker-cover',green,[.23,.075,.57],[x,1.26,0])
    p.beam('injector-line',steel,[x,.89,.39],[x,1.28,.22],.009)
    p.beam('exhaust-runner',iron,[x,1.15,-.29],[x,1.25,-.42],.035)
  }
  p.beam('exhaust-manifold',iron,[-.85,1.25,-.42],[.13,1.25,-.42],.055)
  p.beam('exhaust-riser',iron,[-.5,1.25,-.42],[-.5,1.68,-.42],.045)
  p.cylinder('silencer',steel,.13,.55,[-.5,1.79,-.42])
  p.beam('tailpipe',iron,[-.5,2.05,-.42],[-.5,2.19,-.42],.043)
  p.cylinder('exhaust-collar',iron,.058,.08,[-.5,2.19,-.42])
  p.beam('air-intake',iron,[-.3,1.17,.19],[-.3,1.47,.19],.045)
  p.cylinder('air-cleaner',iron,.12,.18,[-.3,1.5,.19]);p.cylinder('air-cleaner-lid',steel,.13,.025,[-.3,1.6,.19])
  // Генераторная головка с продольными рёбрами и решёткой торца.
  p.cylinder('alternator-housing',green,.3,.72,[.76,.83,0],[0,0,Math.PI/2])
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4
    p.box('alternator-fin',iron,[.64,.03,.035],[.76,.83+Math.cos(a)*.29,Math.sin(a)*.29],[a,0,0])
  }
  p.cylinder('alternator-end',iron,.29,.035,[1.14,.83,0],[0,0,Math.PI/2])
  for(let j=-3;j<=3;j++)p.beam('alternator-guard',steel,[1.165,.83+j*.065,-.16],[1.165,.83+j*.065,.16],.006)
  // Радиатор на противоположном торце, сердцевина, жалюзи и верхний патрубок.
  p.box('radiator-core',iron,[.15,.86,.92],[-1.1,.94,0])
  for(let i=0;i<13;i++)p.box('radiator-louvre',steel,[.025,.025,.87],[-1.19,.57+i*.06,0],[0,0,-.18])
  for(const z of [-.49,.49])p.box('radiator-frame',coating,[.2,.94,.055],[-1.1,.94,z])
  p.box('radiator-top',coating,[.22,.07,1.02],[-1.1,1.44,0])
  p.beam('coolant-hose',mat('rubber'),[-.99,1.36,.2],[-.8,1.25,.2],.04)
  // Рабочая сторона: щит, шкалы, ключ, автомат, розетки и выходной кабель.
  p.beam('control-stand',iron,[.55,.32,.57],[.55,1.13,.57],.025)
  p.round('control-cabinet',coating,[.7,.48,.13],[.55,1.23,.59])
  p.box('generator-nameplate',label('ТГ-9 / 35 кВА'),[.58,.1,.006],[.55,1.39,.663])
  for(const x of [.38,.68]){
    p.cylinder('meter-bezel',steel,.07,.018,[x,1.24,.669],[Math.PI/2,0,0])
    p.cylinder('meter-face',finishMaterial('paintedSteel','#c4c5ad'),.059,.004,[x,1.24,.681],[Math.PI/2,0,0])
    p.box('meter-needle',iron,[.044,.004,.002],[x+.012,1.25,.685],[0,0,.55])
  }
  p.cylinder('starter-key',steel,.018,.018,[.3,1.09,.681],[Math.PI/2,0,0])
  p.box('breaker-toggle',iron,[.025,.07,.025],[.53,1.1,.682])
  const light=p.box('generator-ready',amber,[.047,.024,.009],[.78,1.1,.682])
  for(const x of [.38,.64]){
    p.cylinder('output-socket',iron,.044,.035,[x,.65,.62],[Math.PI/2,0,0])
    p.ring('socket-rim',steel,.045,[x,.65,.645])
  }
  p.beam('output-cable',mat('rubber'),[.64,.65,.67],[.8,.22,.67],.018)
  p.beam('cable-return',mat('rubber'),[.8,.22,.67],[1.16,.12,.5],.018)
  for(const x of [-1.1,1.1])for(const z of [-.6,.6])p.cylinder('frame-bolt',steel,.02,.025,[x,.24,z])
  p.g.add(wearPatch('paintChip',.04,.38,[.22,1.2,.663],[],2))
  p.g.name='device:generator';batchStaticAssembly(p.g,new Set([light]))
  return {g:p.g,size:[2.7,2.23,1.52] as [number,number,number],light}
}
