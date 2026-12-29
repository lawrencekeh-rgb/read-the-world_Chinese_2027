import { weekNo } from '../lib/dates'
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
export interface Task { zh: string; en: string; tips: string[] }
const TIPS = ['Say your main point in one sentence first.', 'Give a reason, then an example from something you read.', 'Do it twice. The second time, use fewer pauses.']
/** A speaking task each week. Every fourth week it is the "I'm a creator" video. */
export function speakTask(n = weekNo()): Task {
  if (((n % 4) + 4) % 4 === 3) return {
    zh: '我是创作者：从你读过的文章里选一个故事，用自己的话说一到两分钟，拍成视频给家人看。',
    en: 'I’m a creator: retell a story from an article in a one- to two-minute video for your family. Use your phone’s camera. It doesn’t need to go online.',
    tips: ['Hook viewers in the first ten seconds.', 'Tell one story, in your own words.', 'End with a question for viewers.'] }
  const [zh, en] = SPEAK[((n % SPEAK.length) + SPEAK.length) % SPEAK.length]
  return { zh, en, tips: TIPS }
}
