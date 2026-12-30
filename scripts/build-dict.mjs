// Builds public/dict.txt (full dictionary for pasted articles) and
// src/data/articles.json (the bundled articles, already split into words).
import fs from 'node:fs'
import { createRequire } from 'node:module'
import { parseDict, tokenise } from '../src/lib/tokenise.js'
import { pinyin } from 'pinyin-pro'
const require = createRequire(import.meta.url)
const raw = JSON.parse(fs.readFileSync(require.resolve('cedict-json').replace(/index\.\w+$/, 'cedict.json'), 'utf8'))

const TONES = { a: 'āáǎà', e: 'ēéěè', i: 'īíǐì', o: 'ōóǒò', u: 'ūúǔù', ü: 'ǖǘǚǜ' }
export function marks(num) {
  return num.split(' ').map(s => {
    const m = s.replace(/u:/g, 'ü').replace(/v/g, 'ü').match(/^([A-Za-zü]+)([1-5])$/)
    if (!m) return s
    let [, syl, t] = m
    if (t === '5') return syl
    const low = syl.toLowerCase()
    let i = low.search(/[ae]/)
    if (i < 0) i = low.indexOf('ou')
    if (i < 0) for (let k = low.length - 1; k >= 0; k--) if ('iouü'.includes(low[k])) { i = k; break }
    if (i < 0) return syl
    const c = TONES[low[i]][t - 1]
    return syl.slice(0, i) + (syl[i] !== low[i] ? c.toUpperCase() : c) + syl.slice(i + 1)
  }).join(' ')
}
const bad = /^(variant of|old variant|archaic variant|surname |Japanese variant|see |used in |erhua variant|also written|CL:|abbr\. for)/
const lines = []
for (const e of raw) {
  if (!/^[\u3400-\u9fff·]+$/.test(e.simplified) || e.simplified.length > 8) continue
  let defs = e.english.map(d => d.replace(/([\u3400-\u9fff]+)\|([\u3400-\u9fff]+)/g, '$2').replace(/\[[^\]]*\]/g, '').replace(/\s+/g, ' ').trim()).filter(d => d && !/^CL:/.test(d))
  if (!defs.length) continue
  const good = defs.filter(d => !bad.test(d))
  const weak = !good.length
  defs = (weak ? defs : good).slice(0, 3)
  let out = defs[0]
  for (const d of defs.slice(1)) if (out.length + d.length < 90) out += '; ' + d
  lines.push([e.simplified, marks(e.pinyin), out.slice(0, 140), weak ? 1 : 0])
}
// Strong entries first so that the first match for a word is the useful one.
lines.sort((a, b) => a[3] - b[3])
// Hand-checked readings and meanings come before everything else.
const fixes = fs.readFileSync('content/dict/fixes.txt', 'utf8').trim().split('\n').map(l => l.split('|'))
for (const f of fixes) if (f.length !== 3) throw Error('bad fix: ' + f.join('|'))
// A corrected word replaces the dictionary's versions that differ only in tone.
const flat = s => s.normalize('NFD').replace(/[\u0300-\u036f\s]/g, '').toLowerCase()
const fixed = new Set(fixes.filter(f => f[0].length > 1).map(f => f[0] + flat(f[1])))
const kept = lines.filter(l => !fixed.has(l[0] + flat(l[1])))
const text = [...fixes, ...kept].map(l => l.slice(0, 3).join('\t')).join('\n')
fs.mkdirSync('public', { recursive: true })
fs.writeFileSync('public/dict.txt', text)
const dict = parseDict(text)

const articles = []
for (const f of fs.readdirSync('content').filter(f => f.endsWith('.txt')).sort()) {
  for (const block of fs.readFileSync('content/' + f, 'utf8').split(/^@/m).slice(1)) {
    const [head, ...rest] = block.trim().split('\n')
    const [id, strand, level, title, en] = head.split('|')
    const a = { id, strand, level: +level, title, en, sources: [] }
    const body = [], gloss = {}, said = {}
    for (const l of rest) {
      const t = l.slice(1)
      if (l[0] === '?') { const p = t.split('|'); a.quiz = { q: p[0], options: p.slice(1, -1), answer: +p.at(-1) } }
      else if (l[0] === '!') { const p = t.split('|'); a.phrase = { w: p[0], p: p[1], m: p[2], ex: p[3] } }
      else if (l[0] === '~') a.fact = t
      else if (l[0] === '&') a.discuss = t
      else if (l[0] === '>') a.related = t.split(',')
      else if (l[0] === '#') { const [n, u] = t.split('|'); a.sources.push({ n, u }) }
      else if (l[0] === '=') for (const g of t.split(/;(?=[^ ])/)) { const [w, m, p] = g.split('|'); gloss[w] = m; if (p) said[w] = p }
      else if (l.trim()) body.push(l)
    }
    for (const [w, m] of Object.entries(gloss)) if (!m) throw Error(`${id}: bad gloss ${w}`)
    a.chars = (body.join('').match(/[\u3400-\u9fff]/g) || []).length
    const { paras, words } = tokenise(body, dict, pinyin, gloss, said)
    articles.push({ ...a, paras, words })
  }
}
const stories = fs.readdirSync('content/stories').sort().map(f => {
  const [head, ...rest] = fs.readFileSync('content/stories/' + f, 'utf8').trim().split('\n'), [id, title, en] = head.slice(1).split('|')
  const gloss = {}, said = {}, nodes = {}
  let n
  for (const l of rest) {
    if (l[0] === '=') for (const g of l.slice(1).split(/;(?=[^ ])/)) { const [w, m, p] = g.split('|'); gloss[w] = m; if (p) said[w] = p }
    else if (l[0] === '#') n = nodes[l.slice(1)] = { body: [], choices: [] }
    else if (l[0] === '*') { const [t, to] = l.slice(1).split('|'); n.choices.push({ t, to }) }
    else if (l[0] === '!') { const [zh, e] = l.slice(1).split('|'); n.end = { zh, en: e } }
    else if (l.trim()) n.body.push(l)
  }
  for (const [k, x] of Object.entries(nodes)) {
    if (!x.end && !x.choices.length) throw Error(`${id}: dead end at ${k}`)
    for (const c of x.choices) if (!nodes[c.to]) throw Error(`${id}: no part called ${c.to}`)
    Object.assign(x, tokenise(x.body, dict, pinyin, gloss, said)); delete x.body
  }
  return { id, title, en, nodes }
})
const ids = new Set(articles.map(a => a.id))
for (const a of articles) {
  for (const k of ['quiz', 'phrase', 'discuss', 'related']) if (!a[k]) throw Error(`${a.id}: missing ${k}`)
  if (!a.quiz.options[a.quiz.answer]) throw Error(`${a.id}: bad quiz answer`)
  if (!a.sources.length) throw Error(`${a.id}: no source`)
  for (const r of a.related) if (!ids.has(r)) throw Error(`${a.id}: unknown related ${r}`)
}
fs.mkdirSync('src/data', { recursive: true })
fs.writeFileSync('src/data/articles.json', JSON.stringify(articles))
fs.writeFileSync('src/data/stories.json', JSON.stringify(stories))
console.log(articles.length, 'articles;', lines.length, 'dictionary entries;', (text.length / 1e6).toFixed(1), 'M characters')
