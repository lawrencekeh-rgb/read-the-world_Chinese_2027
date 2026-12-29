// All dates are the student's local calendar date, written YYYY-MM-DD.
export const iso = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export const parse = (s: string) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d) }
export const addDays = (s: string, n: number) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d) }
export const monday = (s = iso()) => addDays(s, -((parse(s).getDay() + 6) % 7))
const FIRST = '2026-12-28'
/** Whole weeks since the app's first Monday; decides which writing task is up. */
export const weekNo = (s = iso()) => Math.round((parse(monday(s)).getTime() - parse(FIRST).getTime()) / 6048e5)
export const short = (s: string) => parse(s).toLocaleDateString('en-SG', { day: 'numeric', month: 'short' })
