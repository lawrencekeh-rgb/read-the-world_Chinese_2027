import { useState } from 'react'
import { ARTICLES, STRANDS, byId, type Strand } from '../lib/articles'
import { short } from '../lib/dates'
import { KNOWN_GAP } from '../lib/srs'
import { BADGES, RANKS, activeWeeks, charsRead, rank, run } from '../lib/journey'
import { useStore } from '../lib/store'
import { Island } from '../Island'
import { Cube } from '../Cube'

export function Journey() {
  const s = useStore(), chars = charsRead(s), r = rank(chars), streak = run(s), [all, setAll] = useState(false)
  const reads = Object.entries(s.reads).sort((a, b) => b[1].date.localeCompare(a[1].date)), essays = Math.floor(chars / 300)
  const lit = ARTICLES.filter(a => s.reads[a.id]).length, name = s.settings.name
  const badges = [...BADGES].sort((a, b) => +!!s.badges[b.id] - +!!s.badges[a.id] || b.got(s) / b.goal - a.got(s) / a.goal)
  return <>
    <header className="hero mine"><div className="pitch">
      <p>{name ? `${name}’s rank` : 'Your rank'}</p>
      <h1><span lang="zh-Hans">{r.now.zh}</span> {r.now.en}</h1>
      <div className="rank"><span>{r.next ? `${r.left.toLocaleString('en-SG')} characters to ${r.next.en}` : 'Top rank reached'}</span><i><i style={{ width: r.part * 100 + '%' }} /></i></div>
      <p className="big"><strong>{chars.toLocaleString('en-SG')}</strong> characters read</p>
      <p>{essays > 0 ? `That’s as long as ${essays} exam composition${essays > 1 ? 's' : ''}.` : 'Finish an article and your first block goes up.'}</p>
    </div><Island s={s} /></header>
    <section className="page">
      <dl className="facts"><div><dt>Articles read</dt><dd>{reads.length}</dd></div><div><dt>Words saved</dt><dd>{s.words.length}</dd></div>
        <div><dt>Words known</dt><dd>{s.words.filter(w => w.gap >= KNOWN_GAP).length}</dd></div><div><dt>{streak > 1 ? 'Weeks in a row' : 'Active weeks'}</dt><dd>{streak > 1 ? streak : activeWeeks(s)}</dd></div></dl>

      <h2>Badges <small>{Object.keys(s.badges).length} of {BADGES.length}</small></h2>
      <ul className="badges">{badges.map(b => { const on = !!s.badges[b.id], n = Math.min(b.got(s), b.goal)
        return <li key={b.id} className={on ? 'on' : ''}><Cube mark={b.mark} strand={b.strand} on={on} /><b>{b.en}</b><span>{b.how}</span><small>{on ? `Earned ${short(s.badges[b.id])}` : `${n} of ${b.goal}`}</small></li> })}</ul>

      <h2>Topics explored <small>{lit} of {ARTICLES.length}</small></h2>
      <ul className="bars">{(Object.keys(STRANDS) as Strand[]).map(k => { const l = ARTICLES.filter(a => a.strand === k), n = l.filter(a => s.reads[a.id]).length
        return <li key={k} className={k}><span>{STRANDS[k].en}</span><span className="pips">{l.map((a, i) => <i key={a.id} className={i < n ? 'on' : ''} />)}</span><b>{n} of {l.length}</b></li> })}</ul>

      <h2>Everything I’ve read</h2>
      {reads.length ? <ul className="lines log">{(all ? reads : reads.slice(0, 8)).map(([id, x]) => { const a = byId(id), m = s.mine.find(i => i.id === id), t = a?.title ?? m?.title ?? x.title ?? 'My article'
        return <li key={id} className={a?.strand ?? 'own'}><i lang="zh-Hans" aria-hidden="true">{a ? STRANDS[a.strand].mark : '我'}</i><span>{a || m ? <a lang="zh-Hans" href={(a ? '#a-' : '#mine-') + id}>{t}</a> : <span lang="zh-Hans">{t}</span>}</span><small>{short(x.date)}</small></li> })}</ul>
        : <p>Nothing yet. <a href="#today">Start with today’s article</a>.</p>}
      {reads.length > 8 && <button className="btn line" onClick={() => setAll(!all)}>{all ? 'Show fewer' : `Show all ${reads.length}`}</button>}

      <h2>Ranks</h2>
      <ol className="ranks">{RANKS.map(x => <li key={x.en} className={chars >= x.at ? 'on' : ''} aria-current={x === r.now ? 'step' : undefined}><b><span lang="zh-Hans">{x.zh}</span> {x.en}</b><span>{x.at ? `${x.at.toLocaleString('en-SG')} characters` : 'Start here'}</span></li>)}</ol>
      <p className="fine">Ranks and badges are yours to keep, even when new articles are added.</p>
      <div className="row"><a className="btn line" href="#scores">Exam scores</a><a className="btn line" href="#settings">Settings, sync and backup</a></div>
    </section></>
}
