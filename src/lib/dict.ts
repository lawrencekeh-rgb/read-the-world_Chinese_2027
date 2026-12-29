import { parseDict, tokenise, type Dict } from './tokenise.js'
let loading: Promise<{ dict: Dict; pinyin: any }> | null = null
/** The full dictionary is large, so it loads only when a pasted article needs it. */
export function loadDict() {
  return loading ??= Promise.all([
    fetch('./dict.txt').then(r => { if (!r.ok) throw Error('dictionary'); return r.text() }), import('pinyin-pro'),
  ]).then(([t, p]) => ({ dict: parseDict(t), pinyin: p.pinyin })).catch(e => { loading = null; throw e })
}
export async function split(text: string) {
  const { dict, pinyin } = await loadDict()
  return tokenise(text.split(/\n+/).map(s => s.trim()).filter(Boolean), dict, pinyin)
}
