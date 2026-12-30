import { useState } from 'react'
import { ARTICLES, LEVELS, STRANDS, surprise, type Strand } from '../lib/articles'
import { iso } from '../lib/dates'
import { get, remove, set, uid, useStore } from '../lib/store'
import { isNew } from '../lib/journey'
import { go } from '../App'

const KEYS = Object.keys(STRANDS) as Strand[]
export function Library() {
  const s = useStore()
  const [level, setLevel] = useState(0), [q, setQ] = useState(''), [adding, setAdding] = useState(false)
  const [msg, setMsg] = useState(''), [ask, setAsk] = useState('')
  const title = s.drafts['add-title'] ?? '', text = s.drafts['add-text'] ?? ''
  const draft = (k: string, v: string) => set(d => ({ drafts: { ...d.drafts, [k]: v } }))
  const list = ARTICLES.filter(a => (!level || a.level === level) &&
    (!q.trim() || (a.title + a.en + STRANDS[a.strand].en).toLowerCase().includes(q.trim().toLowerCase())))
  // Categories he has opened stay open next time, whatever length is chosen. Only a typed search shows every match.
  const open = s.settings.open ?? [], finding = !!q.trim()
  const show = (o: string[]) => set(d => ({ settings: { ...d.settings, open: o } }))
  const keep = (t: string, body: string) => { const id = uid(); set(d => ({ mine: [{ id, title: t, text: body, added: iso() }, ...d.mine] })); return id }
  const files = async (l: FileList | null) => {
    let ok = 0
    for (const f of l ?? []) {
      const [head, ...rest] = (await f.text()).replace(/^\uFEFF/, '').trim().split(/\r?\n/)
      if (f.size < 200000 && /[\u3400-\u9fff]/.test(rest.join(''))) { keep(head.trim().slice(0, 80), rest.join('\n').trim()); ok++ }
    }
    setMsg(ok ? `Added ${ok} article${ok > 1 ? 's' : ''}.` : 'No article was added. Use a text file with the title on the first line and Chinese text below it.')
  }
  return <section className="page">
    <div className="top"><h1 className="disp" lang="zh-Hans">阅读</h1><button className="btn sun" onClick={() => go('a-' + surprise(get()).id)}>Surprise me</button></div>
    <div className="filters">
      <div className="chips" role="group" aria-label="Length">{[1, 2, 3].map(l => <button key={l} aria-pressed={level === l} onClick={() => setLevel(level === l ? 0 : l)}>{LEVELS[l as 1]}</button>)}</div>
      <input id="find" type="search" placeholder="Search titles" aria-label="Search titles" value={q} onChange={e => setQ(e.target.value)} />
    </div>
    {!finding && <button className="btn line" onClick={() => show(open.length ? [] : KEYS)}>{open.length ? <><span lang="zh-Hans">全藏</span> Hide all</> : <><span lang="zh-Hans">全显</span> Show all</>}</button>}
    {KEYS.map(k => { const l = list.filter(a => a.strand === k), on = finding || open.includes(k), fresh = l.filter(a => isNew(s, a.id, iso())).length
      return l.length > 0 && <section key={k} className={'group ' + k}>
        <h2><button aria-expanded={on} disabled={finding} onClick={() => show(on ? open.filter(x => x !== k) : [...open, k])}>
          <i lang="zh-Hans" aria-hidden="true">{STRANDS[k].mark}</i><span><b>{STRANDS[k].en}</b><small>{finding ? `${l.length} found` : `${l.filter(a => s.reads[a.id]).length} of ${l.length} read`}{!on && fresh > 0 && <em>{fresh} new</em>}</small></span>
          {!finding && <span className="flip"><span lang="zh-Hans">{on ? '藏' : '显'}</span> {on ? 'Hide' : 'Show'}</span>}</button></h2>
        {on && <ul className="shelf">{l.map(a => <li key={a.id} className={a.strand + (s.reads[a.id] ? ' read' : '')}>
          <a href={'#a-' + a.id}><i lang="zh-Hans" aria-hidden="true">{STRANDS[a.strand].mark}</i>
            <b lang="zh-Hans">{a.title}</b><span>{a.en}</span><small>{isNew(s, a.id, iso()) && <em>New</em>}{s.reads[a.id] ? 'Read' : LEVELS[a.level]}, {a.chars} characters</small></a></li>)}</ul>}
      </section> })}
    {!list.length && <p>No article matches. Clear the search or choose another length.</p>}

    <div className="two">
      <section><h2>My articles</h2>
        <p>Found something interesting in Chinese? Paste it here and tap any word to look it up.</p>
        {s.mine.length > 0 && <ul className="lines">{s.mine.map(m => <li key={m.id}><a lang="zh-Hans" href={'#mine-' + m.id}>{m.title}</a><button className="x" onClick={() => remove('mine', m.id)} aria-label={`Delete ${m.title}`}>Delete</button></li>)}</ul>}
        {adding ? <form onSubmit={e => { e.preventDefault(); const id = keep(title.trim(), text.trim()); set(d => ({ drafts: { ...d.drafts, 'add-title': '', 'add-text': '' } })); go('mine-' + id) }}>
          <label htmlFor="add-title">Title</label><input id="add-title" required maxLength={80} value={title} onChange={e => draft('add-title', e.target.value)} />
          <label htmlFor="add-text">Chinese text</label><textarea id="add-text" required rows={7} maxLength={20000} value={text} onChange={e => draft('add-text', e.target.value)} />
          <div className="row"><button className="btn">Save article</button><button type="button" className="btn line" onClick={() => setAdding(false)}>Close</button></div>
        </form> : <div className="row"><button className="btn" onClick={() => setAdding(true)}>Paste an article</button>
          <label className="btn line file">Add text files<input type="file" accept=".txt,text/plain" multiple onChange={e => { files(e.target.files); e.target.value = '' }} /></label></div>}
        <p role="status">{msg}</p>
      </section>
      <section><h2><span lang="zh-Hans">我的问题</span> My questions</h2>
        <p>Curious about something? Save it here. These make good ideas for new articles.</p>
        <form className="inline" onSubmit={e => { e.preventDefault(); if (ask.trim()) { set(d => ({ questions: [{ id: uid(), text: ask.trim(), date: iso() }, ...d.questions] })); setAsk('') } }}>
          <input id="ask" aria-label="Your question" placeholder="I wonder why…" maxLength={200} value={ask} onChange={e => setAsk(e.target.value)} /><button className="btn">Save question</button></form>
        <ul className="lines">{s.questions.map(x => <li key={x.id}><span>{x.text}</span><button className="x" onClick={() => remove('questions', x.id)} aria-label={`Delete question: ${x.text}`}>Delete</button></li>)}</ul>
      </section>
    </div>
  </section>
}
