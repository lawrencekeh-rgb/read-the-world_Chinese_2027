import { describe, expect, it, beforeAll } from 'vitest'
import { addDays, monday, weekNo } from '../src/lib/dates'
import { grade, isDue, newCard } from '../src/lib/srs'
import { average, weakest } from '../src/lib/stats'
import { speakTask } from '../src/data/tasks'
import raw from '../src/data/articles.json'
let S: typeof import('../src/lib/store'), A: typeof import('../src/lib/articles')
beforeAll(async () => { (globalThis as any).addEventListener ??= () => {}; S = await import('../src/lib/store'); A = await import('../src/lib/articles') })

describe('dates', () => {
  it('weeks start on Monday, across a year end', () => {
    expect(monday('2027-01-03')).toBe('2026-12-28'); expect(monday('2027-01-04')).toBe('2027-01-04')
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01'); expect(weekNo('2027-01-10')).toBe(1)
  })
  it('the video project comes every fourth week', () =>
    expect([0, 1, 2, 3, 4, 7].map(n => speakTask(n).zh.startsWith('我是创作者'))).toEqual([false, false, false, true, false, true]))
})
describe('spaced repetition', () => {
  const c = newCard({ w: '重力', p: 'zhòng lì', m: 'gravity' }, '2027-01-01')
  it('spaces out right answers', () => {
    const a = grade(c, 'good', '2027-01-01'), b = grade(a, 'good', a.due), d = grade(b, 'good', b.due)
    expect([a.gap, b.gap, d.gap]).toEqual([1, 3, 7]); expect(isDue(a, '2027-01-01')).toBe(false); expect(isDue(a, '2027-01-02')).toBe(true)
  })
  it('brings a forgotten word back tomorrow', () => expect(grade({ ...c, gap: 40 }, 'again', '2027-01-01').due).toBe('2027-01-02'))
})
describe('scores', () => {
  const s = (comp: any, score: number, date: string) => ({ id: comp + date, comp, score, max: 50, date, mistake: '', next: '' })
  it('averages the last three and finds the two weakest', () => {
    const scores = [s('oral', 0, '2027-01-01'), s('oral', 40, '2027-01-02'), s('oral', 40, '2027-01-03'), s('oral', 40, '2027-01-04'), s('writing', 20, '2027-01-01'), s('listening', 25, '2027-01-01')]
    expect(average(scores, 'oral')).toBe(80); expect(weakest({ scores })).toEqual(['writing', 'listening']); expect(weakest({ scores: scores.slice(0, 5) })).toEqual([])
  })
})
describe('saved data', () => {
  it('refuses other files and drops damaged records', () => {
    expect(S.clean({ hello: 1 })).toBeNull(); expect(S.clean(null)).toBeNull()
    const x = S.clean({ ...S.empty(), scores: [{ id: 'a', max: 0 }, { id: 'b', comp: 'oral', date: '2027-01-01', score: 1, max: 2, mistake: '', next: '' }] })
    expect(x!.scores.map(s => s.id)).toEqual(['b'])
  })
  it('keeps a name through backup, and tells skipped from not asked', () => {
    const named = { ...S.empty(), savedAt: 1, settings: { pinyin: false, size: 21, name: 'Sam' } }
    expect(S.clean(JSON.parse(JSON.stringify(named)))!.settings.name).toBe('Sam')
    expect(S.clean(S.empty())!.settings.name).toBeUndefined()
    expect(S.merge({ ...S.empty(), savedAt: 2 }, named).settings.name).toBe('Sam')
    expect(S.merge({ ...S.empty(), savedAt: 2, settings: { pinyin: false, size: 21, name: '' } }, S.empty()).settings.name).toBe('')
  })
  it('merges two copies without losing or reviving records', () => {
    const w = (id: string, upd: number, gap = 0) => ({ ...newCard({ w: id, p: '', m: '' }, '2027-01-01'), upd, gap })
    const a = { ...S.empty(), savedAt: 2, words: [w('甲', 1), w('乙', 5, 3)], reads: { x: { date: 'd', chars: 1 } }, gone: ['w:丙:2027-01-01', 'q1'] }
    const b = { ...S.empty(), savedAt: 1, words: [w('甲', 9, 7), w('丙', 1)], reads: { y: { date: 'd', chars: 1 } }, questions: [{ id: 'q1', text: '', date: '' }] }
    const m = S.merge(a, b)
    expect(m.words.map(i => i.id + i.gap).sort()).toEqual(['乙3', '甲7']); expect(Object.keys(m.reads).sort()).toEqual(['x', 'y']); expect(m.questions).toEqual([])
    expect(S.merge(b, a).words.length).toBe(2)
  })
})
describe('sync', () => {
  const load = () => import('../src/lib/sync'), card = (w: string, upd: number, gap = 0) => ({ ...newCard({ w, p: '', m: '' }, '2027-01-01'), upd, gap })
  const read = (...l: string[]) => Object.fromEntries(l.map(id => [id, { date: '2027-01-01', chars: 100 }]))
  it('gives every device the same progress, whichever goes first', async () => { const { join, print } = await load()
    const a = { ...S.empty(), savedAt: 5, reads: read('rb-code', 'rb-founder'), words: [card('甲', 1, 3)], badges: { first: '2027-01-02' } }
    const b = { ...S.empty(), savedAt: 9, reads: read('hs-fanli'), words: [card('甲', 8, 7), card('乙', 2)], badges: { first: '2026-12-30' }, plays: [{ id: 'p', date: '2027-01-01', game: 'gap' as const, ref: 'x', score: 1, max: 2 }] }
    const x = join(a, b), y = join(b, a)
    expect(print(x)).toBe(print(y)); expect(Object.keys(x.reads).length).toBe(3); expect(x.words.find(w => w.id === '甲')!.gap).toBe(7); expect(x.badges.first).toBe('2026-12-30'); expect(x.plays.length).toBe(1)
    expect(print(join(x, y))).toBe(print(x)) })
  it('a new, empty device never wipes progress, and keeps its own display settings', async () => { const { join, travel } = await load()
    const full = { ...S.empty(), savedAt: 1, reads: read('rb-code'), settings: { pinyin: false, size: 21, name: 'Sam' }, drafts: { 'add-text': 'phone' } }
    const fresh = { ...S.empty(), savedAt: 99, settings: { pinyin: true, size: 27 }, drafts: { 'add-text': 'desk' } }
    const m = join(fresh, travel(full)); expect(m.reads).toEqual(full.reads); expect(m.settings).toEqual({ pinyin: true, size: 27, name: 'Sam' }); expect(m.drafts['add-text']).toBe('desk')
    expect(Object.keys(join(full, travel(fresh)).reads)).toEqual(['rb-code']) })
  it('keeps a word that is deleted and saved again the same day, on both devices', async () => { const { join } = await load()
    const old = card('甲', 10), dropped = { ...S.empty(), savedAt: 2, gone: ['x:甲:20'] }, has = { ...S.empty(), savedAt: 1, words: [old] }
    expect(join(has, dropped).words).toEqual([]); const again = { ...dropped, savedAt: 3, words: [card('甲', 30)] }
    expect(join(dropped, again).words.length).toBe(1); expect(join(again, dropped).words.length).toBe(1)
    const legacy = { ...S.empty(), savedAt: 2, words: [card('甲', 30)], gone: ['w:甲:2027-01-01'] }; expect(join(legacy, has).words.length).toBe(1); expect(join(has, legacy).words.length).toBe(1) })
  it('settles shared choices by what changed since they last agreed', async () => { const { settle } = await load()
    expect([settle('a', 'b', 'a'), settle('b', 'a', 'a'), settle('b', 'c', 'a'), settle('b', 'b', 'a')]).toEqual(['theirs', 'mine', 'both', 'theirs']) })
  it('reads a code however it is typed', async () => { const { readCode, showCode } = await load()
    expect(readCode(' abcd-EFGH ijkl-mn0p ')).toBe('abcdefghijklmnop'); expect(showCode('abcdefghijklmnop')).toBe('ABCD-EFGH-IJKL-MNOP'); expect(readCode('abc')).toBe('') })
  it('locks the online copy, and cuts large ones to the size allowed', async () => { const { pack, unpack } = await load()
    const k = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']), noise = Array.from({ length: 30000 }, () => Math.random().toString(36)).join('')
    const x = { secret: 'SECRET 你好', noise }, p = await pack(x, k); expect(p.length).toBeGreaterThan(2); expect(Math.max(...p.map(i => i.length))).toBeLessThan(29900); expect(p.join('')).not.toContain('SECRET'); expect(await unpack(p, k)).toEqual(x)
    const other = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']); await expect(unpack(p, other)).rejects.toThrow() })
})
describe('progress is kept', () => {
  const J = () => import('../src/lib/journey')
  const sess = (week: string, n: number) => Array.from({ length: n }, (_, i) => ({ id: week + i, week, kind: 'read' as const, date: week }))
  it('ranks by characters read', async () => { const { rank } = await J()
    expect([0, 599, 600, 99999].map(n => rank(n).now.en)).toEqual(['Rookie', 'Rookie', 'Scout', 'Legend']); expect(rank(500).left).toBe(100) })
  it('counts active weeks without punishing the current one', async () => { const { run, activeWeeks } = await J()
    const s = { ...S.empty(), sessions: [...sess('2026-12-28', 3), ...sess('2027-01-04', 4), ...sess('2027-01-11', 1)] }
    expect(run(s, '2027-01-11')).toBe(2); expect(run(s, '2027-01-18')).toBe(0); expect(activeWeeks(s)).toBe(2) })
  it('treats articles as new only when an update brings them', async () => { const { arrivals, isNew } = await J()
    const s = S.empty(); s.arrived = arrivals(s, '2027-01-01')!; expect(isNew(s, 'hs-fanli', '2027-01-01')).toBe(false); expect(arrivals(s, '2027-01-02')).toBeNull()
    delete s.arrived['hs-fanli']; s.arrived = arrivals(s, '2027-02-01')!; expect(isNew(s, 'hs-fanli', '2027-02-02')).toBe(true); expect(isNew(s, 'hs-fanli', '2027-04-02')).toBe(false) })
  it('opens data saved by the first version unchanged', async () => { const { earned } = await J()
    const { badges, arrived, ...old } = { ...S.empty(), reads: { 'rb-code': { date: '2026-12-29', chars: 211 }, 'gone-article': { date: '2026-12-29', chars: 300 } }, sessions: [{ id: 'a', week: '2026-12-28', kind: 'write', date: '2026-12-29' }] }
    const o = S.clean(JSON.parse(JSON.stringify(old)))!
    expect(o.reads).toEqual(old.reads); expect(o.sessions).toEqual(old.sessions); expect(o.badges).toEqual({}); expect(earned(o)).toContain('first') })
})
describe('parent report', () => {
  it('leaves out private things', async () => {
    const { report } = await import('../src/lib/share')
    const s = { ...S.empty(), settings: { pinyin: false, size: 21, name: 'SECRET' }, reads: { 'rb-code': { date: '2027-01-01', chars: 211 }, m1: { date: '2027-01-02', chars: 50, own: true, title: 'SECRET' } },
      questions: [{ id: 'q', text: 'SECRET', date: '' }], mine: [{ id: 'm1', title: 'SECRET', text: 'SECRET', added: '' }], drafts: { a: 'SECRET' }, words: [newCard({ w: 'SECRET', p: '', m: '' })],
      scores: [{ id: 's', date: '', comp: 'oral' as const, score: 1, max: 2, mistake: 'SECRET', next: 'SECRET' }] }
    const r = report(s); expect(JSON.stringify(r)).not.toContain('SECRET'); expect(r).not.toHaveProperty('scores')
    expect(r.reads).toEqual([{ id: 'rb-code', date: '2027-01-01' }]); expect(r.own).toEqual(['2027-01-02']); expect(r.words).toBe(1); expect(r.weeks.length).toBe(12)
  })
  it('has notes for every article', async () => { const n = (await import('../content/parent.json')).default as Record<string, unknown>; for (const a of raw) expect(n[a.id], a.id).toBeTruthy() })
})
describe('challenges', () => {
  it('make fair rounds from every article', async () => {
    const G = await import('../src/lib/games'); const clean = (x: string) => x.replace(/\s/g, '')
    for (const a of A.ARTICLES) {
      const text = clean(A.textOf(a).join('')), p = G.pairs(a), g = G.gaps(a), o = G.orders(a)
      expect(p.length, a.id).toBe(6); expect(new Set(p.map(x => x.m)).size, a.id).toBe(6)
      expect(g.length, a.id).toBeGreaterThanOrEqual(3); expect(o.length, a.id).toBeGreaterThanOrEqual(2)
      for (const x of g) { expect(new Set(x.options).size).toBe(3); expect(x.options).toContain(x.answer); expect(text).toContain(clean(x.before + x.answer + x.after)) }
      for (const x of o) { expect(x.length).toBeGreaterThanOrEqual(4); expect(text).toContain(clean(x.join(''))) }
    }
  })
  it('the story always leads to an ending, and all three can be reached', async () => {
    const st = (await import('../src/data/stories.json')).default[0] as any, seen = new Set<string>(), go = (k: string) => { if (!seen.has(k)) { seen.add(k); st.nodes[k].choices.forEach((c: any) => go(c.to)) } }
    go('start'); expect(seen.size).toBe(Object.keys(st.nodes).length); expect([...seen].filter(k => st.nodes[k].end).length).toBe(3)
  })
  it('keeps results in backups', () => { const p = { id: 'p', date: '2027-01-01', game: 'gap' as const, ref: 'rb-code', score: 4, max: 5 }; expect(S.clean(JSON.parse(JSON.stringify({ ...S.empty(), plays: [p] })))!.plays).toEqual([p]); const { plays, ...old } = S.empty(); expect(S.clean(old)!.plays).toEqual([]) })
})
describe('articles', () => {
  it('has at least 30, each word with a meaning and marked pinyin', () => {
    expect(raw.length).toBeGreaterThanOrEqual(30)
    for (const a of raw) for (const [w, p, m] of a.words as string[][]) { expect(m, `${a.id} ${w}`).toBeTruthy(); expect(p, w).not.toMatch(/\d/) }
  })
  it('keeps the first 30 in place, so blocks already lit never move', () =>
    expect(raw.slice(0, 30).map(a => a.id).join()).toMatch(/^rb-founder,.*sc-wow$/))
  it('suggests a related unread article next, and always finds one until all are read', () => {
    const s = S.empty(); s.reads['rb-founder'] = { date: '2027-01-01', chars: 1 }
    expect(A.suggest(s)!.id).toBe('rb-code')
    for (let i = 0; i < raw.length - 1; i++) { const n = A.suggest(s)!; expect(s.reads[n.id]).toBeUndefined(); s.reads[n.id] = { date: '2027-01-02', chars: 1 } }
    expect(A.suggest(s)).toBeUndefined(); expect(A.surprise(s)).toBeTruthy()
  })
})
