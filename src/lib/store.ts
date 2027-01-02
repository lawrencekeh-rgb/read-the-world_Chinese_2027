import { useSyncExternalStore } from 'react'
import type { Card } from './srs'
import { iso, monday } from './dates'

export type Kind = 'read' | 'words' | 'speak' | 'listen'
export type Comp = 'writing' | 'reading' | 'oral' | 'listening'
export interface Session { id: string; week: string; kind: Kind; date: string }
export interface Score { id: string; date: string; comp: Comp; score: number; max: number; mistake: string; next: string }
export interface Mine { id: string; title: string; text: string; added: string }
export interface Question { id: string; text: string; date: string }
export type Game = 'match' | 'gap' | 'order' | 'speed' | 'story'
/** One finished activity. For speed, score is characters a minute; for a story, ref is story:ending. */
export interface Play { id: string; date: string; game: Game; ref: string; score: number; max: number }
export interface State {
  v: 1; savedAt: number; /** name: undefined until asked, '' if skipped. It stays in saved data and never in the code. */
  settings: { pinyin: boolean; size: number; name?: string; open?: string[] }
  reads: Record<string, { date: string; chars: number; own?: boolean; title?: string }>
  words: Card[]; sessions: Session[]; scores: Score[]; mine: Mine[]; questions: Question[]; plays: Play[]
  drafts: Record<string, string>; weights: Record<Comp, number>; badges: Record<string, string>; arrived: Record<string, string>; backupAt: string; gone: string[]
}
export const COMPS: { id: Comp; en: string; zh: string }[] = [
  { id: 'writing', en: 'Writing', zh: '写作' }, { id: 'reading', en: 'Language use and reading', zh: '语文应用与阅读' },
  { id: 'oral', en: 'Oral', zh: '口试' }, { id: 'listening', en: 'Listening', zh: '听力' }]
export const PLAN: Record<Kind, number> = { read: 5, words: 4, speak: 1, listen: 1 }

export const empty = (): State => ({
  v: 1, savedAt: 0, settings: { pinyin: false, size: 21 }, reads: {}, words: [], sessions: [], scores: [], mine: [], questions: [], plays: [],
  drafts: {}, weights: { writing: 30, reading: 35, oral: 25, listening: 10 }, badges: {}, arrived: {}, backupAt: '', gone: [] })
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7)

const isObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x)
const str = (x: unknown) => typeof x === 'string'
const num = (x: unknown) => typeof x === 'number' && isFinite(x)
/** Reads saved or imported data. Returns null if it is not ours; skips single damaged records. */
export function clean(x: unknown): State | null {
  if (!isObj(x) || x.v !== 1 || !isObj(x.reads) || !Array.isArray(x.words)) return null
  const e = empty()
  const list = <T,>(k: string, ok: (r: Record<string, unknown>) => boolean) =>
    (Array.isArray(x[k]) ? (x[k] as unknown[]).filter(r => isObj(r) && str(r.id) && ok(r)) : []) as T[]
  const texts = (k: string) => (isObj(x[k]) ? Object.fromEntries(Object.entries(x[k] as object).filter(([, d]) => str(d))) : {}) as Record<string, string>
  const s = isObj(x.settings) ? x.settings : {}, w = isObj(x.weights) ? x.weights : {}
  return {
    v: 1, savedAt: num(x.savedAt) ? x.savedAt as number : 0,
    settings: { pinyin: s.pinyin === true, size: num(s.size) ? Math.min(30, Math.max(17, s.size as number)) : 21, ...(str(s.name) ? { name: (s.name as string).slice(0, 30) } : {}), ...(Array.isArray(s.open) ? { open: s.open.filter(str) as string[] } : {}) },
    reads: Object.fromEntries(Object.entries(x.reads).filter(([, r]) => isObj(r) && str(r.date) && num(r.chars))) as State['reads'],
    words: list<Card>('words', r => str(r.w) && str(r.p) && str(r.m) && str(r.due) && num(r.gap) && num(r.ease)),
    sessions: list<Session>('sessions', r => str(r.week) && str(r.date) && str(r.kind)),
    scores: list<Score>('scores', r => str(r.date) && num(r.score) && num(r.max) && (r.max as number) > 0 && COMPS.some(c => c.id === r.comp)),
    mine: list<Mine>('mine', r => str(r.title) && str(r.text)),
    questions: list<Question>('questions', r => str(r.text) && str(r.date)),
    plays: list<Play>('plays', r => str(r.date) && str(r.game) && str(r.ref) && num(r.score) && num(r.max)),
    drafts: texts('drafts'), badges: texts('badges'), arrived: texts('arrived'),
    weights: Object.fromEntries(COMPS.map(c => [c.id, num(w[c.id]) ? w[c.id] : e.weights[c.id]])) as State['weights'],
    backupAt: str(x.backupAt) ? x.backupAt as string : '', gone: Array.isArray(x.gone) ? x.gone.filter(str) as string[] : [],
  }
}

const first = (a: string, b: string) => (!a ? b : !b ? a : a < b ? a : b)
const firsts = (a: Record<string, string>, b: Record<string, string>) =>
  Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].map(k => [k, first(a[k] ?? '', b[k] ?? '')]))
const byDate = (up: 1 | -1) => (a: { id: string; date?: string; added?: string }, b: { id: string; date?: string; added?: string }) => {
  const x = (a.date ?? a.added ?? '') + ' ' + a.id, y = (b.date ?? b.added ?? '') + ' ' + b.id; return x < y ? -up : x > y ? up : 0 }
/** Joins two copies without losing records: used for backups and for a second device. */
export function merge(a: State, b: State): State {
  const [n, o] = a.savedAt >= b.savedAt ? [a, b] : [b, a]
  // A word deleted and then saved again on the same day has both the old "w:" mark and a live card. The live card wins.
  const marks = (s: State) => { const live = new Set(s.words.map(w => 'w:' + w.id + ':' + w.added)); return s.gone.filter(g => live.has(g)) }
  const back = new Set([...marks(n), ...marks(o)]), gone = [...new Set([...n.gone, ...o.gone])].filter(g => !back.has(g)), dead = new Set(gone)
  // Newer deletions are "x:word:time", so they remove the card as it was then, never one saved or reviewed later.
  const cut = new Map<string, number>()
  for (const g of gone) if (g.startsWith('x:')) { const i = g.lastIndexOf(':'), id = g.slice(2, i); cut.set(id, Math.max(cut.get(id) ?? 0, +g.slice(i + 1) || 0)) }
  const join = <T extends { id: string }>(x: T[], y: T[]) => {
    const m = new Map(y.map(i => [i.id, i])); for (const i of x) m.set(i.id, i)
    return [...m.values()].filter(i => !dead.has(i.id))
  }
  const words = new Map(o.words.map(w => [w.id, w]))
  for (const w of n.words) { const p = words.get(w.id); if (!p || (w.upd ?? 0) >= (p.upd ?? 0)) words.set(w.id, w) }
  const reads = { ...o.reads, ...n.reads }
  for (const id in reads) { const x = o.reads[id]; if (x && x.date < reads[id].date) reads[id] = x }
  return {
    ...n, gone, settings: { ...n.settings, ...(n.settings.name || o.settings.name === undefined ? {} : { name: o.settings.name }) }, reads, drafts: { ...o.drafts, ...n.drafts }, badges: firsts(n.badges, o.badges), arrived: firsts(n.arrived, o.arrived),
    words: [...words.values()].filter(w => !dead.has('w:' + w.id + ':' + w.added) && (w.upd ?? 0) > (cut.get(w.id) ?? -1)),
    sessions: join(n.sessions, o.sessions).sort(byDate(1)), scores: join(n.scores, o.scores).sort(byDate(1)), plays: join(n.plays, o.plays).sort(byDate(1)),
    mine: join(n.mine, o.mine).sort(byDate(-1)), questions: join(n.questions, o.questions).sort(byDate(-1)),
  }
}

const KEY = 'read-the-world'
let state = empty(), saveFailed = false
try { const t = localStorage.getItem(KEY); if (t) { const o = clean(JSON.parse(t)); if (o) state = o; else localStorage.setItem(KEY + '-rescue', t) } } catch { saveFailed = true }
const subs = new Set<() => void>()
const tell = () => subs.forEach(f => f())

function write() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); saveFailed = false } catch { saveFailed = true }
}
export function set(f: (s: State) => Partial<State>) {
  state = { ...state, ...f(state), savedAt: Date.now() }
  write(); tell(); queueCloud()
}
export const get = () => state
/** Puts in a copy already merged with this one. Unlike set, it keeps the time of the last real change. */
export function put(s: State) { state = s; write(); tell(); queueCloud() }
const sub = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }
export const watch = sub
export const useStore = () => useSyncExternalStore(sub, () => state)
globalThis.addEventListener?.('storage', e => {
  if (e.key !== KEY || !e.newValue) return
  try { const o = clean(JSON.parse(e.newValue)); if (o) { state = merge(state, o); tell() } } catch { /* keep what we have */ }
})

// --- Private copy, only when the app is opened inside Claude -----------------
export type Cloud = 'none' | 'on' | 'failed'
let cloud: Cloud = 'none', ref: any = null, busy = false, again = false, timer = 0
export const useStatus = () => { const k = useSyncExternalStore(sub, () => cloud + '|' + saveFailed); const [c, f] = k.split('|'); return { cloud: c as Cloud, saveFailed: f === 'true' } }
async function push() {
  if (!ref) return
  if (busy) { again = true; return }
  busy = true
  try { await ref.set({ savedAt: state.savedAt, json: JSON.stringify(state) }); cloud = 'on' } catch { cloud = 'failed' }
  busy = false; tell()
  if (again) { again = false; push() }
}
function queueCloud() { if (ref) { clearTimeout(timer); timer = window.setTimeout(push, 1200) } }
export async function connectCloud() {
  const c = (window as any).claude
  if (!c?.use) return
  try {
    const [db, user] = await Promise.all([c.use('db'), c.use('user')])
    if (!db || !user) return
    const r = db.doc(`data/users/${await user.id()}/state`), snap = await r.get()
    // A cached "nothing here" is not proof that nothing is stored, so do not write over it.
    if (snap.metadata?.fromCache) return
    if (snap.exists) {
      const o = clean(JSON.parse(String(snap.data().json)))
      if (!o) { cloud = 'failed'; tell(); return }
      state = merge(state, o); write()
    }
    ref = r; cloud = 'on'; tell()
    if (state.savedAt) push()
  } catch { cloud = 'failed'; tell() }
}

// --- Actions -------------------------------------------------------------------
export const count = (s: State, kind: Kind, week = monday()) => s.sessions.filter(x => x.week === week && x.kind === kind).length
export function tick(kind: Kind) { set(s => ({ sessions: [...s.sessions, { id: uid(), week: monday(), kind, date: iso() }] })) }
export function untick(kind: Kind) {
  set(s => { const x = s.sessions.findLast(i => i.week === monday() && i.kind === kind)
    return x ? { sessions: s.sessions.filter(i => i !== x), gone: [...s.gone, x.id] } : {} })
}
export function remove(k: 'scores' | 'mine' | 'questions', id: string) {
  set(s => ({ [k]: (s[k] as { id: string }[]).filter(i => i.id !== id), gone: [...s.gone, id] } as Partial<State>))
}
export function dropWord(c: Card) { set(s => ({ words: s.words.filter(w => w.id !== c.id), gone: [...s.gone, 'x:' + c.id + ':' + Math.max(Date.now(), c.upd ?? 0)] })) }
