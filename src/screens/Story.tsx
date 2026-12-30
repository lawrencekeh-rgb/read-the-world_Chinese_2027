import { useEffect, useRef, useState } from 'react'
import raw from '../data/stories.json'
import { Chinese } from '../Chinese'
import { get, set, useStore } from '../lib/store'
import type { Tok, Word } from '../lib/tokenise.js'
import { record } from './Play'
interface Node { paras: Tok[][]; words: Word[]; choices: { t: string; to: string }[]; end?: { zh: string; en: string } }
const STORIES = raw as unknown as { id: string; title: string; en: string; nodes: Record<string, Node> }[]

export function Story({ id }: { id: string }) {
  const s = useStore(), st = STORIES.find(x => x.id === id), top = useRef<HTMLHeadingElement>(null)
  // His place is kept, so he can stop halfway and come back.
  const key = 'story-' + id, saved = s.drafts[key], at = st && saved && st.nodes[saved] ? saved : 'start', [moved, setMoved] = useState(false)
  useEffect(() => { if (moved) { scrollTo(0, 0); top.current?.focus() } }, [at, moved])
  if (!st) return <section className="page"><h1>Story not found</h1><a href="#play">Back to challenges</a></section>
  const n = st.nodes[at], ends = Object.values(st.nodes).filter(x => x.end).length, seen = new Set(s.plays.filter(p => p.game === 'story' && p.ref.startsWith(id + ':')).map(p => p.ref))
  const go = (to: string) => { setMoved(true); set(d => ({ drafts: { ...d.drafts, [key]: to } })); if (st.nodes[to].end && !get().plays.some(p => p.ref === id + ':' + to)) record('story', id + ':' + to, 1, 1) }
  return <article className="story"><div className="page">
    <p><a href="#play">Challenges</a></p><h1 lang="zh-Hans" tabIndex={-1} ref={top}>{n.end ? n.end.zh : st.title}</h1><p>{n.end ? `Ending: ${n.end.en}` : st.en}</p>
    <div className="tools"><button aria-pressed={s.settings.pinyin} onClick={() => set(d => ({ settings: { ...d.settings, pinyin: !d.settings.pinyin } }))}>Pinyin</button></div>
    <Chinese key={at} body={n} from={st.title} />
    {n.end ? <><p><b>{seen.size} of {ends} endings found.</b> {seen.size < ends ? 'Something you read earlier could change everything.' : 'You’ve found them all.'}</p>
      <div className="row"><button className="btn sun" onClick={() => go('start')}>Start again</button><button className="btn ghost" onClick={() => go('builder')}>Go back to the last choice</button></div></>
      : <div className="paths">{n.choices.map(c => <button key={c.t} lang="zh-Hans" onClick={() => go(c.to)}>{c.t}</button>)}</div>}
  </div></article>
}
