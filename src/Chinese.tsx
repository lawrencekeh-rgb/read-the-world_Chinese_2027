import { useEffect, useRef, useState } from 'react'
import { newCard } from './lib/srs'
import { canSpeak, speak } from './lib/speak'
import { dropWord, set, useStore } from './lib/store'
import type { Tok, Word } from './lib/tokenise.js'

const SHUT = /^[，。！？；：、”’」》）.,!?;:)…]*/, OPEN = /[“‘「《（(]+$/
type Body = { paras: Tok[][]; words: Word[] }
/** Chinese text where any word can be tapped for its pinyin and meaning, then saved. */
export function Chinese({ body, from }: { body: Body; from: string }) {
  const s = useStore(), { pinyin, size } = s.settings, saved = new Map(s.words.map(w => [w.id, w]))
  const [pick, setPick] = useState<{ w: Word; ex: string } | null>(null), back = useRef<HTMLElement | null>(null)
  const save = (w: Word, ex: string) => set(d => ({ words: d.words.some(x => x.id === w[0]) ? d.words : [...d.words, newCard({ w: w[0], p: w[1], m: w[2], ex, from })] }))
  const sentence = (toks: Tok[], i: number) => {
    const str = (l: Tok[]) => l.map(t => typeof t === 'number' ? body!.words[t][0] : t).join('')
    const stops = /[。！？]/, whole = str(toks), at = str(toks.slice(0, i)).length
    let from = at, to = at
    while (from > 0 && !stops.test(whole[from - 1])) from--
    while (to < whole.length && !stops.test(whole[to])) to++
    return whole.slice(from, to + 1).replace(/^[”」’]+/, '').trim()
  }
  useEffect(() => {
    const f = (e: KeyboardEvent) => { if (e.key === 'Escape') { setPick(null); back.current?.focus() } }
    addEventListener('keydown', f); return () => removeEventListener('keydown', f)
  }, [])
  return <>
    <div className={'text' + (pinyin ? ' py' : '')} lang="zh-Hans" style={{ fontSize: size }}>
          {body.paras.map((p, i) => <p key={i}>{p.map((t, j) => {
            // Punctuation travels with its word, so no line starts with a comma or ends with an opening quote.
            const before = p[j - 1], after = p[j + 1]
            if (typeof t === 'string') return t.slice(j ? t.match(SHUT)![0].length : 0).replace(j < p.length - 1 ? OPEN : /$^/, '')
            const pre = typeof before === 'string' ? before.slice(j > 1 ? before.match(SHUT)![0].length : 0).match(OPEN)?.[0] : '', post = typeof after === 'string' ? after.match(SHUT)![0] : ''
            const w = body.words[t]
            return <span key={j} className="nb">{pre}<button className={'w' + (saved.has(w[0]) ? ' kept' : '') + (pick?.w === w ? ' at' : '')} onClick={e => { back.current = e.currentTarget; setPick({ w, ex: sentence(p, j) }) }}>
              {pinyin && w[1] ? <ruby>{w[0]}<rt>{w[1]}</rt></ruby> : w[0]}</button>{post}</span>
          })}</p>)}</div>
    {pick && <aside className="sheet" role="dialog" aria-label={`Meaning of ${pick.w[0]}`}>
      <div><h2 lang="zh-Hans">{pick.w[0]}</h2><p><b>{pick.w[1]}</b></p><p>{pick.w[2] || 'Not in the dictionary. It may be a name.'}</p></div>
      <div className="row">{canSpeak() && <button className="btn line" onClick={() => speak([pick.w[0]], 0.7)}>Hear it</button>}
        {saved.has(pick.w[0]) ? <button className="btn line" onClick={() => dropWord(saved.get(pick.w[0])!)}>Remove word</button>
          : <button className="btn sun" onClick={() => save(pick.w, pick.ex)}>Save word</button>}
        <button className="btn line" autoFocus onClick={() => { setPick(null); back.current?.focus() }}>Close</button></div>
    </aside>}
  </>
}
