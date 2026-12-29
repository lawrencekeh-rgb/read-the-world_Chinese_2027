import { ARTICLES, STRANDS } from './lib/articles'
import type { State } from './lib/store'
import { go } from './App'
const W = 34, H = 19, COLS = 6
/** One block per article. A finished article raises its block and gives it its colour. */
export function Island({ s, pop }: { s: State; pop?: string }) {
  const cells = ARTICLES.map((a, i) => { const r = Math.floor(i / COLS), c = r % 2 ? COLS - 1 - (i % COLS) : i % COLS; return { a, r, c } })
    .sort((x, y) => x.r + x.c - y.r - y.c)
  const rows = Math.ceil(ARTICLES.length / COLS), left = -rows * W - 6, wide = (rows + COLS) * W + 12
  const n = ARTICLES.filter(a => s.reads[a.id]).length
  return <svg className="island" viewBox={`${left} -52 ${wide} ${(rows + COLS) * H + 77}`} role="img" aria-label={`Your island: ${n} of ${ARTICLES.length} blocks lit`}>
    {cells.map(({ a, r, c }) => {
      const on = !!s.reads[a.id], h = on ? 16 + a.level * 10 : 7, x = (c - r) * W, y = (c + r) * H + 24 - h
      return <g key={a.id} className={'block ' + a.strand + (on ? ' on' : '') + (pop === a.id ? ' pop' : '')} transform={`translate(${x} ${y})`} onClick={() => go('a-' + a.id)}>
        <title>{a.title}</title>
        <path className="l" d={`M${-W} 0 0 ${H}V${H + h}L${-W} ${h}z`} /><path className="r" d={`M${W} 0 0 ${H}V${H + h}L${W} ${h}z`} />
        <path className="t" d={`M0 ${-H} ${W} 0 0 ${H} ${-W} 0z`} />
        <text transform="matrix(.87 .49 -.87 .49 0 0)" textAnchor="middle" dominantBaseline="central">{STRANDS[a.strand].mark}</text>
      </g>
    })}
  </svg>
}
