import { ARTICLES, type Article } from './articles'
const HAN = /[\u3400-\u9fff]/, shuffle = <T,>(l: T[]) => { const a = [...l]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] } return a }
export { shuffle }
const first = (m: string) => m.replace(/^\([^)]*\)\s*/, '').split(/[;(]/)[0].trim()
// Words that turn up in many articles are too easy to be worth a turn.
const common = new Map<string, number>()
for (const a of ARTICLES) for (const w of new Set(a.words.map(x => x[0]))) common.set(w, (common.get(w) ?? 0) + 1)
/** Words worth practising: two or more characters with a short, plain meaning. Names are left out. */
export function goodWords(a: Article) {
  const seen = new Set<string>()
  return a.words.filter(([w, , m]) => {
    const f = first(m), ok = w.length >= 2 && w.length <= 5 && (common.get(w) ?? 0) <= 7 && HAN.test(w) && !/^[A-Z]/.test(m) && !/[A-Z]{2}|see |variant/.test(m) && f.length > 1 && f.length <= 28 && !seen.has(f)
    if (ok) seen.add(f)
    return ok
  }).map(([w, p, m]) => ({ w, p, m: first(m) }))
}
/** Sentences as lists of words, with punctuation kept on the word before it. */
export function sentences(a: Article) {
  const out: { words: string[]; known: string[] }[] = []
  for (const p of a.paras) {
    let words: string[] = [], known: string[] = []
    for (const t of p) {
      if (typeof t === 'number') { words.push(a.words[t][0]); known.push(a.words[t][0]); continue }
      for (const bit of t.split(/(?<=[。！？])/)) {
        if (words.length) words[words.length - 1] += bit.trim(); else if (bit.trim()) words.push(bit.trim())
        if (/[。！？]/.test(bit)) { out.push({ words, known }); words = []; known = [] }
      }
    }
  }
  return out.filter(s => !/[“”‘’《》：a-zA-Z(]/.test(s.words.join('')) && s.words.length > 3)
}
const len = (s: string[]) => s.join('').replace(/[^\u3400-\u9fff]/g, '').length
export interface Gap { before: string; after: string; answer: string; options: string[] }
export function gaps(a: Article, n = 5): Gap[] {
  const good = new Set(goodWords(a).map(w => w.w)), used = new Set<string>()
  const list = sentences(a).filter(s => len(s.words) >= 8 && len(s.words) <= 45)
  return shuffle(list).flatMap(s => {
    const text = s.words.join(''), pick = shuffle(s.known).find(w => good.has(w) && !used.has(w) && text.split(w).length === 2)
    if (!pick) return []
    used.add(pick); const [before, after] = text.split(pick)
    const near = shuffle([...good].filter(w => w !== pick && !text.includes(w))).sort((x, y) => Math.abs(x.length - pick.length) - Math.abs(y.length - pick.length))
    return near.length < 2 ? [] : [{ before, after, answer: pick, options: shuffle([pick, ...near.slice(0, 2)]) }]
  }).slice(0, n)
}
/** Lines cut into four or five pieces to put back in order. */
export function orders(a: Article, n = 4): string[][] {
  return shuffle(sentences(a).filter(s => len(s.words) >= 9 && len(s.words) <= 26 && s.words.length >= 5)).map(s => {
    const k = Math.min(5, Math.max(4, Math.round(s.words.length / 2.5))), size = s.words.length / k
    return Array.from({ length: k }, (_, i) => s.words.slice(Math.round(i * size), Math.round((i + 1) * size)).join('')).filter(Boolean)
  }).filter(p => new Set(p).size === p.length).slice(0, n)
}
export const pairs = (a: Article, n = 6) => shuffle(goodWords(a)).slice(0, n)
/** Characters a minute. Under five seconds or absurdly fast is a tap, not a read. */
export const speed = (chars: number, ms: number) => Math.round(chars / (ms / 60000))
export const TOO_FAST = 900
