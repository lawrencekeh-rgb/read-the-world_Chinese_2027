import { createRoot } from 'react-dom/client'
import './style.css'
import { App } from './App'
import { connectCloud, get, set } from './lib/store'
import { arrivals, earned } from './lib/journey'
import { iso } from './lib/dates'
import { watchUpdates } from './lib/update'
import { startSharing } from './lib/share'
import { startSync } from './lib/sync'

// Settle anything an update brought in: new articles, and badges already deserved.
const came = arrivals(get(), iso()), got = earned(get())
if (came || got.length) set(s => ({ arrived: came ?? s.arrived, badges: { ...Object.fromEntries(got.map(b => [b, iso()])), ...s.badges } }))
createRoot(document.getElementById('root')!).render(<App />)
connectCloud()
watchUpdates()
startSync()
startSharing()
// Offline use on the installed app. Pages opened inside Claude cannot use this, which is fine.
if ('serviceWorker' in navigator && isSecureContext && import.meta.env.PROD && !(window as any).claude)
  navigator.serviceWorker.register('./sw.js').then(() => navigator.serviceWorker.ready).then(async () => {
    const c = await caches.open('read-the-world-1')
    await c.addAll(['./', ...performance.getEntriesByType('resource').map(r => r.name).filter(n => n.startsWith(location.origin) && !n.endsWith('sw.js'))])
    await navigator.storage?.persist?.()
  }).catch(() => {})
