import { useEffect, useRef, useState } from 'react'
import { STRANDS, byId, textOf } from '../lib/articles'
import { iso } from '../lib/dates'
import { charsRead, earned, rank } from '../lib/journey'
import { Win } from '../Win'
import { split } from '../lib/dict'
import { newCard } from '../lib/srs'
import { canSpeak, speak, stop } from '../lib/speak'
import { count, dropWord, get, set, tick, useStore } from '../lib/store'
import type { Tok, Word } from '../lib/tokenise.js'

const SHUT = /^[，。！？；：、”’」》）.,!?;:)…]*/, OPEN = /[“‘「《（(]+$/
type Body = { paras: Tok[][]; words: Word[] }
export function Reader({ id, mode }: { id: string; mode: 'a' | 'listen' | 'mine' }) {
  const s = useStore(), a = mode === 'mine' ? undefined : byId(id), mine = mode === 'mine' ? s.mine.find(m => m.id === id) : undefined
  const [split_, setSplit] = useState<Body | null>(null), [failed, setFailed] = useState(false)
  const [pick, setPick] = useState<{ w: Word; ex: string } | null>(null)
  const [hidden, setHidden] = useState(mode === 'listen'), [playing, setPlaying] = useState(false), [slow, setSlow] = useState(false)
  const [win, setWin] = useState<{ badges: string[]; up: boolean } | null>(null)
  const [answer, setAnswer] = useState<number | null>(null)
  const back = useRef<HTMLElement | null>(null)
  const text = mine?.text
  useEffect(() => { if (text) { setFailed(false); split(text).then(setSplit, () => setFailed(true)) } }, [text])
  useEffect(() => stop, [])
  useEffect(() => {
    const f = (e: KeyboardEvent) => { if (e.key === 'Escape') { setPick(null); back.current?.focus() } }
    addEventListener('keydown', f); return () => removeEventListener('keydown', f)
  }, [])
  const body: Body | null = a ?? split_, title = a?.title ?? mine?.title
  if (!title) return <section className="page"><h1>Article not found</h1><p>It may have been deleted. <a href="#read">Choose another one</a>.</p></section>
  const lines = body ? textOf(body) : []
  const saved = new Map(s.words.map(w => [w.id, w]))
  const { pinyin, size } = s.settings
  const chars = a?.chars ?? (text?.match(/[\u3400-\u9fff]/g) ?? []).length
  const done = !!s.reads[id]

  const save = (w: Word, ex: string) => set(d => ({ words: d.words.some(x => x.id === w[0]) ? d.words : [...d.words, newCard({ w: w[0], p: w[1], m: w[2], ex, from: title })] }))
  const sentence = (toks: Tok[], i: number) => {
    const str = (l: Tok[]) => l.map(t => typeof t === 'number' ? body!.words[t][0] : t).join('')
    const stops = /[。！？]/, whole = str(toks), at = str(toks.slice(0, i)).length
    let from = at, to = at
    while (from > 0 && !stops.test(whole[from - 1])) from--
    while (to < whole.length && !stops.test(whole[to])) to++
    return whole.slice(from, to + 1).replace(/^[”」’]+/, '').trim()
  }
  const finish = () => {
    const before = rank(charsRead(get())).now
    set(d => ({ reads: { ...d.reads, [id]: d.reads[id] ?? { date: iso(), chars, title, ...(a ? {} : { own: true }) } } }))
    tick('read')
    const badges = earned(get()), after = rank(charsRead(get())).now
    if (badges.length) set(d => ({ badges: { ...d.badges, ...Object.fromEntries(badges.map(b => [b, iso()])) } }))
    setWin({ badges, up: after !== before })
  }
  const play = async () => { if (playing) { stop(); setPlaying(false); return } setPlaying(true); await speak([title, ...lines], slow ? 0.65 : 0.88); setPlaying(false) }
  const choose = (i: number) => {
    setAnswer(i)
    if (a && i === a.quiz.answer) {
      if (mode === 'listen' && count(get(), 'listen') < 1) tick('listen')
    }
  }
  return <article className={'reader ' + (a?.strand ?? 'own')}>
    <header><div className="page">
      <a href="#read">{a ? STRANDS[a.strand].en : 'My articles'}</a>
      <h1 lang="zh-Hans">{title}</h1>{a && <p>{a.en}</p>}</div></header>
    <div className="page">
      <div className="tools">
        <button aria-pressed={pinyin} onClick={() => set(d => ({ settings: { ...d.settings, pinyin: !pinyin } }))}>Pinyin</button>
        {canSpeak() && <><button onClick={play} disabled={!body} className={playing ? 'live' : ''}>{playing ? 'Stop' : 'Listen'}</button>
          <button aria-pressed={slow} onClick={() => setSlow(!slow)}>Slow</button></>}
        <button aria-pressed={hidden} onClick={() => setHidden(!hidden)}>Hide text</button>
        <span className="size"><button aria-label="Smaller text" disabled={size <= 17} onClick={() => set(d => ({ settings: { ...d.settings, size: size - 2 } }))}>A−</button>
          <button aria-label="Larger text" disabled={size >= 29} onClick={() => set(d => ({ settings: { ...d.settings, size: size + 2 } }))}>A+</button></span>
      </div>
      {mode === 'listen' && !canSpeak() && <p className="note">This device has no Chinese voice. Ask someone to read the article aloud to you, or add a Chinese voice in your phone’s settings.</p>}
      {hidden ? <div className="ears"><p lang="zh-Hans">先听，再回答问题。</p><p>Listen to the whole article, answer the question below, then show the text to check.</p></div>
        : body ? <div className={'text' + (pinyin ? ' py' : '')} lang="zh-Hans" style={{ fontSize: size }}>
          {body.paras.map((p, i) => <p key={i}>{p.map((t, j) => {
            // Punctuation travels with its word, so no line starts with a comma or ends with an opening quote.
            const before = p[j - 1], after = p[j + 1]
            if (typeof t === 'string') return t.slice(j ? t.match(SHUT)![0].length : 0).replace(j < p.length - 1 ? OPEN : /$^/, '')
            const pre = typeof before === 'string' ? before.slice(j > 1 ? before.match(SHUT)![0].length : 0).match(OPEN)?.[0] : '', post = typeof after === 'string' ? after.match(SHUT)![0] : ''
            const w = body.words[t]
            return <span key={j} className="nb">{pre}<button className={'w' + (saved.has(w[0]) ? ' kept' : '') + (pick?.w === w ? ' at' : '')} onClick={e => { back.current = e.currentTarget; setPick({ w, ex: sentence(p, j) }) }}>
              {pinyin && w[1] ? <ruby>{w[0]}<rt>{w[1]}</rt></ruby> : w[0]}</button>{post}</span>
          })}</p>)}</div>
          : failed ? <><p className="note">The dictionary didn’t load, so words can’t be tapped yet. Go online and open this article again.</p>
            <div className="text" lang="zh-Hans" style={{ fontSize: size }}>{text!.split(/\n+/).map((p, i) => <p key={i}>{p}</p>)}</div></>
            : <p role="status">Preparing the words. The first time needs a 3 MB download…</p>}

      {a && <section className="quiz"><h2 lang="zh-Hans">{a.quiz.q}</h2>
        {a.quiz.options.map((o, i) => <button key={i} lang="zh-Hans" aria-pressed={answer === i} className={answer === i ? (i === a.quiz.answer ? 'right' : 'wrong') : ''} onClick={() => choose(i)}>{o}</button>)}
        <p role="status">{answer === null ? '' : answer === a.quiz.answer ? 'Correct.' + (mode === 'listen' ? ' Your listening session is ticked.' : '') : 'Not quite. Look for the answer again and try another.'}</p></section>}

      {a && !hidden && <>
        <section className="keep"><p>A phrase to keep</p><h2 lang="zh-Hans">{a.phrase.w}</h2><p><b>{a.phrase.p}</b></p><p>{a.phrase.m}</p><p className="zh" lang="zh-Hans">{a.phrase.ex}</p>
          <button className="btn" disabled={saved.has(a.phrase.w)} onClick={() => save([a.phrase.w, a.phrase.p, a.phrase.m], a.phrase.ex)}>{saved.has(a.phrase.w) ? 'Saved' : 'Save phrase'}</button></section>
        {a.fact && <section><h2><span lang="zh-Hans">真的吗？</span> Is it true?</h2><p className="zh" lang="zh-Hans">{a.fact}</p></section>}
        <section><h2><span lang="zh-Hans">说说看</span> Talk about it</h2><p className="zh" lang="zh-Hans">{a.discuss}</p></section>
      </>}
      {(a ? !hidden : !!body) && (win ? <Win id={id} chars={chars} {...win} /> : done ? <p className="lit">{a ? 'You’ve read this one. Its block is lit on your island.' : 'You’ve read this one.'}</p> : <button className="btn sun big" onClick={finish}>Finish reading</button>)}
      {a && !hidden && <>
        <section><h2><span lang="zh-Hans">想知道更多？</span> Read next</h2><ul className="shelf">{a.related.map(r => byId(r)!).map(r => <li key={r.id} className={r.strand + (s.reads[r.id] ? ' read' : '')}>
          <a href={'#a-' + r.id}><i lang="zh-Hans" aria-hidden="true">{STRANDS[r.strand].mark}</i><b lang="zh-Hans">{r.title}</b><span>{r.en}</span><small>{STRANDS[r.strand].en}</small></a></li>)}</ul></section>
        <details><summary>Where the facts come from</summary><ul>{a.sources.map(x => <li key={x.u}><a href={x.u} target="_blank" rel="noopener">{x.n}</a></li>)}</ul></details>
      </>}
    </div>
    {pick && <aside className="sheet" role="dialog" aria-label={`Meaning of ${pick.w[0]}`}>
      <div><h2 lang="zh-Hans">{pick.w[0]}</h2><p><b>{pick.w[1]}</b></p><p>{pick.w[2] || 'Not in the dictionary. It may be a name.'}</p></div>
      <div className="row">{canSpeak() && <button className="btn line" onClick={() => speak([pick.w[0]], 0.7)}>Hear it</button>}
        {saved.has(pick.w[0]) ? <button className="btn line" onClick={() => dropWord(saved.get(pick.w[0])!)}>Remove word</button>
          : <button className="btn sun" onClick={() => save(pick.w, pick.ex)}>Save word</button>}
        <button className="btn line" autoFocus onClick={() => { setPick(null); back.current?.focus() }}>Close</button></div>
    </aside>}
  </article>
}
