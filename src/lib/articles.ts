import raw from '../data/articles.json'
import type { State } from './store'
import type { Tok, Word } from './tokenise.js'
export type Strand = 'roblox' | 'history' | 'creators' | 'soccer' | 'science' | 'future'
export interface Article {
  id: string; strand: Strand; level: 1 | 2 | 3; title: string; en: string; chars: number; paras: Tok[][]; words: Word[]
  quiz: { q: string; options: string[]; answer: number }; phrase: { w: string; p: string; m: string; ex: string }
  fact?: string; discuss: string; related: string[]; sources: { n: string; u: string }[]
}
export const ARTICLES = raw as unknown as Article[]
export const byId = (id: string) => ARTICLES.find(a => a.id === id)
export const STRANDS: Record<Strand, { en: string; zh: string; mark: string }> = {
  roblox: { en: 'Roblox', zh: '游戏世界', mark: '玩' }, history: { en: 'History', zh: '历史', mark: '古' },
  creators: { en: 'Creators', zh: '内容创作', mark: '拍' }, soccer: { en: 'Soccer', zh: '足球', mark: '球' },
  science: { en: 'Science and mystery', zh: '科学与谜团', mark: '探' },
  future: { en: 'Future', zh: '未来', mark: '未' } }
export const LEVELS = { 1: 'Short', 2: 'Medium', 3: 'Long' } as const
export const textOf = (a: Pick<Article, 'paras' | 'words'>) => a.paras.map(p => p.map(t => typeof t === 'number' ? a.words[t][0] : t).join(''))

const share = (s: State, k: Strand) => { const l = ARTICLES.filter(a => a.strand === k); return l.filter(a => s.reads[a.id]).length / l.length }
/** Next article: follow on from the last one read, else the least explored area, easiest first. */
export function suggest(s: State): Article | undefined {
  const last = Object.entries(s.reads).filter(([id]) => byId(id)).sort((a, b) => a[1].date.localeCompare(b[1].date)).at(-1)
  const next = last && byId(last[0])!.related.map(byId).find(a => a && !s.reads[a.id])
  return next ?? ARTICLES.filter(a => !s.reads[a.id]).sort((a, b) => share(s, a.strand) - share(s, b.strand) || a.level - b.level)[0]
}
export function surprise(s: State): Article {
  const left = ARTICLES.filter(a => !s.reads[a.id])
  if (!left.length) return ARTICLES[Math.floor(Math.random() * ARTICLES.length)]
  const low = Math.min(...left.map(a => share(s, a.strand)))
  const pool = left.filter(a => share(s, a.strand) === low)
  return pool[Math.floor(Math.random() * pool.length)]
}
