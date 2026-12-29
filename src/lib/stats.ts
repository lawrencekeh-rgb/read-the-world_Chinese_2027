import type { Comp, Score, State } from './store'
import { COMPS } from './store'
export const pct = (s: Score) => (s.score / s.max) * 100
export const byComp = (scores: Score[], c: Comp) => scores.filter(s => s.comp === c).sort((a, b) => a.date.localeCompare(b.date))
/** Average of the last three scores, or null with none. */
export function average(scores: Score[], c: Comp) {
  const l = byComp(scores, c).slice(-3)
  return l.length ? l.reduce((t, s) => t + pct(s), 0) / l.length : null
}
/** The two components with the lowest averages. Needs three components scored, or "weakest" says nothing. */
export function weakest(s: Pick<State, 'scores'>): Comp[] {
  const l = COMPS.map(c => ({ id: c.id, a: average(s.scores, c.id) })).filter(x => x.a !== null) as { id: Comp; a: number }[]
  return l.length < 3 ? [] : l.sort((x, y) => x.a - y.a).slice(0, 2).map(x => x.id)
}
