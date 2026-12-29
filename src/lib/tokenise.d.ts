export type Dict = Map<string, [string, string][]>
export type Tok = number | string
export type Word = [string, string, string]
export function parseDict(text: string): Dict
export function tokenise(paras: string[], dict: Dict, pinyin: (s: string, o: object) => string[], gloss?: Record<string, string>, said?: Record<string, string>): { paras: Tok[][]; words: Word[] }
