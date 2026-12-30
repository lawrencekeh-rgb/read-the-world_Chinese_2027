import { useEffect, useMemo, useRef, useState } from 'react'
import { ARTICLES, LEVELS, byId, suggest, textOf, type Article } from '../lib/articles'
import { iso } from '../lib/dates'
import { TOO_FAST, gaps, orders, pairs, shuffle, speed } from '../lib/games'
import { earned } from '../lib/journey'
import { get, set, uid, useStore, type Game, type State } from '../lib/store'
import stories from '../data/stories.json'

export const GAMES = {
  gap: { zh: '填空', en: 'Missing word', what: 'Pick the word the story used.' }, match: { zh: '配对', en: 'Match', what: 'Pair six words with their meanings.' },
  order: { zh: '排句', en: 'Rebuild the line', what: 'Put broken sentences back together.' }, speed: { zh: '速读', en: 'Speed read', what: 'Read against your own best time.' } } as const
type Quick = keyof typeof GAMES
const KEYS = Object.keys(GAMES) as Quick[]
export function record(game: Game, ref: string, score: number, max: number) {
  set(s => ({ plays: [...s.plays, { id: uid(), date: iso(), game, ref, score, max }].slice(-600) }))
  const got = earned(get()); if (got.length) set(s => ({ badges: { ...s.badges, ...Object.fromEntries(got.map(b => [b, iso()])) } }))
}
const lastRead = (s: State) => Object.entries(s.reads).filter(([id]) => byId(id)).sort((a, b) => a[1].date.localeCompare(b[1].date)).at(-1)?.[0]
const source = (s: State) => byId(lastRead(s) ?? '') ?? ARTICLES.find(a => a.level === 1)!
const speeds = (s: State) => s.plays.filter(p => p.game === 'speed')

export function Play() {
  const s = useStore(), [id, setId] = useState(() => source(s).id), read = ARTICLES.filter(a => s.reads[a.id] || a.id === id)
  const day = Math.floor(Date.now() / 864e5), today = KEYS[day % KEYS.length], done = s.plays.some(p => p.date === iso()), best = Math.max(0, ...speeds(s).map(p => p.score))
  return <section className="page">
    <h1 className="disp" lang="zh-Hans">挑战</h1>
    <div className="daily"><p>{done ? 'Today’s challenge is done. Another one is a bonus.' : 'Today’s challenge, about 3 minutes'}</p><h2><span lang="zh-Hans">{GAMES[today].zh}</span> {GAMES[today].en}</h2>
      <p>{GAMES[today].what}</p><a className="btn sun" href={`#play-${today}-${id}`}>{done ? 'Play again' : 'Start'}</a></div>
    {stories.map(x => { const all = Object.values(x.nodes as Record<string, { end?: unknown }>).filter(n => n.end).length, seen = new Set(s.plays.filter(p => p.game === 'story' && p.ref.startsWith(x.id + ':')).map(p => p.ref)).size
      return <a className="tale" key={x.id} href={'#story-' + x.id}><span>Choose your path</span><h2 lang="zh-Hans">{x.title}</h2><p>{x.en}. A door that wasn’t there yesterday. Read carefully, or fall through the floor.</p><b>{seen} of {all} endings found</b></a> })}
    <h2>Pick a challenge</h2>
    <label htmlFor="from">Use words and lines from</label>
    <select id="from" value={id} onChange={e => setId(e.target.value)}>{read.map(a => <option key={a.id} value={a.id}>{a.title}</option>)}</select>
    <p className="fine">Articles you’ve finished appear in this list.</p>
    <ul className="games">{KEYS.map(k => <li key={k}><a href={`#play-${k}-${id}`}><b><span lang="zh-Hans">{GAMES[k].zh}</span> {GAMES[k].en}</b><span>{GAMES[k].what}</span>{k === 'speed' && best > 0 && <small>Best: {best} characters a minute</small>}</a></li>)}</ul>
  </section>
}

export function Round({ game, id }: { game: Quick; id: string }) {
  const a = byId(id), [n, setN] = useState(0)
  if (!a) return <section className="page"><h1>Challenge not found</h1><a href="#play">Choose another one</a></section>
  const G = { match: Match, gap: Gaps, order: Order, speed: Speed }[game]
  return <section className="page round"><p><a href="#play">Challenges</a></p><h1><span lang="zh-Hans">{GAMES[game].zh}</span> {GAMES[game].en}</h1><p lang="zh-Hans">{a.title}</p><G key={n} a={a} again={() => setN(n + 1)} /></section>
}
type P = { a: Article; again: () => void }
function Result({ a, game, score, max, again, children }: P & { game: Quick; score: number; max: number; children?: React.ReactNode }) {
  const s = useStore(), ref = useRef<HTMLHeadingElement>(null), other = KEYS[(KEYS.indexOf(game) + 1) % KEYS.length], next = suggest(s), strong = max > 1 && score / max >= 0.8
  useEffect(() => { ref.current?.focus() }, [])
  const up = strong && a.level < 3 ? ARTICLES.find(x => !s.reads[x.id] && x.level === a.level + 1 && x.strand === a.strand) ?? ARTICLES.find(x => !s.reads[x.id] && x.level === a.level + 1) : undefined
  return <div className="result"><h2 tabIndex={-1} ref={ref}>{children ?? `${score} of ${max} right`}</h2>
    {up ? <p>You’re ready for something {LEVELS[up.level] === 'Long' ? 'longer' : 'a step up'}: <a lang="zh-Hans" href={'#a-' + up.id}>{up.title}</a></p> : !s.reads[a.id] ? <p>These lines come from an article you haven’t finished. <a href={'#a-' + a.id}>Read it</a>, then beat this score.</p> : next && <p>Next to read: <a lang="zh-Hans" href={'#a-' + next.id}>{next.title}</a></p>}
    <div className="row"><button className="btn sun" onClick={again}>Play again</button><a className="btn line" href={`#play-${other}-${a.id}`}>Try {GAMES[other].en.toLowerCase()}</a></div></div>
}
function Match({ a, again }: P) {
  const [set1] = useState(() => { const p = pairs(a); return { p, right: shuffle(p) } }), [l, setL] = useState(''), [ok, setOk] = useState<string[]>([]), [slip, setSlip] = useState<string[]>([]), [bad, setBad] = useState('')
  const pick = (w: string) => {
    if (!l) return
    if (w === l) { const now = [...ok, w]; setOk(now); setL(''); setBad(''); if (now.length === set1.p.length) record('match', a.id, set1.p.length - slip.length, set1.p.length) }
    else { setBad(w); if (!slip.includes(l)) setSlip([...slip, l]) }
  }
  if (ok.length === set1.p.length) return <Result a={a} again={again} game="match" score={set1.p.length - slip.length} max={set1.p.length} />
  return <><p>Tap a word, then its meaning.</p><div className="match"><div>{set1.p.map(x => <button key={x.w} lang="zh-Hans" disabled={ok.includes(x.w)} aria-pressed={l === x.w} onClick={() => { setL(x.w); setBad('') }}>{x.w}</button>)}</div>
    <div>{set1.right.map(x => <button key={x.w} disabled={ok.includes(x.w) || !l} className={bad === x.w ? 'wrong' : ''} onClick={() => pick(x.w)}>{x.m}</button>)}</div></div><p role="status">{bad ? 'Not that one. Try another meaning.' : ''}</p></>
}
function Gaps({ a, again }: P) {
  const [q] = useState(() => gaps(a)), [i, setI] = useState(0), [pick, setPick] = useState(''), [score, setScore] = useState(0), g = q[i]
  if (!g) return <Result a={a} again={again} game="gap" score={score} max={q.length} />
  const next = () => { if (i === q.length - 1) record('gap', a.id, score, q.length); setPick(''); setI(i + 1) }
  return <><p>{i + 1} of {q.length}. Which word did the story use?</p><p className="sent" lang="zh-Hans">{g.before}<b className={pick ? 'full' : ''}>{pick ? g.answer : '＿＿'}</b>{g.after}</p>
    <div className="opts">{g.options.map(o => <button key={o} lang="zh-Hans" disabled={!!pick} className={pick && o === g.answer ? 'right' : pick === o ? 'wrong' : ''} onClick={() => { setPick(o); if (o === g.answer) setScore(score + 1) }}>{o}</button>)}</div>
    <p role="status">{pick ? (pick === g.answer ? 'Right.' : `The story used ${g.answer}: ${a.words.find(w => w[0] === g.answer)?.[2] ?? ''}`) : ''}</p>{pick && <button className="btn sun big" autoFocus onClick={next}>{i === q.length - 1 ? 'See score' : 'Next'}</button>}</>
}
function Order({ a, again }: P) {
  const [q] = useState(() => orders(a).map(p => ({ p, mix: (() => { let m = shuffle(p); while (m.join() === p.join()) m = shuffle(p); return m })() }))), [i, setI] = useState(0), [got, setGot] = useState<string[]>([]), [seen, setSeen] = useState(false), [score, setScore] = useState(0), [slip, setSlip] = useState(false)
  const g = q[i]
  if (!g) return <Result a={a} again={again} game="order" score={score} max={q.length} />
  const full = got.length === g.p.length, right = full && got.join('') === g.p.join('')
  const next = () => { const sc = score + (slip || seen ? 0 : 1); setScore(sc); if (i === q.length - 1) record('order', a.id, sc, q.length); setGot([]); setSeen(false); setSlip(false); setI(i + 1) }
  // Wrong pieces go back; the ones already in the right place stay.
  const retry = () => { const n = got.findIndex((x, k) => x !== g.p[k]); setSlip(true); setGot(got.slice(0, n)) }
  return <><p>{i + 1} of {q.length}. Tap the pieces in the order the story tells it.</p><p className="sent slot" lang="zh-Hans" aria-live="polite">{got.join('') || '…'}</p>
    {!full && <div className="opts">{g.mix.filter(x => !got.includes(x)).map(x => <button key={x} lang="zh-Hans" onClick={() => setGot([...got, x])}>{x}</button>)}</div>}
    {right ? <><p role="status">That’s the line.</p><button className="btn sun big" autoFocus onClick={next}>{i === q.length - 1 ? 'See score' : 'Next'}</button></>
      : full ? <><p role="status">Not quite. The pieces that fit will stay.</p><button className="btn sun" onClick={retry}>Fix it</button></>
        : <div className="row">{got.length > 0 && <button className="btn line" onClick={() => setGot(got.slice(0, -1))}>Undo</button>}<button className="btn line" onClick={() => { setSeen(true); let n = got.findIndex((x, k) => x !== g.p[k]); if (n < 0) n = got.length; setGot(g.p.slice(0, n + 1)) }}>Hint</button></div>}</>
}
function Speed({ a, again }: P) {
  const s = useStore(), start = useRef(0), [ms, setMs] = useState(0), [on, setOn] = useState(false), [fin, setFin] = useState<'' | 'yes' | 'no'>(''), text = useMemo(() => textOf(a), [a])
  const [old] = useState(() => Math.max(0, ...speeds(s).map(p => p.score))), cpm = ms ? speed(a.chars, ms) : 0, fast = cpm > TOO_FAST
  if (!on && !ms) return <><p>{a.chars} characters. Read at a pace where you still understand, because one question follows. Reading the same article again is a good way to get faster.</p>{old > 0 && <p>Your best: <b>{old}</b> characters a minute.</p>}<button className="btn sun big" onClick={() => { start.current = performance.now(); setOn(true); scrollTo(0, 0) }}>Start reading</button></>
  if (on) return <><div className="text" lang="zh-Hans" style={{ fontSize: s.settings.size }}>{text.map((p, i) => <p key={i}>{p}</p>)}</div><button className="btn sun big" onClick={() => { setMs(performance.now() - start.current); setOn(false); scrollTo(0, 0) }}>Finished</button></>
  if (fast) return <div className="result"><h2>That was too quick to count</h2><p>Take your time and read every line. Your own pace is the one to beat.</p><button className="btn sun" onClick={again}>Try again</button></div>
  if (!fin) return <><h2 lang="zh-Hans">{a.quiz.q}</h2><div className="opts tall">{a.quiz.options.map((o, i) => <button key={o} lang="zh-Hans" onClick={() => { const ok = i === a.quiz.answer; setFin(ok ? 'yes' : 'no'); if (ok) record('speed', a.id, cpm, 1) }}>{o}</button>)}</div></>
  return <Result a={a} again={again} game="speed" score={1} max={1}>{fin === 'no' ? 'Fast, but the answer slipped by' : <>{cpm} characters a minute{old && cpm > old ? '. A new best!' : ''}</>}</Result>
}
