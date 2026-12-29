import { useState } from 'react'
import { iso, short } from '../lib/dates'
import { KNOWN_GAP, grade, isDue, newCard, type Card, type Grade } from '../lib/srs'
import { earned } from '../lib/journey'
import { canSpeak, speak } from '../lib/speak'
import { PLAN, count, dropWord, get, set, tick, useStore } from '../lib/store'

export function Words() {
  const s = useStore(), due = s.words.filter(w => isDue(w))
  const [queue, setQueue] = useState<string[] | null>(null), [shown, setShown] = useState(false), [seen, setSeen] = useState(0)
  const [q, setQ] = useState(''), [adding, setAdding] = useState(false)
  const f = (k: string) => s.drafts['word-' + k] ?? '', put = (k: string, v: string) => set(d => ({ drafts: { ...d.drafts, ['word-' + k]: v } }))
  const start = (l: Card[]) => { setQueue(l.slice(0, 20).map(w => w.id)); setShown(false); setSeen(0) }
  const card = queue?.map(id => s.words.find(w => w.id === id)).find(Boolean)
  const mark = (g: Grade) => {
    if (!card) return
    set(d => ({ words: d.words.map(w => w.id === card.id ? (isDue(w) || g === 'again' ? grade(w, g) : w) : w) }))
    const rest = queue!.filter(id => id !== card.id)
    // A missed word comes round again before the session ends.
    const next = g === 'again' ? [...rest, card.id] : rest
    setQueue(next); setShown(false); setSeen(seen + 1)
    const badges = earned(get())
    if (badges.length) set(d => ({ badges: { ...d.badges, ...Object.fromEntries(badges.map(b => [b, iso()])) } }))
    const today = get().sessions.some(x => x.kind === 'words' && x.date === iso())
    if (!next.length && !today && count(get(), 'words') < PLAN.words) tick('words')
  }
  if (queue) return <section className="page drill">{card ? <>
    <p>{queue.length} left</p>
    <div className="card"><h1 lang="zh-Hans">{card.w}</h1>
      {shown ? <><p className="py"><b>{card.p}</b></p><p>{card.m}</p>{card.ex && <p className="zh" lang="zh-Hans">{card.ex}</p>}
        {canSpeak() && <button className="btn line" onClick={() => speak([card.w, card.ex ?? ''].filter(Boolean), 0.75)}>Hear it</button>}</>
        : <p>Say it aloud and think of its meaning.</p>}</div>
    {shown ? <div className="grades"><button className="btn line" onClick={() => mark('again')}>Forgot</button><button className="btn" onClick={() => mark('good')}>Got it</button><button className="btn sun" onClick={() => mark('easy')}>Easy</button></div>
      : <button className="btn sun big" onClick={() => setShown(true)}>Show answer</button>}
    <button className="x" onClick={() => setQueue(null)}>Stop for now</button>
  </> : <><h1>Session done</h1><p>You answered {seen} card{seen === 1 ? '' : 's'}. Words you know will come back later, just before you’d forget them.</p><button className="btn sun" onClick={() => setQueue(null)}>Back to my words</button></>}</section>
  const list = s.words.filter(w => !q || (w.w + w.m + w.p).toLowerCase().includes(q.toLowerCase())).sort((a, b) => a.due.localeCompare(b.due))
  const ready = f('w').trim() && f('p').trim() && f('m').trim()
  return <section className="page">
    <div className="top"><h1 className="disp" lang="zh-Hans">生词</h1><button className="btn line" onClick={() => setAdding(!adding)}>{adding ? 'Close' : 'Add a word'}</button></div>
    {adding && <form onSubmit={e => { e.preventDefault(); if (!ready) return
      const c = newCard({ w: f('w').trim(), p: f('p').trim(), m: f('m').trim(), ex: f('e').trim() })
      set(d => ({ words: [...d.words.filter(w => w.id !== c.id), c], drafts: { ...d.drafts, 'word-w': '', 'word-p': '', 'word-m': '', 'word-e': '' } })) }}>
      <label htmlFor="nw">Word or phrase</label><input id="nw" lang="zh-Hans" required maxLength={30} value={f('w')} onChange={e => put('w', e.target.value)} />
      <label htmlFor="np">Pinyin</label><div className="inline"><input id="np" required maxLength={80} value={f('p')} onChange={e => put('p', e.target.value)} />
        <button type="button" className="btn line" disabled={!f('w').trim()} onClick={() => import('pinyin-pro').then(m => put('p', m.pinyin(f('w').trim(), { toneSandhi: false })))}>Fill in pinyin</button></div>
      <label htmlFor="nm">Meaning</label><input id="nm" required maxLength={140} value={f('m')} onChange={e => put('m', e.target.value)} />
      <label htmlFor="ne">Example sentence (optional)</label><input id="ne" lang="zh-Hans" maxLength={200} value={f('e')} onChange={e => put('e', e.target.value)} />
      <button className="btn">Save word</button></form>}
    {s.words.length ? <>
      <div className="duebox"><p><strong>{due.length}</strong> due now</p>
        {due.length ? <button className="btn sun big" onClick={() => start(due)}>Review {Math.min(20, due.length)} word{due.length === 1 ? '' : 's'}</button>
          : <button className="btn sun big" onClick={() => start([...s.words].sort(() => Math.random() - .5).slice(0, 10))}>Practise early</button>}</div>
      <input id="findw" type="search" placeholder="Search your words" aria-label="Search your words" value={q} onChange={e => setQ(e.target.value)} />
      <ul className="lines words">{list.map(w => <li key={w.id}><span><b lang="zh-Hans">{w.w}</b> {w.p}<br />{w.m}</span>
        <small>{isDue(w) ? 'Due' : w.gap >= KNOWN_GAP ? 'Known' : short(w.due)}</small><button className="x" aria-label={`Delete ${w.w}`} onClick={() => dropWord(w)}>Delete</button></li>)}</ul></>
      : <div className="nothing"><h2>Your words start in an article</h2><p>Tap any word while you read, then save it. It will appear here with its sentence, ready to review.</p><a className="btn sun" href="#read">Choose an article</a></div>}
  </section>
}
