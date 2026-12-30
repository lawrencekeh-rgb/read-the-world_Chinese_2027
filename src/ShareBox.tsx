import { useState } from 'react'
import qrcode from 'qrcode-generator'
import { available, parentLink, turnOff, turnOn, useShare } from './lib/share'

function QR({ text }: { text: string }) {
  const q = qrcode(0, 'M'); q.addData(text); q.make()
  const n = q.getModuleCount(); let d = ''
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c + 4} ${r + 4}h1v1h-1z`
  return <svg className="qr" viewBox={`0 0 ${n + 8} ${n + 8}`} role="img" aria-label="Code for the parent page" shapeRendering="crispEdges"><path fill="#fff" d={`M0 0h${n + 8}v${n + 8}H0z`} /><path fill="#000" d={d} /></svg>
}
export function ShareBox() {
  const { code, status } = useShare(), [msg, setMsg] = useState('')
  if (!available) return null
  const act = (f: () => Promise<void>, done: string, fail: string) => () => { setMsg(''); f().then(() => setMsg(done), () => setMsg(fail)) }
  const url = code && parentLink(code)
  const copy = () => navigator.clipboard.writeText(url).then(() => setMsg('Link copied.'), () => setMsg('Couldn’t copy. Show the code instead.'))
  const send = () => navigator.share ? navigator.share({ title: '读世界 parent page', url }).catch(e => { if (e?.name !== 'AbortError') copy() }) : copy()
  return <>
    <h2 id="share">Share with a parent</h2>
    <p>{code ? 'Sharing is on. Your parent’s page updates by itself.' : 'Let a parent follow your reading on their own phone. It’s off until you turn it on.'}</p>
    <div className="two list"><div><b>They can see</b><ul><li>Articles you finish, with dates</li><li>Sessions you tick</li><li>How many words you’ve saved and know</li><li>Your rank and badges</li><li>When the app last sent an update</li></ul></div>
      <div><b>They can’t see</b><ul><li>Your name</li><li>Your saved questions</li><li>Your exam scores</li><li>What’s in articles you add yourself</li></ul></div></div>
    {code ? <><QR text={url} /><p>Point the camera of your parent’s phone at this code, or send them the link. Only share it with someone you trust: anyone who has the link can see the page.</p>
      {status === 'waiting' && <p className="note">The latest update hasn’t been sent. It will go when you’re online.</p>}
      <div className="row"><button className="btn" onClick={send}>Send link</button>
        <button className="btn line" onClick={act(async () => { await turnOff(); await turnOn() }, 'New link made. The old one no longer works.', 'Couldn’t make a new link. Check your connection and try again.')}>Make a new link</button>
        <button className="btn line" onClick={act(turnOff, 'Sharing is off, and the shared copy is deleted.', 'Couldn’t turn sharing off. Go online and try again.')}>Turn off sharing</button></div></>
      : <button className="btn" disabled={status === 'busy'} onClick={act(turnOn, 'Sharing is on.', 'Couldn’t turn on sharing. Check your connection and try again.')}>{status === 'busy' ? 'Turning on…' : 'Turn on sharing'}</button>}
    <p role="status">{msg}</p>
  </>
}
