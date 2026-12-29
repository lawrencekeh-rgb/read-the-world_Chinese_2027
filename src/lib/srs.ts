import { addDays, iso } from './dates'
export type Grade = 'again' | 'good' | 'easy'
export interface Card { id: string; w: string; p: string; m: string; ex?: string; from?: string; added: string; due: string; gap: number; ease: number; upd: number }

export const newCard = (c: Pick<Card, 'w' | 'p' | 'm' | 'ex' | 'from'>, today = iso()): Card =>
  ({ ...c, id: c.w, added: today, due: today, gap: 0, ease: 2.3, upd: Date.now() })

/** Spaced repetition: right answers push a word further away, a wrong one brings it back tomorrow. */
export function grade(c: Card, g: Grade, today = iso()): Card {
  let { gap, ease } = c
  if (g === 'again') { gap = 1; ease = Math.max(1.4, ease - 0.2) }
  else if (gap === 0) gap = g === 'easy' ? 3 : 1
  else if (gap === 1) gap = g === 'easy' ? 5 : 3
  else gap = Math.min(180, Math.round(gap * ease * (g === 'easy' ? 1.3 : 1)))
  if (g === 'easy') ease = Math.min(2.8, ease + 0.1)
  return { ...c, gap, ease, due: addDays(today, gap), upd: Date.now() }
}
export const isDue = (c: Card, today = iso()) => c.due <= today
export const KNOWN_GAP = 14
