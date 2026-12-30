import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import './style.css'
import notes from '../content/parent.json'
import { STRANDS, byId } from './lib/articles'
import { addDays, short } from './lib/dates'
import { BADGES, rank } from './lib/journey'
import { fetchReport, type Report } from './lib/share'
import { PLAN, type Kind } from './lib/store'

const NAMES: Record<Kind, string> = { read: 'Reading', words: 'Word review', speak: 'Speaking', listen: 'Listening' }
const KINDS = Object.keys(PLAN) as Kind[]
const N = notes as Record<string, { about: string; ask: string; hear: string }>
const ago = (iso: string) => { const m = Math.max(0, Math.round((Date.now() - +new Date(iso)) / 60e3))
  return m < 2 ? 'just now' : m < 60 ? `${m} minutes ago` : m < 1440 ? `${Math.round(m / 60)} hour${m < 90 ? '' : 's'} ago` : `${Math.round(m / 1440)} day${m < 2160 ? '' : 's'} ago` }

function Parent() {
  const code = location.hash.slice(1), [r, setR] = useState<Report | null | undefined>(), [err, setErr] = useState(false), [all, setAll] = useState(false)
  useEffect(() => {
    const load = () => { if (/^[a-z0-9]{32}$/.test(code)) fetchReport(code).then(x => { setR(x); setErr(false) }, () => setErr(true)); else setR(null) }
    load(); const f = () => { if (document.visibilityState === 'visible') load() }
    document.addEventListener('visibilitychange', f); return () => document.removeEventListener('visibilitychange', f)
  }, [])
  if (!r) return <section className="page"><h1>Reading progress</h1>
    {r === null ? <p>Sharing is off, or this link has been replaced. Ask for a new link from Settings in the reading app.</p>
      : err ? <p>The page couldn’t load. Check your connection, then open it again.</p> : <p role="status">Loading…</p>}</section>
  const k = rank(r.chars), reads = [...r.reads].sort((a, b) => b.date.localeCompare(a.date))
  // The report may be from an earlier week if the app hasn't been opened since.
  const today = new Date(), mon = addDays(`${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`, -((today.getDay() + 6) % 7))
  const n = r.weeks.find(w => w.week === mon)?.n ?? {}, total = (w: Partial<Record<Kind, number>>) => KINDS.reduce((t, x) => t + (w[x] ?? 0), 0)
  const plan = KINDS.reduce((t, x) => t + PLAN[x], 0), done = KINDS.reduce((t, x) => t + Math.min(PLAN[x], n[x] ?? 0), 0)
  const latest = reads.find(x => byId(x.id) && N[x.id])
  return <>
    <header className="hero"><div className="pitch"><p>This week, from {short(mon)}</p><h1>{done} of {plan} sessions done</h1><p>Last update from the app: {ago(r.at)}</p>{err && <p>Couldn’t refresh just now. This is the last copy.</p>}</div>
      <ul className="meter">{KINDS.map(x => <li key={x}><span>{NAMES[x]}</span><span className="pips">{Array.from({ length: PLAN[x] }, (_, i) => <i key={i} className={i < (n[x] ?? 0) ? 'on' : ''} />)}</span><b>{n[x] ?? 0} of {PLAN[x]}</b></li>)}</ul></header>
    <section className="page">
      {latest && <div className="talk"><h2>Something to ask tonight</h2><p>About <b lang="zh-Hans">{byId(latest.id)!.title}</b>, finished {short(latest.date)}. {N[latest.id].about}</p>
        <p className="zh" lang="zh-Hans">{byId(latest.id)!.discuss}</p><p>{N[latest.id].ask}</p><p><b>Listen for:</b> {N[latest.id].hear}</p></div>}
      <dl className="facts"><div><dt>Articles finished</dt><dd>{reads.length + r.own.length}</dd></div><div><dt>Characters read</dt><dd>{r.chars.toLocaleString('en-SG')}</dd></div><div><dt>Words saved</dt><dd>{r.words}</dd></div><div><dt>Words known</dt><dd>{r.known}</dd></div></dl>
      <p>Rank: <b><span lang="zh-Hans">{k.now.zh}</span> {k.now.en}</b>. Badges: <b>{Object.keys(r.badges).filter(b => BADGES.some(x => x.id === b)).length} of {BADGES.length}</b>.</p>
      <h2>Past 12 weeks</h2>
      <ul className="weeks" aria-label="Sessions each week">{Array.from({ length: 12 }, (_, i) => addDays(mon, (i - 11) * 7)).map((w, i) => { const t = total(r.weeks.find(x => x.week === w)?.n ?? {})
        return <li key={w} title={`Week of ${short(w)}: ${t} sessions`}><b>{t || ''}</b><i style={{ height: Math.min(1, t / plan) * 90 + 2 }} /><small>{i % 3 === 2 ? short(w) : ''}</small></li> })}</ul>
      <h2>Finished articles</h2>
      {reads.length ? <ul className="log2">{(all ? reads : reads.slice(0, 6)).map(x => { const a = byId(x.id); return a && <li key={x.id} className={a.strand}><details><summary><i lang="zh-Hans" aria-hidden="true">{STRANDS[a.strand].mark}</i><span><b lang="zh-Hans">{a.title}</b><br />{a.en}</span><small>{short(x.date)}</small></summary>
        {N[x.id] && <><p>{N[x.id].about}</p><p className="zh" lang="zh-Hans">{a.discuss}</p><p>{N[x.id].ask}</p><p><b>Listen for:</b> {N[x.id].hear}</p></>}</details></li> })}</ul> : <p>No articles finished yet.</p>}
      {reads.length > 6 && <button className="btn line" onClick={() => setAll(!all)}>{all ? 'Show fewer' : `Show all ${reads.length}`}</button>}
      {r.own.length > 0 && <p>Also finished {r.own.length} article{r.own.length > 1 ? 's' : ''} added from elsewhere.</p>}
      <p className="fine">The app records what is tapped, not what is understood, so a chat about the story tells you more. The reader turned this page on and can turn it off in the app’s Settings.</p>
    </section></>
}
createRoot(document.getElementById('root')!).render(<Parent />)
