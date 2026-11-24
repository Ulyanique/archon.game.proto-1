import { PNG } from 'pngjs'
import { readFileSync } from 'node:fs'
const png = PNG.sync.read(readFileSync(process.argv[2]))
const avg = (x0,y0,x1,y1) => { let r=0,g=0,b=0,n=0; for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){const i=(png.width*y+x)<<2;r+=png.data[i];g+=png.data[i+1];b+=png.data[i+2];n++} return [Math.round(r/n),Math.round(g/n),Math.round(b/n)] }
const boxes = { skyTop:[600,5,900,60], skyMid:[980,80,1300,180], skyHor:[600,240,860,270], wall:[500,400,900,520], ground:[300,700,700,860], spire:[180,60,220,300] }
for (const [k,v] of Object.entries(boxes)) console.log(k.padEnd(8), avg(...v))
