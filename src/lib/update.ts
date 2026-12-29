// Picks up a newly published version without anyone reinstalling or clearing anything.
// Saved data lives apart from the app files, so an update never touches it.
let ready = false
const mine = () => [...document.scripts].map(x => x.src.match(/assets\/index-[\w-]+\.js/)?.[0]).find(Boolean)
const typing = () => { const a = document.activeElement; return !!a && /INPUT|TEXTAREA|SELECT/.test(a.tagName) }
async function check() {
  if ((window as any).claude || !import.meta.env.PROD) return
  try {
    const now = (await (await fetch('./', { cache: 'no-store' })).text()).match(/assets\/index-[\w-]+\.js/)?.[0]
    ready = !!now && !!mine() && now !== mine()
    if (ready && !typing() && /^#?(today)?$/.test(location.hash)) location.reload()
  } catch { /* offline: try again next time */ }
}
/** Called when he moves between screens, a safe moment to switch versions. */
export const switchIfReady = () => { if (ready) { ready = false; location.reload() } }
export function watchUpdates() {
  check()
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check() })
  setInterval(check, 30 * 60e3)
}
