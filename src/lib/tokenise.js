// Splits Chinese text into words with pinyin and an English meaning.
// Shared by the build script (bundled articles) and the app (pasted articles).
const HAN = /[\u3400-\u9fff]/
const bare = s => s.toLowerCase().replace(/[\s'’·-]/g, '')

export function parseDict(text) {
  const d = new Map()
  for (const line of text.split('\n')) {
    const [w, p, m] = line.split('\t')
    if (!w) continue
    const l = d.get(w)
    if (l) l.push([p, m]); else d.set(w, [[p, m]])
  }
  return d
}

// Segments that look like dictionary words but are nearly always two separate words.
const APART = new Set(['中的', '个人', '供人', '人为', '一下子', '得很'])

function segment(run, dict) {
  if (typeof Intl === 'undefined' || !Intl.Segmenter) return [run]
  const segs = [...new Intl.Segmenter('zh', { granularity: 'word' }).segment(run)].map(s => s.segment)
  // The segmenter tends to cut long words short (图书 + 馆), so join neighbours
  // whenever together they make a dictionary word of three characters or more.
  const out = []
  for (let i = 0; i < segs.length;) {
    let n = Math.min(5, segs.length - i)
    for (; n > 1; n--) {
      const w = segs.slice(i, i + n).join('')
      if (w.length >= 3 && dict.has(w)) break
    }
    const w = segs.slice(i, i + n).join('')
    if (n === 1 && APART.has(w)) out.push(...w); else out.push(w)
    i += n
  }
  return out
}

// Longest-match split, for pieces the segmenter returns that are not dictionary words.
function split(piece, dict) {
  const out = []
  for (let i = 0; i < piece.length;) {
    let n = Math.min(8, piece.length - i)
    while (n > 1 && !dict.has(piece.slice(i, i + n))) n--
    out.push(piece.slice(i, i + n))
    i += n
  }
  return out
}

// Common one-character words that automatic pinyin often gets wrong when they stand alone.
function reading(w, p, before) {
  if (w === '只') return /[一二两三四五六七八九十百千万几这那每半]$/.test(before) ? 'zhī' : 'zhǐ'
  if (w === '得' && before) return 'de'
  if (w === '地' && before) return 'de'
  if (w === '的') return 'de'
  if (w === '了') return 'le'
  if (w === '更') return 'gèng'
  if (w === '教') return 'jiāo'
  return p
}

/**
 * paras: string[]; gloss: { word: meaning } overrides.
 * Returns { paras: (number|string)[][], words: [word, pinyin, meaning][] }.
 * A number points into words; a string is punctuation or other text.
 */
export function tokenise(paras, dict, pinyin, gloss = {}, said = {}) {
  const words = [], seen = new Map()
  const known = Object.keys(gloss).sort((a, b) => b.length - a.length)
  const esc = known.map(k => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  const special = esc.length ? new RegExp(`(${esc.join('|')})`) : null
  const add = (w, p, m) => {
    const key = w + '|' + p
    if (!seen.has(key)) { seen.set(key, words.length); words.push([w, p, m]) }
    return seen.get(key)
  }
  const out = paras.map(para => {
    // Read the pinyin of the whole paragraph once, so context picks the right reading.
    const py = pinyin(para, { type: 'array', toneSandhi: false, nonZh: 'spaced' })
    const exact = py.length === [...para].length
    const toks = []
    let at = 0
    const emit = (w, m) => {
      const start = at
      at += w.length
      if (!HAN.test(w)) { m ? toks.push(add(w, '', m)) : toks.push(w); return }
      const chars = [...w]
      const read = exact ? py.slice(start, start + w.length) : pinyin(w, { type: 'array', toneSandhi: false })
      let p = chars.map((c, i) => HAN.test(c) ? read[i] : c).join(' ')
      if (said[w]) p = said[w]
      else if (w.length === 1) p = reading(w, p, para.slice(0, start))
      const l = dict.get(w) || []
      const hit = l.find(e => bare(e[0]) === bare(p)) || l[0]
      if (hit && w.length > 1 && !said[w]) p = hit[0].toLowerCase()
      if (!m) m = hit ? hit[1] : ''
      toks.push(add(w, p, m))
    }
    for (const part of special ? para.split(special) : [para]) {
      if (!part) continue
      if (Object.hasOwn(gloss, part)) { emit(part, gloss[part]); continue }
      for (const run of part.split(/([\u3400-\u9fff]+)/)) {
        if (!run) continue
        if (!HAN.test(run)) { emit(run); continue }
        for (const s of segment(run, dict)) for (const w of dict.has(s) ? [s] : split(s, dict)) emit(w)
      }
    }
    return toks
  })
  return { paras: out, words }
}
