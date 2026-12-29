import { weekNo } from '../lib/dates'
export interface Task { kind: string; zh: string; en: string; tips: string[]; min: number }
const EMAILS: Task[] = [
  { zh: '你发现了一个很好玩的 Roblox 游戏。写一封电邮给朋友，介绍这个游戏，并邀请对方一起玩。', en: 'Email a friend about a Roblox game you like and invite them to play.', tips: ['Greeting and reason for writing', 'What the game is and why it is fun', 'When to play, then a closing and your name'] },
  { zh: '星期六有一场足球比赛。写一封电邮给朋友，邀请对方一起去看，并说明时间、地点和要带的东西。', en: 'Invite a friend to a soccer match. Give the time, place and what to bring.', tips: ['Say why this match matters', 'Give the details clearly', 'Ask for a reply'] },
  { zh: '你在玩一个游戏时发现了一些可以改进的地方。写一封电邮给游戏的设计者，提出两个建议。', en: 'Email a game’s designer with two suggestions to improve it.', tips: ['Be polite: use 您', 'Give a reason for each suggestion', 'Thank them at the end'] },
  { zh: '朋友转发了一个假视频给你。写一封电邮给对方，说明你为什么觉得它是假的，并给对方一些建议。', en: 'A friend forwarded a fake video. Explain why you think it is fake and give advice.', tips: ['Be kind, not blaming', 'Give two signs that it is fake', 'Suggest how to check next time'] },
].map(t => ({ ...t, kind: 'Email', min: 150 }))
const ESSAYS: Task[] = [
  { zh: '一场难忘的球赛', en: 'An unforgettable match', tips: ['Open at the most tense moment', 'Show feelings through actions', 'End with what you learned'] },
  { zh: '我设计的游戏世界', en: 'The game world I designed', tips: ['Describe the map, characters and goal', 'You may set it in a period of history', 'Explain what players will learn or feel'] },
  { zh: '失败以后', en: 'After failing', tips: ['What went wrong, and how did it feel?', 'Think of 勾践: what did you do next?', 'Use one idiom you have saved'] },
  { zh: '如果我是范蠡，我会留下还是离开？', en: 'If I were Fan Li, would I stay or leave?', tips: ['State your choice early', 'Give two reasons with examples', 'Answer someone who disagrees'] },
].map(t => ({ ...t, kind: 'Composition', min: 300 }))
const SPEAK = [
  ['用一分钟介绍你最喜欢的 Roblox 游戏。它为什么吸引你？', 'Explain your favourite Roblox game in one minute.'],
  ['用三十秒，像球评员一样说一段精彩的进球。', 'Give a 30-second match commentary on a great goal.'],
  ['游戏应该限制玩家每个月花多少钱吗？说说你的看法。', 'Should games limit how much players can spend each month?'],
  ['项羽凿沉了自己的船。这是勇敢还是冒险？为什么？', 'Was sinking his own boats brave or reckless?'],
  ['用录像来帮助裁判，会让足球比赛更好看吗？', 'Does using video to help referees make soccer better?'],
  ['网上的视频越来越多，我们应该怎样分辨真假？', 'How should we tell real videos from fake ones?'],
  ['人类应该花钱去太空，还是先解决地球上的问题？', 'Explore space, or fix problems on Earth first?'],
  ['介绍一个你敬佩的历史人物，并说出两个理由。', 'Introduce a historical figure you admire, with two reasons.'],
]
const at = <T,>(l: T[], n: number) => l[((n % l.length) + l.length) % l.length]
export interface Week { write: Task; speak: { zh: string; en: string }; project: boolean }
/** Four-week cycle: response, email, composition, then the video project. */
export function weekTasks(discuss: string | undefined, n = weekNo()): Week {
  const phase = ((n % 4) + 4) % 4, round = Math.floor(n / 4)
  const [zh, en] = at(SPEAK, n)
  if (phase === 3) return { project: true,
    write: { kind: 'Video script', min: 150, zh: '我是创作者：从你读过的文章里选一个故事，写一份一到两分钟的视频稿。', en: 'I’m a creator: turn an article you have read into a one- to two-minute video script.', tips: ['Hook viewers in the first ten seconds', 'Tell one story, in your own words', 'End with a question for viewers'] },
    speak: { zh: '练习你的视频稿，然后用手机拍下来，给家人看。', en: 'Rehearse your script, film it with your phone’s camera and show your family. It doesn’t need to go online.' } }
  const write = phase === 1 ? at(EMAILS, round) : phase === 2 ? at(ESSAYS, round) : { kind: 'Response', min: 100,
    zh: discuss ?? '选一篇你读过的文章，写下你的想法。', en: 'Answer this question from your latest article.', tips: ['Say what you think', 'Give a reason and an example', 'Use one word you saved this week'] }
  return { write, speak: { zh, en }, project: false }
}
