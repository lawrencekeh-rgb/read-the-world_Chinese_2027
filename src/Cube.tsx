import type { Strand } from './lib/articles'
/** One badge, drawn as a block. Locked ones are outlines. */
export function Cube({ mark, on, strand }: { mark: string; on: boolean; strand?: Strand }) {
  return <svg viewBox="0 0 76 84" className={'cube ' + (strand ?? 'gold') + (on ? ' on' : '')} aria-hidden="true">
    <path className="l" d="M4 22 38 41V80L4 61z" /><path className="r" d="M72 22 38 41V80L72 61z" /><path className="t" d="M38 3 72 22 38 41 4 22z" />
    <text transform="matrix(.87 .49 -.87 .49 38 22)" textAnchor="middle" dominantBaseline="central">{mark}</text></svg>
}
