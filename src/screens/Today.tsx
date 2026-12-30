import { useState } from 'react'
import { ARTICLES, LEVELS, STRANDS, suggest, surprise } from '../lib/articles'
import { addDays, iso, monday, short } from '../lib/dates'
import { isDue } from '../lib/srs'
import { PLAN, count, set, tick, untick, useStore, type Kind } from '../lib/store'
import { useShare } from '../lib/share'
import { speakTask } from '../data/tasks'
import { Island } from '../Island'
import { charsRead, isNew, rank, run } from '../lib/journey'
import { go } from '../App'

const ROWS: [Kind, string, string, string][] = [
  ['read', '阅读', 'Read', '15 min each'], ['words', '生词', 'Review words', '10 min each'],
  ['speak', '口语', 'Speak', '20 min'], ['listen', '听力', 'Listen', '15 min']]

export function Today() {
  const s = useStore(), next = suggest(s), due = s.words.filter(w => isDue(w)).length, wk = monday()
  const t = speakTask(), sharing = useShare()
  const r = rank(charsRead(s)), fresh = ARTICLES.filter(a => isNew(s, a.id, iso())), streak = run(s)
  const ticked = ROWS.reduce((n, [k]) => n + Math.min(PLAN[k], count(s, k)), 0), all = ROWS.reduce((n, [k]) => n + PLAN[k], 0)
  const [name, setName] = useState('')
  const call = (n: string) => set(d => ({ settings: { ...d.settings, name: n.trim() } }))
  const [open, setOpen] = useState(false)
  const listen = ARTICLES.find(a => !s.reads[a.id] && a.level === 1 && a.id !== next?.id) ?? ARTICLES.find(a => a.level === 1)!
  const start: Record<Kind, () => void> = {
    read: () => go(next ? 'a-' + next.id : 'read'), words: () => go('words'), listen: () => go('listen-' + listen.id), speak: () => setOpen(!open) }
  const stale = Object.keys(s.reads).length > 2 && (!s.backupAt || s.backupAt < addDays(iso(), -14))
  return <>
    <header className="hero">
      <div className="pitch">
        <h1 className="disp" lang="zh-Hans">读世界</h1>
        {s.settings.name && <p className="hello"><span lang="zh-Hans">你好，</span>{s.settings.name}<span lang="zh-Hans">！</span></p>}
        {next ? <>
          <p>Next up in {STRANDS[next.strand].en}</p>
          <h2 lang="zh-Hans"><a href={'#a-' + next.id}>{next.title}</a></h2>
          <p>{next.en}</p>
          <div className="row"><a className="btn sun" href={'#a-' + next.id}>Read this</a>
            <button className="btn ghost" onClick={() => go('a-' + surprise(s).id)}>Surprise me</button></div>
          <p className="fine">{LEVELS[next.level]}, {next.chars} characters</p>
        </> : <><h2>You’ve lit the whole island</h2><p>All {ARTICLES.length} articles are read. Add your own from the Read tab.</p>
          <div className="row"><a className="btn sun" href="#read">Add an article</a></div></>}
        <a className="rank" href="#progress"><b><span lang="zh-Hans">{r.now.zh}</span> {r.now.en}</b><span>{r.next ? `${r.left.toLocaleString('en-SG')} characters to ${r.next.en}` : 'Top rank reached'}</span><i><i style={{ width: r.part * 100 + '%' }} /></i></a>
      </div>
      <Island s={s} />
    </header>
    <section className="page">
      {s.settings.name === undefined && <form className="ask" onSubmit={e => { e.preventDefault(); if (name.trim()) call(name) }}>
        <label htmlFor="name">What should we call you?</label>
        <div className="inline"><input id="name" autoComplete="off" maxLength={30} value={name} onChange={e => setName(e.target.value)} />
          <button className="btn">Save name</button><button type="button" className="btn line" onClick={() => call('')}>Skip</button></div>
        <p className="fine">Your name is saved with your own data and isn’t shown to anyone else who opens this link.</p></form>}
      {fresh.length > 0 && <div className="fresh"><h2>{fresh.length === 1 ? 'A new article has landed' : `${fresh.length} new articles have landed`}</h2>
        <ul>{fresh.slice(0, 3).map(a => <li key={a.id}><a lang="zh-Hans" href={'#a-' + a.id}>{a.title}</a></li>)}</ul></div>}
      <a className="quick" href="#play"><b><span className="disp" lang="zh-Hans">挑战</span> Today’s challenge</b><span>{s.plays.some(p => p.date === iso()) ? 'Done for today. Play another if you like.' : 'About 3 minutes, or explore Level Zero.'}</span></a>
      <h2>This week <small>{short(wk)} to {short(addDays(wk, 6))}</small></h2>
      <ul className="week">{ROWS.map(([k, zh, en, mins]) => {
        const n = count(s, k), goal = PLAN[k]
        return <li key={k} className={n >= goal ? 'done' : ''}>
          <button className="go" onClick={start[k]} aria-expanded={k === 'speak' ? open : undefined}>
            <b><span className="disp" lang="zh-Hans">{zh}</span> {en}</b>
            <span>{k === 'words' && due ? `${due} due now` : mins}</span></button>
          <span className="ticks">{Array.from({ length: Math.max(goal, n) }, (_, i) =>
            <button key={i} className={'tick' + (i < n ? ' on' : '')} aria-pressed={i < n}
              aria-label={`${en} session ${i + 1} of ${goal}`} onClick={() => i < n ? untick(k) : tick(k)}><i /></button>)}</span>
          {open && k === 'speak' && <div className="task">
            <p className="zh" lang="zh-Hans">{t.zh}</p><p>{t.en}</p>
            <ul>{t.tips.map(x => <li key={x}>{x}</li>)}</ul>
            {n < goal && <button className="btn" onClick={() => { tick('speak'); setOpen(false) }}>Finish speaking</button>}
          </div>}
        </li>
      })}</ul>
      <p className="pep">{ticked >= all ? 'Full week. Every session done, and the rest is up to you.' : ticked === 0 ? 'Start with one 15-minute read. That’s all today needs.' : `${ticked} of ${all} sessions done.`}{streak > 1 && ` You’re on a ${streak}-week run.`}</p>
      <p className="fine">Tap a square to tick it, and tap again to undo. Every Monday starts fresh, so missed sessions don’t pile up.</p>
      {sharing.code && <p className="fine">Your reading progress is shared with a parent. <a href="#settings">See what’s shared</a></p>}
      {stale && <p className="note">It’s time for a backup. <a href="#settings">Export one from Settings</a>, so your words and scores are safe if this phone is lost.</p>}
    </section>
  </>
}
