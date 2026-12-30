import { byId, suggest } from './lib/articles'
import { BADGES, charsRead, nearest, rank } from './lib/journey'
import { useStore } from './lib/store'
import { Island } from './Island'
import { Cube } from './Cube'
/** What he sees the moment he finishes an article. */
export function Win({ id, chars, badges, up }: { id: string; chars: number; badges: string[]; up: boolean }) {
  const s = useStore(), r = rank(charsRead(s)), next = suggest(s), near = nearest(s), n = Object.keys(s.reads).length
  return <section className="win" role="status">
    <h2>{up ? <>New rank: <span lang="zh-Hans">{r.now.zh}</span> {r.now.en}</> : n === 1 ? 'Your first block is up' : byId(id) ? 'Another block up' : 'Finished'}</h2>
    <p>{chars.toLocaleString('en-SG')} more characters read. {charsRead(s).toLocaleString('en-SG')} in total.</p>
    {byId(id) && <Island s={s} pop={id} />}
    {badges.map(b => BADGES.find(x => x.id === b)!).map(b => <div className="got" key={b.id}><Cube mark={b.mark} strand={b.strand} on /><p><b>Badge earned: {b.en}</b><br />{b.how}</p></div>)}
    <p>{r.next ? `${r.left.toLocaleString('en-SG')} characters to ${r.next.en}.` : 'You hold the top rank.'} {near && `Closest badge: ${near.en}, ${near.got(s)} of ${near.goal}.`}</p>
    <div className="row">{next && <a className="btn sun" href={'#a-' + next.id}>Next: <span lang="zh-Hans">{next.title}</span></a>}{byId(id) && <a className="btn ghost" href={'#play-gap-' + id}>Quick challenge</a>}<a className="btn ghost" href="#progress">See my progress</a></div>
  </section>
}
