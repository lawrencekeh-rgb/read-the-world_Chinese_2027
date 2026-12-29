import { useEffect, useState } from 'react'
import { ARTICLES, STRANDS, type Strand } from '../lib/articles'
import { iso, short } from '../lib/dates'
import { KNOWN_GAP } from '../lib/srs'
import { COMPS, clean, get, merge, remove, set, uid, useStatus, useStore, type Comp, type Score } from '../lib/store'
import { average, byComp, pct, weakest } from '../lib/stats'

function Trend({ l }: { l: Score[] }) {
  const [at, setAt] = useState<number | null>(null)
  const W = 240, H = 64, x = (i: number) => l.length === 1 ? W / 2 : 6 + i * (W - 12) / (l.length - 1), y = (s: Score) => H - 6 - pct(s) / 100 * (H - 12)
  const near = (e: React.PointerEvent<SVGSVGElement>) => { const b = e.currentTarget.getBoundingClientRect(), px = (e.clientX - b.left) / b.width * W
    setAt(l.reduce((n, _, i) => Math.abs(x(i) - px) < Math.abs(x(n) - px) ? i : n, 0)) }
  const s = l[at ?? l.length - 1]
  return <><svg viewBox={`0 0 ${W} ${H}`} className="trend" role="img" aria-label={l.map(i => `${short(i.date)} ${Math.round(pct(i))}%`).join(', ')} onPointerMove={near} onPointerDown={near} onPointerLeave={() => setAt(null)}>
    <path className="base" d={`M0 ${H - 6}H${W}M0 6H${W}`} /><path className="line" d={'M' + l.map((i, n) => `${x(n)} ${y(i)}`).join('L')} />
    {l.map((i, n) => <circle key={i.id} cx={x(n)} cy={y(i)} r={n === (at ?? l.length - 1) ? 5 : 3} />)}</svg>
    <small>{short(s.date)}: {s.score} of {s.max} ({Math.round(pct(s))}%)</small></>
}

export function Progress() {
  const s = useStore(), { cloud } = useStatus(), low = weakest(s)
  const lit = ARTICLES.filter(a => s.reads[a.id]).length, chars = Object.values(s.reads).reduce((t, r) => t + r.chars, 0)
  const [f, setF] = useState({ date: iso(), comp: 'writing' as Comp, score: '', max: '', mistake: '', next: '' })
  const [err, setErr] = useState(''), [msg, setMsg] = useState(''), [text, setText] = useState(''), [saver, setSaver] = useState<any>(null), [paste, setPaste] = useState('')
  useEffect(() => { (window as any).claude?.use?.('downloads').then(setSaver, () => {}) }, [])
  const up = (k: string) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })
  const add = (e: React.FormEvent) => {
    e.preventDefault(); const score = +f.score, max = +f.max
    if (!(max > 0) || !(score >= 0) || score > max) { setErr('The score must be between 0 and the maximum score.'); return }
    set(d => ({ scores: [...d.scores, { id: uid(), date: f.date, comp: f.comp, score, max, mistake: f.mistake.trim(), next: f.next.trim() }] }))
    setErr(''); setF({ ...f, score: '', mistake: '', next: '' })
  }
  const inClaude = !!(window as any).claude
  const exportAll = async () => {
    const data = JSON.stringify({ ...get(), backupAt: iso() }, null, 1), filename = `read-the-world-${iso()}.json`
    const ok = () => { set(() => ({ backupAt: iso() })); setMsg('Backup exported.') }
    if (saver) { try { await saver.save({ filename, data }); ok(); return } catch { /* show the text instead */ } }
    else if (!inClaude) {
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type: 'application/json' })); a.download = filename; a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 5000); ok(); return
    }
    setText(data); setMsg('Copy this text and keep it somewhere safe, such as an email to yourself.')
  }
  const importText = (t: string) => {
    let o = null; try { o = clean(JSON.parse(t)) } catch { /* not ours */ }
    if (!o) { setMsg('That isn’t a backup from this app. Nothing was changed.'); return }
    const m = merge(get(), o); set(() => m); setPaste(''); setMsg('Backup imported. Its records were added to what was already here.')
  }
  const total = Object.values(s.weights).reduce((a, b) => a + b, 0)
  return <section className="page">
    <h1 className="disp" lang="zh-Hans">进步</h1>
    <dl className="facts"><div><dt>Articles read</dt><dd>{Object.keys(s.reads).length}</dd></div><div><dt>Characters read</dt><dd>{chars.toLocaleString('en-SG')}</dd></div>
      <div><dt>Words saved</dt><dd>{s.words.length}</dd></div><div><dt>Words known</dt><dd>{s.words.filter(w => w.gap >= KNOWN_GAP).length}</dd></div></dl>
    <h2>Topics explored <small>{lit} of {ARTICLES.length}</small></h2>
    <ul className="bars">{(Object.keys(STRANDS) as Strand[]).map(k => { const l = ARTICLES.filter(a => a.strand === k), n = l.filter(a => s.reads[a.id]).length
      return <li key={k} className={k}><span>{STRANDS[k].en}</span><span className="pips">{l.map((a, i) => <i key={a.id} className={i < n ? 'on' : ''} />)}</span><b>{n} of {l.length}</b></li> })}</ul>

    <h2>Exam practice</h2>
    {low.length > 0 ? <p>Your two lowest are <b>{COMPS.find(c => c.id === low[0])!.en}</b> and <b>{COMPS.find(c => c.id === low[1])!.en}</b>. Give them a little more time this week.</p>
      : <p>Log scores in at least three components to see which two need the most work.</p>}
    <div className="comps">{COMPS.map(c => { const l = byComp(s.scores, c.id), a = average(s.scores, c.id)
      return <div key={c.id} className={low.includes(c.id) ? 'low' : ''}><h3>{c.en}{low.includes(c.id) && <em>Needs work</em>}</h3>
        {a === null ? <p>No scores yet</p> : <><p><strong>{Math.round(a)}%</strong> {l.length === 1 ? 'from one score' : `average of last ${Math.min(3, l.length)} scores`}</p><Trend l={l.slice(-12)} /></>}<small>Worth {s.weights[c.id]}% of the exam</small></div> })}</div>
    <form className="score" onSubmit={add}><h3>Log a score</h3>
      <div className="wide"><label htmlFor="sc">Component</label><select id="sc" value={f.comp} onChange={up('comp')}>{COMPS.map(c => <option key={c.id} value={c.id}>{c.en}</option>)}</select></div>
      <div className="wide"><label htmlFor="sd">Date</label><input id="sd" type="date" required max={iso()} value={f.date} onChange={up('date')} /></div>
      <div><label htmlFor="ss">Score</label><input id="ss" inputMode="decimal" type="number" step="any" min="0" required value={f.score} onChange={up('score')} /></div>
      <div><label htmlFor="sm">Maximum score</label><input id="sm" inputMode="decimal" type="number" step="any" min="0" required value={f.max} onChange={up('max')} /></div>
      <div className="wide"><label htmlFor="se">Most common mistake (optional)</label><input id="se" maxLength={200} value={f.mistake} onChange={up('mistake')} /></div>
      <div className="wide"><label htmlFor="sn">Next action (optional)</label><input id="sn" maxLength={200} value={f.next} onChange={up('next')} /></div>
      <p role="alert">{err}</p><button className="btn">Save score</button></form>
    {s.scores.length > 0 && <ul className="lines">{[...s.scores].sort((a, b) => b.date.localeCompare(a.date)).map(x => <li key={x.id}><span><b>{COMPS.find(c => c.id === x.comp)!.en} {x.score} of {x.max}</b> {short(x.date)}
      {x.mistake && <><br />Mistake: {x.mistake}</>}{x.next && <><br />Next: {x.next}</>}</span><button className="x" aria-label={`Delete ${x.comp} score from ${short(x.date)}`} onClick={() => remove('scores', x.id)}>Delete</button></li>)}</ul>}
    <details><summary>Exam weightings</summary><p>These are 2027 figures reported by tuition providers. Check them against the SEAB syllabus for 2028.</p>
      <div className="weights">{COMPS.map(c => <div key={c.id}><label htmlFor={'w' + c.id}>{c.en}, %</label><input id={'w' + c.id} type="number" min="0" max="100" value={s.weights[c.id]} onChange={e => { const v = Math.min(100, Math.max(0, +e.target.value || 0)); set(d => ({ weights: { ...d.weights, [c.id]: v } })) }} /></div>)}</div>
      {total !== 100 && <p className="note">These add up to {total}%, not 100%.</p>}</details>

    <h2>Your name</h2>
    <label htmlFor="myname">Name shown on Today</label>
    <input id="myname" autoComplete="off" maxLength={30} value={s.settings.name ?? ''} onChange={e => { const name = e.target.value; set(d => ({ settings: { ...d.settings, name } })) }} />
    <p className="fine">Saved with your own data, and included in backups you export. Clear it to remove the greeting.</p>

    <h2>Backup</h2>
    <p>{cloud === 'on' ? 'Your data is saved on this device, with a private copy in your Claude account.' : cloud === 'failed' ? 'Your data is saved on this device, but the copy in your Claude account isn’t updating. Export a backup to be safe.' : 'Your data is saved only on this device. Export a backup now and then.'} {s.backupAt && `Last export: ${short(s.backupAt)}.`}</p>
    <div className="row"><button className="btn" onClick={exportAll}>Export backup</button>
      <label className="btn line file">Import backup<input type="file" accept=".json,application/json" onChange={e => { e.target.files?.[0]?.text().then(importText); e.target.value = '' }} /></label></div>
    <p role="status">{msg}</p>
    {text && <><label htmlFor="out">Backup text</label><textarea id="out" readOnly rows={4} value={text} onFocus={e => e.target.select()} /><button className="btn line" onClick={() => navigator.clipboard.writeText(text).then(() => { set(() => ({ backupAt: iso() })); setMsg('Copied.') }, () => setMsg('Couldn’t copy. Select the text and copy it yourself.'))}>Copy backup text</button></>}
    <details><summary>Import from copied text</summary><label htmlFor="in">Backup text</label><textarea id="in" rows={4} value={paste} onChange={e => setPaste(e.target.value)} /><button className="btn" disabled={!paste.trim()} onClick={() => importText(paste)}>Import text</button></details>
    <p className="fine">Word meanings are adapted from <a href="https://cc-cedict.org/" target="_blank" rel="noopener">CC-CEDICT</a>, used under <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener">CC BY-SA 4.0</a>. Title lettering is ZCOOL QingKe HuangYou, under the Open Font License. This app isn’t connected with Roblox or YouTube.</p>
  </section>
}
