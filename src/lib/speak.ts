// Reads Chinese aloud: the device's own voice, or Claude's when opened inside Claude.
let tts: any = null
let wake = () => {}
export async function initSpeech(changed: () => void) {
  wake = changed
  if ('speechSynthesis' in window) speechSynthesis.addEventListener?.('voiceschanged', changed)
  try { tts = await (window as any).claude?.use?.('tts') ?? null; if (tts) changed() } catch { /* use the device voice */ }
}
const voice = () => 'speechSynthesis' in window ? speechSynthesis.getVoices().filter(v => /^(zh|cmn)/i.test(v.lang) && !/HK|yue/i.test(v.lang))
  .sort((a, b) => +/CN|Hans/i.test(b.lang) - +/CN|Hans/i.test(a.lang))[0] : undefined
export const canSpeak = () => !!voice() || !!tts
let turn = 0
export function stop() { turn++; try { speechSynthesis?.cancel() } catch { /* none */ } try { tts?.stop() } catch { /* none */ } }
/** Resolves true when everything was spoken, false when stopped or not possible. */
export async function speak(lines: string[], rate = 0.85): Promise<boolean> {
  stop()
  const me = turn, v = voice()
  try {
    if (v) {
      for (const line of lines) for (const bit of line.match(/[^。！？]+[。！？”」]*/g) ?? [line]) {
        if (me !== turn) return false
        const ok = await new Promise<boolean>(done => {
          const u = new SpeechSynthesisUtterance(bit); u.voice = v; u.lang = v.lang; u.rate = rate
          u.onend = () => done(true); u.onerror = () => done(false); speechSynthesis.speak(u)
        })
        if (!ok) return false
      }
      return me === turn
    }
    if (tts) { await tts.speak(lines.map(text => ({ text, language: 'zh-CN', rate }))); return me === turn }
  } catch (e: any) { if (e?.code === 'not_granted') { tts = null; wake() } }
  return false
}
