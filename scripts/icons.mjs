import { chromium } from 'playwright'
import fs from 'node:fs'
const svg = fs.readFileSync('public/icon.svg', 'utf8'), b = await chromium.launch(), p = await b.newPage()
for (const n of [180, 192, 512]) { await p.setViewportSize({ width: n, height: n }); await p.setContent(`<style>body{margin:0}svg{display:block;width:${n}px}</style>${svg}`); await p.screenshot({ path: `public/icon-${n}.png` }) }
await b.close()
