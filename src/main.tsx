import { createRoot } from 'react-dom/client'
import './style.css'
import { App } from './App'
import { connectCloud } from './lib/store'
createRoot(document.getElementById('root')!).render(<App />)
connectCloud()
// Offline use on the installed app. Pages opened inside Claude cannot use this, which is fine.
if ('serviceWorker' in navigator && isSecureContext && import.meta.env.PROD && !(window as any).claude)
  navigator.serviceWorker.register('./sw.js').then(() => navigator.serviceWorker.ready).then(async () => {
    const c = await caches.open('read-the-world-1')
    await c.addAll(['./', ...performance.getEntriesByType('resource').map(r => r.name).filter(n => n.startsWith(location.origin) && !n.endsWith('sw.js'))])
    await navigator.storage?.persist?.()
  }).catch(() => {})
