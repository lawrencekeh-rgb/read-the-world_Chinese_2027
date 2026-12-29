import { useEffect, useReducer, useState } from 'react'
import { initSpeech, stop } from './lib/speak'
import { useStatus } from './lib/store'
import { Today } from './screens/Today'
import { Library } from './screens/Library'
import { Reader } from './screens/Reader'
import { Words } from './screens/Words'
import { Journey } from './screens/Journey'
import { Scores, Settings } from './screens/Scores'
import { switchIfReady } from './lib/update'

const TABS = [['today', '今天', 'Today'], ['read', '阅读', 'Read'], ['words', '生词', 'Words'], ['progress', '进步', 'Progress']] as const
export const go = (h: string) => { location.hash = h }
const read = () => location.hash.slice(1) || 'today'

export function App() {
  const [at, setAt] = useState(read)
  const [, voice] = useReducer((n: number) => n + 1, 0)
  const { saveFailed } = useStatus()
  useEffect(() => {
    const f = () => { switchIfReady(); stop(); setAt(read()); scrollTo(0, 0) }
    addEventListener('hashchange', f); initSpeech(voice)
    return () => removeEventListener('hashchange', f)
  }, [])
  const open = at.match(/^(a|listen|mine)-(.+)$/)
  const tab = open ? 'read' : at === 'scores' || at === 'settings' ? 'progress' : TABS.some(t => t[0] === at) ? at : 'today'
  return <>
    {saveFailed && <p className="alarm" role="alert">Your work isn’t being saved on this device. Check that private browsing is off and storage isn’t full, then export a backup from Settings.</p>}
    <main>
      {open ? <Reader key={at} id={open[2]} mode={open[1] as 'a' | 'listen' | 'mine'} />
        : tab === 'read' ? <Library /> : tab === 'words' ? <Words /> : at === 'scores' ? <Scores /> : at === 'settings' ? <Settings /> : tab === 'progress' ? <Journey /> : <Today />}
    </main>
    <nav aria-label="Main">{TABS.map(([id, zh, en]) =>
      <a key={id} href={'#' + id} aria-current={tab === id ? 'page' : undefined}><b className="disp" lang="zh-Hans">{zh}</b><span>{en}</span></a>)}</nav>
  </>
}
