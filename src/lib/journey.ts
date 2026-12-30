import { ARTICLES, STRANDS, byId, type Strand } from './articles'
import { addDays, monday } from './dates'
import { KNOWN_GAP } from './srs'
import { PLAN, type State } from './store'

export const charsRead = (s: State) => Object.values(s.reads).reduce((t, r) => t + r.chars, 0)
/** Ranks depend only on characters read, so a rank can never be lost, even when articles change. */
export const RANKS = [
  { at: 0, zh: '新手', en: 'Rookie' }, { at: 600, zh: '探路者', en: 'Scout' }, { at: 1800, zh: '建造者', en: 'Builder' }, { at: 3500, zh: '队长', en: 'Captain' },
  { at: 6000, zh: '军师', en: 'Strategist' }, { at: 9000, zh: '大师', en: 'Master' }, { at: 15000, zh: '传奇', en: 'Legend' }]
export function rank(n: number) {
  const i = RANKS.findLastIndex(r => n >= r.at), now = RANKS[i], next = RANKS[i + 1]
  return { now, next, left: next ? next.at - n : 0, part: next ? (n - now.at) / (next.at - now.at) : 1 }
}

const inStrand = (s: State, k: Strand) => Object.keys(s.reads).filter(id => byId(id)?.strand === k).length
export const ACTIVE = 3
const weekTotals = (s: State) => { const m = new Map<string, number>(); for (const x of s.sessions) m.set(x.week, (m.get(x.week) ?? 0) + 1); return m }
/** Weeks in a row with at least three sessions. A week still in progress never breaks the run. */
export function run(s: State, now = monday()) {
  const t = weekTotals(s), ok = (w: string) => (t.get(w) ?? 0) >= ACTIVE
  let n = 0, w = ok(now) ? now : addDays(now, -7)
  while (ok(w)) { n++; w = addDays(w, -7) }
  return n
}
export const activeWeeks = (s: State) => [...weekTotals(s).values()].filter(n => n >= ACTIVE).length

export interface Badge { id: string; mark: string; strand?: Strand; en: string; how: string; goal: number; got: (s: State) => number }
// Goals are fixed numbers, so adding articles later never takes a badge further away.
export const BADGES: Badge[] = [
  { id: 'first', mark: '一', en: 'First block', how: 'Finish your first article', goal: 1, got: s => Object.keys(s.reads).length },
  { id: 'worlds', mark: '五', en: 'Five worlds', how: 'Read from five different topics', goal: 5, got: s => (Object.keys(STRANDS) as Strand[]).filter(k => inStrand(s, k)).length },
  { id: 'ten', mark: '十', en: 'Double digits', how: 'Finish 10 articles', goal: 10, got: s => Object.keys(s.reads).length },
  { id: 'thirty', mark: '岛', en: 'Island builder', how: 'Finish 30 articles', goal: 30, got: s => Object.keys(s.reads).length },
  { id: 'long', mark: '长', en: 'Long shot', how: 'Finish 3 long articles', goal: 3, got: s => Object.keys(s.reads).filter(id => byId(id)?.level === 3).length },
  { id: 'roblox', mark: '玩', strand: 'roblox', en: 'Master builder', how: 'Read 7 Roblox articles', goal: 7, got: s => inStrand(s, 'roblox') },
  { id: 'history', mark: '古', strand: 'history', en: 'Time traveller', how: 'Read 8 history articles', goal: 8, got: s => inStrand(s, 'history') },
  { id: 'creators', mark: '拍', strand: 'creators', en: 'Showrunner', how: 'Read 8 creator articles', goal: 8, got: s => inStrand(s, 'creators') },
  { id: 'soccer', mark: '球', strand: 'soccer', en: 'Both halves', how: 'Read 2 soccer articles', goal: 2, got: s => inStrand(s, 'soccer') },
  { id: 'science', mark: '探', strand: 'science', en: 'Deep explorer', how: 'Read 5 science and mystery articles', goal: 5, got: s => inStrand(s, 'science') },
  { id: 'ninety', mark: '全', strand: 'soccer', en: 'Full ninety', how: 'Read 7 soccer articles', goal: 7, got: s => inStrand(s, 'soccer') },
  { id: 'europe', mark: '欧', strand: 'soccer', en: 'European tour', how: 'Read 14 soccer articles', goal: 14, got: s => inStrand(s, 'soccer') },
  { id: 'future', mark: '未', strand: 'future', en: 'Visionary', how: 'Read 7 future articles', goal: 7, got: s => inStrand(s, 'future') },
  { id: 'saver', mark: '词', en: 'Word hunter', how: 'Save 25 words', goal: 25, got: s => s.words.length },
  { id: 'known', mark: '记', en: 'Locked in', how: 'Know 25 words for good', goal: 25, got: s => s.words.filter(w => w.gap >= KNOWN_GAP).length },
  { id: 'week', mark: '周', en: 'Full week', how: 'Tick every session in one week', goal: Object.values(PLAN).reduce((a, b) => a + b),
    got: s => Math.max(0, ...[...new Set(s.sessions.map(x => x.week))].map(w => (Object.keys(PLAN) as (keyof typeof PLAN)[]).reduce((t, k) => t + Math.min(PLAN[k], s.sessions.filter(x => x.week === w && x.kind === k).length), 0))) },
  { id: 'month', mark: '月', en: 'On form', how: 'Have 4 active weeks', goal: 4, got: activeWeeks },
  { id: 'player', mark: '战', en: 'Challenger', how: 'Finish 10 challenges', goal: 10, got: s => s.plays.filter(p => p.game !== 'story').length },
  { id: 'perfect', mark: '满', en: 'Full marks', how: 'Get 5 challenges all correct', goal: 5, got: s => s.plays.filter(p => p.max > 1 && p.score === p.max && p.game !== 'speed').length },
  { id: 'level0', mark: '零', en: 'Every ending', how: 'Find all 3 endings of Level Zero', goal: 3, got: s => new Set(s.plays.filter(p => p.game === 'story' && p.ref.startsWith('level0:')).map(p => p.ref)).size },
  { id: 'own', mark: '我', en: 'Off the map', how: 'Finish an article you added yourself', goal: 1, got: s => Object.keys(s.reads).filter(id => !byId(id) && s.reads[id].own).length },
]
/** Badges newly earned in this state. Once saved, a badge is kept for good. */
export const earned = (s: State) => BADGES.filter(b => !s.badges[b.id] && b.got(s) >= b.goal).map(b => b.id)
/** The unearned badge he is closest to. */
export const nearest = (s: State) => BADGES.filter(b => !s.badges[b.id]).sort((a, b) => b.got(s) / b.goal - a.got(s) / a.goal)[0]

export const isNew = (s: State, id: string, today: string) => !s.reads[id] && !!s.arrived[id] && s.arrived[id] >= addDays(today, -21)
/** Notes articles that were added by an update. On the very first visit nothing counts as new. */
export function arrivals(s: State, today: string): State['arrived'] | null {
  const first = !Object.keys(s.arrived).length, add = ARTICLES.filter(a => s.arrived[a.id] === undefined)
  return add.length ? { ...s.arrived, ...Object.fromEntries(add.map(a => [a.id, first ? '' : today])) } : null
}
