// Sharing with a parent. Off until the reader turns it on, and always visible in the app while on.
import { useSyncExternalStore } from 'react'
import config from '../data/share-config.json'
import { ARTICLES } from './articles'
import { addDays, monday } from './dates'
import { charsRead } from './journey'
import { KNOWN_GAP } from './srs'
import { PLAN, get, watch, type Kind, type State } from './store'

const env = import.meta.env, project = env.VITE_SHARE_PROJECT ?? config.projectId, apiKey = env.VITE_SHARE_KEY ?? config.apiKey
const emu = env.VITE_SHARE_EMULATOR as string | undefined
const AUTH = emu ? `http://${emu}:9099/identitytoolkit.googleapis.com` : 'https://identitytoolkit.googleapis.com'
const TOKEN = emu ? `http://${emu}:9099/securetoken.googleapis.com` : 'https://securetoken.googleapis.com'
const STORE = `${emu ? `http://${emu}:8080` : 'https://firestore.googleapis.com'}/v1/projects/${project}/databases/(default)/documents/shares/`
export const available = !!project && !!apiKey

/** Everything a parent can see. Name, questions, scores and pasted articles are left out on purpose. */
export interface Report {
  v: 1; at: string; week: string; reads: { id: string; date: string }[]; own: string[]
  weeks: { week: string; n: Partial<Record<Kind, number>> }[]; chars: number; words: number; known: number; badges: Record<string, string>
}
export function report(s: State, now = new Date()): Report {
  const week = monday(), ids = new Set(ARTICLES.map(a => a.id)), all = Object.entries(s.reads)
  return {
    v: 1, at: now.toISOString(), week,
    reads: all.filter(([id]) => ids.has(id)).map(([id, r]) => ({ id, date: r.date })),
    own: all.filter(([id]) => !ids.has(id)).map(([, r]) => r.date).slice(-50),
    weeks: Array.from({ length: 12 }, (_, i) => addDays(week, (i - 11) * 7)).map(w => ({
      week: w, n: Object.fromEntries((Object.keys(PLAN) as Kind[]).map(k => [k, s.sessions.filter(x => x.week === w && x.kind === k).length]).filter(x => x[1])) })),
    chars: charsRead(s), words: s.words.length, known: s.words.filter(w => w.gap >= KNOWN_GAP).length, badges: s.badges,
  }
}
export async function fetchReport(code: string): Promise<Report | null> {
  const r = await fetch(STORE + code + '?key=' + apiKey, { cache: 'no-store' })
  if (r.status === 404) return null
  if (!r.ok) throw Error('read ' + r.status)
  return JSON.parse((await r.json()).fields.data.stringValue)
}

// --- This phone's side. Kept apart from the reading data, so it is never in a backup. ---
interface Link { code: string; refresh: string; uid: string }
export type ShareState = { code: string; status: 'off' | 'busy' | 'on' | 'waiting' }
const KEY = 'read-the-world-share'
let link: Link | null = null, view: ShareState = { code: '', status: 'off' }, token = { id: '', until: 0 }
try { link = JSON.parse(localStorage.getItem(KEY) ?? 'null'); if (link) view = { code: link.code, status: 'on' } } catch { /* not sharing */ }
const subs = new Set<() => void>(), show = (v: ShareState) => { view = v; subs.forEach(f => f()) }
export const useShare = () => useSyncExternalStore(f => { subs.add(f); return () => { subs.delete(f) } }, () => view)

const post = async (url: string, body: string, type: string) => {
  const r = await fetch(url, { method: 'POST', headers: { 'content-type': type }, body }); if (!r.ok) throw Error('auth ' + r.status); return r.json()
}
async function bearer(l: Link) {
  if (token.id && Date.now() < token.until) return token.id
  const t = await post(`${TOKEN}/v1/token?key=${apiKey}`, 'grant_type=refresh_token&refresh_token=' + encodeURIComponent(l.refresh), 'application/x-www-form-urlencoded')
  token = { id: t.id_token, until: Date.now() + (Number(t.expires_in) - 300) * 1000 }
  return token.id
}
async function put(l: Link) {
  const body = { fields: { owner: { stringValue: l.uid }, data: { stringValue: JSON.stringify(report(get())) } } }
  const r = await fetch(STORE + l.code, { method: 'PATCH', headers: { authorization: 'Bearer ' + await bearer(l), 'content-type': 'application/json' }, body: JSON.stringify(body) })
  if (!r.ok) throw Error('write ' + r.status)
}
let timer = 0, sending = false, again = false
async function send() {
  const l = link
  if (!l) return
  if (sending) { again = true; return }
  sending = true
  try { await put(l); if (link === l) show({ code: l.code, status: 'on' }) } catch { if (link === l) show({ code: l.code, status: 'waiting' }) }
  sending = false
  if (again) { again = false; send() }
}
/** Sends an update shortly after anything changes, when the app opens, and when the phone is back online. */
export function startSharing() {
  if (!available) return
  watch(() => { if (link) { clearTimeout(timer); timer = window.setTimeout(send, 2500) } })
  addEventListener('online', send)
  document.addEventListener('visibilitychange', send)
  send()
}
const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(32)), b => 'abcdefghijklmnopqrstuvwxyz234567'[b % 32]).join('')
export async function turnOn() {
  show({ code: '', status: 'busy' })
  try {
    const u = await post(`${AUTH}/v1/accounts:signUp?key=${apiKey}`, '{"returnSecureToken":true}', 'application/json')
    const l = { code: newCode(), refresh: u.refreshToken, uid: u.localId }
    token = { id: u.idToken, until: Date.now() + 50 * 60e3 }
    await put(l); localStorage.setItem(KEY, JSON.stringify(l)); link = l; show({ code: l.code, status: 'on' })
  } catch (e) { link = null; show({ code: '', status: 'off' }); throw e }
}
/** Deletes the shared copy first, so "off" always means nothing is left online. */
export async function turnOff() {
  const l = link
  if (!l) return
  clearTimeout(timer); link = null
  try {
    const r = await fetch(STORE + l.code, { method: 'DELETE', headers: { authorization: 'Bearer ' + await bearer(l) } })
    if (!r.ok && r.status !== 404) throw Error('delete ' + r.status)
    localStorage.removeItem(KEY); token = { id: '', until: 0 }; show({ code: '', status: 'off' })
  } catch (e) { link = l; show({ code: l.code, status: 'on' }); throw e }
}
export const parentLink = (code: string) => new URL('./parent.html#' + code, location.href).href
