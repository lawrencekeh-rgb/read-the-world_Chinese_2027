import { useState } from 'react'
import { ARTICLES, LEVELS, STRANDS, byId, suggest, surprise } from '../lib/articles'
import { addDays, iso, monday, short } from '../lib/dates'
import { isDue } from '../lib/srs'
import { PLAN, count, set, tick, untick, useStore, type Kind } from '../lib/store'
import { weekTasks } from '../data/tasks'
import { Island } from '../Island'
import { go } from '../App'

const ROWS: [Kind, string, string, string][] = [
  ['read', '阅读', 'Read', '15 min each'], ['words', '生词', 'Review words', '10 min each'],
  ['write', '写作', 'Write', '30 min'], ['speak', '口语', 'Speak', '20 min'], ['listen', '听力', 'Listen', '15 min']]
const han = (t: string) => (t.match(/[\u3400-\u9fff]/g) ?? []).length

export function Today() {
  const s = useStore(), next = suggest(s), due = s.words.filter(w => isDue(w)).length, wk = monday()
  const last = Object.entries(s.reads).sort((a, b) => a[1].date.localeCompare(b[1].date)).map(([id]) => byId(id)).filter(Boolean).at(-1)
  // Keep the week's question fixed once writing has begun, even if more articles are read.
  const [first] = useState(last)
  const key = 'w-' + wk, topic = s.drafts[key + '-q'] || first?.discuss
  const t = weekTasks(topic), draft = s.drafts[key] ?? ''
  const [name, setName] = useState('')
  const call = (n: string) => set(d => ({ settings: { ...d.settings, name: n.trim() } }))
  const [open, setOpen] = useState<Kind | null>(null)
  const listen = ARTICLES.find(a => !s.reads[a.id] && a.level === 1 && a.id !== next?.id) ?? ARTICLES.find(a => a.level === 1)!
  const start: Record<Kind, () => void> = {
    read: () => go(next ? 'a-' + next.id : 'read'), words: () => go('words'), listen: () => go('listen-' + listen.id),
    write: () => setOpen(open === 'write' ? null : 'write'), speak: () => setOpen(open === 'speak' ? null : 'speak') }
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
      </div>
      <Island s={s} />
    </header>
    <section className="page">
      {s.settings.name === undefined && <form className="ask" onSubmit={e => { e.preventDefault(); if (name.trim()) call(name) }}>
        <label htmlFor="name">What should we call you?</label>
        <div className="inline"><input id="name" autoComplete="off" maxLength={30} value={name} onChange={e => setName(e.target.value)} />
          <button className="btn">Save name</button><button type="button" className="btn line" onClick={() => call('')}>Skip</button></div>
        <p className="fine">Your name is saved with your own data and isn’t shown to anyone else who opens this link.</p></form>}
      <h2>This week <small>{short(wk)} to {short(addDays(wk, 6))}</small></h2>
      <ul className="week">{ROWS.map(([k, zh, en, mins]) => {
        const n = count(s, k), goal = PLAN[k]
        return <li key={k} className={n >= goal ? 'done' : ''}>
          <button className="go" onClick={start[k]} aria-expanded={k === 'write' || k === 'speak' ? open === k : undefined}>
            <b><span className="disp" lang="zh-Hans">{zh}</span> {en}</b>
            <span>{k === 'words' && due ? `${due} due now` : k === 'write' ? `${t.write.kind}, ${mins}` : mins}</span></button>
          <span className="ticks">{Array.from({ length: Math.max(goal, n) }, (_, i) =>
            <button key={i} className={'tick' + (i < n ? ' on' : '')} aria-pressed={i < n}
              aria-label={`${en} session ${i + 1} of ${goal}`} onClick={() => i < n ? untick(k) : tick(k)}><i /></button>)}</span>
          {open === 'write' && k === 'write' && <div className="task">
            <p className="zh" lang="zh-Hans">{t.write.zh}</p><p>{t.write.en}</p>
            <ul>{t.write.tips.map(x => <li key={x}>{x}</li>)}</ul>
            <label htmlFor="draft">Your writing</label>
            <textarea id="draft" lang="zh-Hans" rows={9} value={draft} onChange={e => { const v = e.target.value; set(d => ({ drafts: { ...d.drafts, [key]: v, ...(topic && !d.drafts[key + '-q'] ? { [key + '-q']: topic } : {}) } })) }} />
            <p><b>{han(draft)}</b> of {t.write.min} characters. Saved as you type.</p>
            {n < goal && <button className="btn" onClick={() => { tick('write'); setOpen(null) }}>Finish writing</button>}
          </div>}
          {open === 'speak' && k === 'speak' && <div className="task">
            <p className="zh" lang="zh-Hans">{t.speak.zh}</p><p>{t.speak.en}</p>
            <ul><li>Say your main point in one sentence first.</li><li>Give a reason, then an example from something you read.</li><li>Do it twice. The second time, use fewer pauses.</li></ul>
            {n < goal && <button className="btn" onClick={() => { tick('speak'); setOpen(null) }}>Finish speaking</button>}
          </div>}
        </li>
      })}</ul>
      <p className="fine">Tap a square to tick it, and tap again to undo. Every Monday starts fresh, so missed sessions don’t pile up.</p>
      {stale && <p className="note">It’s time for a backup. <a href="#progress">Export one from Progress</a>, so your words and scores are safe if this phone is lost.</p>}
    </section>
  </>
}
