// The same progress on every device. Off until the reader turns it on.
// The online copy is encrypted here with a key made from the sync code, so the database only ever holds unreadable text.
// Copies are always merged, never swapped, so no device can wipe out another's progress.
import { useSyncExternalStore } from 'react'
import { API, DOCS, KEYED, adopt, available as online, bearer, hooks, savedLink, signUp } from './share'
import { iso } from './dates'
import { earned } from './journey'
import { clean, get, merge, put, watch, type State } from './store'

export const available = online && !!globalThis.crypto?.subtle && typeof DecompressionStream === 'function' && !(globalThis as any).claude

// --- The code, and the key and addresses made from it ---
const ABC = 'abcdefghijklmnopqrstuvwxyz234567'
const letters = (b: Uint8Array) => Array.from(b, x => ABC[x % 32]).join('')
/** Reads a typed code: any case, spaces or dashes, and digits that look like letters. Returns '' if it can't be one. */
export function readCode(t: string) {
  const c = t.toLowerCase().replace(/[\s-]/g, '').replace(/0/g, 'o').replace(/1/g, 'i').replace(/8/g, 'b')
  return /^[a-z2-7]{16}$/.test(c) ? c : ''
}
export const showCode = (c: string) => c.toUpperCase().match(/.{4}/g)!.join('-')
interface Keys { lock: CryptoKey; at: (part: number) => Promise<string> }
const made = new Map<string, Promise<Keys>>()
function keys(code: string) {
  const make = async (): Promise<Keys> => {
    const text = new TextEncoder(), c = crypto.subtle
    const base = await c.importKey('raw', text.encode(code), 'PBKDF2', false, ['deriveBits'])
    const bits = await c.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: text.encode('read-the-world sync 1'), iterations: 200000 }, base, 512)
    const sign = await c.importKey('raw', bits.slice(32), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
    return { lock: await c.importKey('raw', bits.slice(0, 32), 'AES-GCM', false, ['encrypt', 'decrypt']),
      at: async part => letters(new Uint8Array(await c.sign('HMAC', sign, text.encode('part ' + part)))) }
  }
  if (!made.has(code)) made.set(code, make())
  return made.get(code)!
}

// --- Packing: compress, encrypt, and cut to the size one record may have ---
const PART = 29000
const pipe = async (b: BlobPart, t: CompressionStream | DecompressionStream) => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(t as any)).arrayBuffer())
const to64 = (b: Uint8Array) => { let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(s) }
export async function pack(x: unknown, k: CryptoKey) {
  const iv = crypto.getRandomValues(new Uint8Array(12)), body = await pipe(JSON.stringify(x), new CompressionStream('gzip'))
  const all = to64(iv) + to64(new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k, body)))
  return Array.from({ length: Math.ceil(all.length / PART) }, (_, i) => all.slice(i * PART, (i + 1) * PART))
}
export async function unpack(parts: string[], k: CryptoKey) {
  const b = Uint8Array.from(atob(parts.join('')), c => c.charCodeAt(0))
  return JSON.parse(new TextDecoder().decode(await pipe(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.subarray(0, 12) }, k, b.subarray(12)), new DecompressionStream('gzip'))))
}

// --- What travels ---
/** Progress only. Text size, pinyin, open categories and unfinished drafts belong to one device. */
export const travel = (s: State): State =>
  clean(JSON.parse(JSON.stringify({ ...s, settings: { name: s.settings.name }, drafts: {}, backupAt: '' })))!
const sorted = (o: object) => Object.entries(o).sort(([a], [b]) => (a < b ? -1 : 1))
const ids = (l: { id: string }[]) => [...l].sort((a, b) => (a.id < b.id ? -1 : 1))
/** The same text for the same progress, whatever order it is kept in. */
export const print = (s: State) => JSON.stringify([sorted(s.reads), ids(s.words), ids(s.sessions), ids(s.scores), ids(s.mine), ids(s.questions), ids(s.plays), sorted(s.badges), sorted(s.arrived), [...s.gone].sort()])
/** This device's copy with another's progress added. Its own settings and drafts stay as they are. */
export function join(mine: State, theirs: State): State {
  const m = merge(mine, theirs), name = mine.settings.name ?? theirs.settings.name
  const s = { ...m, settings: { ...mine.settings, ...(name === undefined ? {} : { name }) }, drafts: mine.drafts, backupAt: mine.backupAt, weights: mine.weights }
  const got = earned(s)
  return got.length ? { ...s, badges: { ...s.badges, ...Object.fromEntries(got.map(b => [b, iso()])) } } : s
}
/** Settles one shared value, given what both sides last agreed on. */
export const settle = (mine: string, theirs: string, agreed: string) =>
  mine === theirs || mine === agreed ? 'theirs' : theirs === agreed ? 'mine' : 'both'

interface Account { refresh: string; uid: string }
interface Parcel { v: 1; state: State; share: string; account: Account }
/** weights and share: what the devices last agreed on. own: this device keeps a parent page of its own. lent: its parent page came from another device. */
interface Link { code: string; weights: string; share: string; own?: boolean; lent?: boolean }

// --- The online copy ---
const go = async (url: string, o: RequestInit = {}) => fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(20000), ...o })
async function read(at: string): Promise<{ text: string; time: string } | null> {
  const r = await go(`${API}/shares/${at}${KEYED}`)
  if (r.status === 404) return null
  if (!r.ok) throw Error('read ' + r.status)
  const d = await r.json(); return { text: d.fields.data.stringValue, time: d.updateTime }
}
interface Copy { parcel: Parcel; time: string; n: number }
/** Head record: "parts.version.text". Others: "version.text". Mixed versions mean it changed while being read. */
async function pull(code: string): Promise<Copy | null> {
  const k = await keys(code)
  for (let i = 0; i < 4; i++) {
    const head = await read(await k.at(0))
    if (!head) return null
    const [n, ver, text] = head.text.split('.'), rest = await Promise.all(Array.from({ length: +n - 1 }, async (_, i) => read(await k.at(i + 1))))
    if (rest.some(r => r?.text.split('.')[0] !== ver)) continue
    const parcel = await unpack([text, ...rest.map(r => r!.text.split('.')[1])], k.lock), state = clean(parcel.state)
    if (!state) throw Error('not readable')
    return { parcel: { ...parcel, state }, time: head.time, n: +n }
  }
  throw Error('kept changing')
}
/** Writes every part at once. Returns false if another device wrote first, and then nothing is written. */
async function push(code: string, p: Parcel, was: Copy | null) {
  const k = await keys(code), parts = await pack(p, k.lock), ver = letters(crypto.getRandomValues(new Uint8Array(8)))
  const name = async (i: number) => `${DOCS}/shares/${await k.at(i)}`
  const writes: unknown[] = await Promise.all(parts.map(async (t, i) => ({
    update: { name: await name(i), fields: { owner: { stringValue: p.account.uid }, data: { stringValue: i ? `${ver}.${t}` : `${parts.length}.${ver}.${t}` } } },
    ...(i ? {} : { currentDocument: was ? { updateTime: was.time } : { exists: false } }) })))
  for (let i = parts.length; i < (was?.n ?? 0); i++) writes.push({ delete: await name(i) })
  return commit(writes, p.account)
}
async function commit(writes: unknown[], a: Account) {
  const r = await go(`${API}:commit`, { method: 'POST', headers: { authorization: 'Bearer ' + await bearer(a), 'content-type': 'application/json' }, body: JSON.stringify({ writes }) })
  if (r.ok) return true
  const why = (await r.json().catch(() => null))?.error?.status
  if (['FAILED_PRECONDITION', 'ABORTED', 'NOT_FOUND', 'ALREADY_EXISTS'].includes(why)) return false
  throw Error('write ' + r.status)
}

// --- This device's side. Kept apart from the reading data, so the code is never in a backup. ---
export type SyncState = { code: string; status: 'off' | 'busy' | 'on' | 'waiting' | 'ended'; at: number }
const KEY = 'read-the-world-sync'
const load = (): Link | null => { try { return JSON.parse(localStorage.getItem(KEY) ?? 'null') } catch { return null } }
const save = (l: Link | null) => { if (l) localStorage.setItem(KEY, JSON.stringify(l)); else localStorage.removeItem(KEY) }
let view: SyncState = { code: '', status: 'off', at: 0 }
{ const l = available && load(); if (l) view = { code: l.code, status: 'on', at: 0 } }
const subs = new Set<() => void>(), show = (v: Partial<SyncState>) => { view = { ...view, ...v }; subs.forEach(f => f()) }
export const useSync = () => useSyncExternalStore(f => { subs.add(f); return () => { subs.delete(f) } }, () => view)

/** One full round: fetch, merge, and write back only if this device had something to add. Returns false if the online copy is gone. */
async function round(code: string) {
  for (let i = 0; i < 6; i++) {
    const was = await pull(code), l = load()
    if (l?.code !== code) return true
    if (!was) return false
    const { state: theirs, account } = was.parcel
    // From here to save(l) nothing waits, so a tap on this device can't slip in between.
    const before = get(), s = join(before, theirs), w = JSON.stringify(before.weights), tw = JSON.stringify(theirs.weights)
    if (settle(w, tw, l.weights) !== 'mine') { s.weights = theirs.weights; l.weights = tw }
    let share = was.parcel.share
    if (!l.own) {
      const here = savedLink(), who = settle(here, share, l.share)
      if (who === 'both') l.own = true
      else if (who === 'mine') { share = here; l.lent = false }
      else { l.share = share; if (here !== share) { l.lent = share !== 'null'; adopt(share) } }
    }
    save(l)
    if (print(s) !== print(before) || JSON.stringify(s.weights) !== w || s.settings.name !== before.settings.name) put(s)
    const out = travel(get()), weights = JSON.stringify(out.weights)
    if (print(out) === print(theirs) && weights === tw && share === was.parcel.share) return true
    if (await push(code, { v: 1, state: out, share, account }, was)) {
      const now = load(); if (now?.code === code) save({ ...now, weights, ...(now.own ? {} : { share }) })
      return true
    }
  }
  throw Error('busy')
}
/** Lets go of the link on this device. A parent page that came from another device goes with it, and carries on from there. */
function leave(l: Link, status: 'off' | 'ended') {
  save(null); if (l.lent) adopt('null')
  show({ code: '', status, at: 0 })
}
let running: Promise<void> | null = null, again = false, timer = 0
export function syncNow(): Promise<void> {
  const l = available ? load() : null
  if (!l) { if (view.code) show({ code: '', status: 'off', at: 0 }); return Promise.resolve() }
  if (running) { again = true; return running }
  return running = (async () => {
    do {
      again = false
      try {
        const there = await round(l.code), now = load()
        if (now?.code !== l.code) break
        if (there) show({ code: l.code, status: 'on', at: Date.now() }); else leave(now, 'ended')
      } catch { if (load()?.code === l.code) show({ code: l.code, status: 'waiting' }); break }
    } while (again && load()?.code === l.code)
  })().finally(() => { running = null })
}
const soon = () => { if (load()) { clearTimeout(timer); timer = window.setTimeout(syncNow, 1500) } }
/** Syncs when the app opens or closes, shortly after a change, when back online, and each minute while in front. */
export function startSync() {
  if (!available) return
  watch(soon)
  hooks.switched = soon; hooks.synced = () => { const l = load(); return !!l && !l.own }
  hooks.before = async () => { if (load() && Date.now() - view.at > 20000) await syncNow() }
  addEventListener('online', syncNow)
  addEventListener('storage', e => { if (e.key === KEY) { const l = load(); show(l ? { code: l.code, status: 'on' } : { code: '', status: 'off', at: 0 }) } })
  document.addEventListener('visibilitychange', syncNow)
  setInterval(() => { if (document.visibilityState === 'visible') syncNow() }, 60e3)
  syncNow()
}

async function busy(f: () => Promise<void>) {
  show({ status: 'busy' })
  try { await f() } catch (e) { show({ code: '', status: 'off', at: 0 }); throw e }
}
export const turnOn = () => busy(async () => {
  const code = letters(crypto.getRandomValues(new Uint8Array(16))), account = await signUp(), state = travel(get()), share = savedLink()
  if (!await push(code, { v: 1, state, share, account }, null)) throw Error('taken')
  save({ code, weights: JSON.stringify(state.weights), share }); show({ code, status: 'on', at: Date.now() }); soon()
})
/** Joins a second device. Returns false if the code opens nothing. */
export async function connect(typed: string) {
  const code = readCode(typed); let found = false
  if (code) await busy(async () => {
    found = !!await pull(code)
    if (!found) { show({ code: '', status: 'off', at: 0 }); return }
    // Nothing agreed yet: take the other device's exam weightings, and its parent page if this device has none.
    save({ code, weights: JSON.stringify(get().weights), share: 'null' }); show({ code, status: 'on' }); await syncNow()
  })
  return found
}
export const stopHere = () => { const l = load(); if (l) leave(l, 'off') }
/** Deletes the online copy first, so "off" always means nothing is left online. Every device keeps its progress. */
export async function turnOff() {
  const l = load(); if (!l) return
  await syncNow().catch(() => {})
  for (let i = 0; i < 4; i++) {
    const was = await pull(l.code)
    if (!was) break
    const k = await keys(l.code), all = await Promise.all(Array.from({ length: was.n }, async (_, i) => ({ delete: `${DOCS}/shares/${await k.at(i)}`, ...(i ? {} : { currentDocument: { updateTime: was.time } }) })))
    if (await commit(all, was.parcel.account)) break
    if (i === 3) throw Error('busy')
  }
  const now = load(); if (now) leave(now, 'off')
}
