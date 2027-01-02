import { useState } from 'react'
import { available, connect, readCode, showCode, stopHere, syncNow, turnOff, turnOn, useSync } from './lib/sync'

export function SyncBox() {
  const { code, status, at } = useSync(), [msg, setMsg] = useState(''), [typed, setTyped] = useState('')
  if (!available) return null
  const act = (f: () => Promise<unknown>, done: string, fail: string) => () => { setMsg(''); f().then(() => setMsg(done), () => setMsg(fail)) }
  const copy = () => navigator.clipboard.writeText(showCode(code)).then(() => setMsg('Code copied.'), () => setMsg('Couldn’t copy. Type the code instead.'))
  const link = (e: React.FormEvent) => {
    e.preventDefault(); setMsg('')
    if (!readCode(typed)) { setMsg('A sync code has 16 letters and numbers. Check it and try again.'); return }
    connect(typed).then(ok => { if (ok) setTyped(''); setMsg(ok ? 'Linked. Progress from both devices is now together.' : 'No progress was found with that code. Check it and try again.') },
      () => setMsg('Couldn’t link this device. Check your connection and try again.'))
  }
  return <>
    <h2 id="sync">Use on more than one device</h2>
    {code ? <>
      <p>Sync is on. Whatever you do on one device shows up on the others.</p>
      <p>Your sync code:</p><p className="code">{showCode(code)}</p>
      <p>On your other device, open this app, go to <b>Progress</b>, then <b>Settings, sync and backup</b>, and type the code there. On an iPhone, open the app from its home screen icon first. Keep the code private: anyone who has it can open your progress.</p>
      {status === 'waiting' ? <p className="note">The latest changes haven’t synced. They’re safe on this device and will sync when you’re online.</p>
        : at > 0 && <p className="fine">Last synced at {new Date(at).toLocaleTimeString('en-SG', { hour: 'numeric', minute: '2-digit' })}.</p>}
      <div className="row"><button className="btn" onClick={copy}>Copy code</button><button className="btn line" onClick={() => { setMsg(''); syncNow() }}>Sync now</button>
        <button className="btn line" onClick={() => { stopHere(); setMsg('This device has stopped syncing. Its progress is still here.') }}>Stop on this device</button>
        <button className="btn line" onClick={act(turnOff, 'Sync is off, and the online copy is deleted. Your progress is still on each device.', 'Couldn’t turn sync off. Go online and try again.')}>Turn off everywhere</button></div>
    </> : <>
      {status === 'ended' && <p className="note">Sync was turned off on another device. Your progress is still here.</p>}
      <p>Read on your phone or your computer, and keep one set of progress. It’s off until you turn it on.</p>
      <div className="two list"><div><b>What goes online</b><ul><li>Articles, sessions, challenges and badges</li><li>Words, questions and exam scores</li><li>Articles you add, and your name</li></ul></div>
        <div><b>Who can open it</b><ul><li>Only a device with your sync code. The copy is locked with it.</li><li>The parent page can’t show it. If you share with a parent, that page keeps its short summary, now counting all your devices.</li></ul></div></div>
      <button className="btn" disabled={status === 'busy'} onClick={act(turnOn, 'Sync is on.', 'Couldn’t turn on sync. Check your connection and try again.')}>{status === 'busy' ? 'Connecting…' : 'Turn on sync'}</button>
      <form onSubmit={link}><label htmlFor="synccode">Or type the code from your other device</label>
        <div className="inline"><input id="synccode" autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={30} placeholder="ABCD-EFGH-IJKL-MNOP" value={typed} onChange={e => setTyped(e.target.value)} />
          <button className="btn line" disabled={!typed.trim() || status === 'busy'}>Link this device</button></div></form>
    </>}
    <p role="status">{msg}</p>
  </>
}
