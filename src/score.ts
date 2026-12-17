export type SongId = 'huanghun' | 'yiluxiangbei'

export interface SongInfo {
  id: SongId
  title: string
  meta: string
}

export interface MusicEvent {
  time: number
  duration: number
  midi: number
  degree: number
  syllable: string
  phrase: number
}

export interface Phrase {
  text: string
  start: number
  end: number
  firstEvent: number
  lastEvent: number
}

export interface Song {
  id: SongId
  title: string
  meta: string
  bpm: number
  events: MusicEvent[]
  phrases: Phrase[]
  duration: number
}

interface Token {
  degree: number
  octave: number
  beats: number
  tieNext: boolean
}

interface Section {
  bars: string
  lyrics: string
}

interface ScoreDefinition extends SongInfo {
  bpm: number
  tonicMidi: number
  sections: Section[]
}

const LEAD_IN = 1.0
const SCALE = [0, 0, 2, 4, 5, 7, 9, 11]
const TOKEN = /^([0-7])([,']*)([_=]?)(\.?)(~?)$/

const HUANGHUN_VERSE = `
  0 0_ 6,_ 6,_ 7,_ 1_ 6,_ | 3 - - - |
  0_ 2_ 2_ 3_ 3_ 2_ 1_ 5,_ | 6, - - - |
  0_ 5,_ 5,_ 6,_ 6,_ 5,_ 1 | 1 1 1_ 1_~ 1_ 2_ |
  0_ 1_ 2_ 1_ 2_ 1_ 2_ 5,_ | 6, - - - |
  0 0_ 6,_ 6,_ 7,_ 1_ 6,_ | 3 - - - |
  0 0_ 2_ 2_ 3_ 3_ 2_ | 1_ 5,_ 6, - - |
  0 0_ 5,_ 5,_ 6,_ 6,_ 5,_ | 1 1 1 1_ 1_~ |
  1_ 2_ 0_ 1_ 2_ 1_ 2_ 1_ | 1_ 5,_ 6, - - |
`

const HUANGHUN_CHORUS = `
  0 0 1_ 1_ 2_ 2_ | 3_ 3_ 3_ 3_ 3_ 3_ 3_ 5_ |
  6_ 5_ 5_ 2_ 0_ 2_ 3_ 5_ | 6_ 6_ 6_ 6_ 6_ 5_ 5_ 2_ |
  3 0_ 2=~ 3= 2_ 3_ 5_ 3_ | 6, 0_ 6,_ 6,_ 1_ 1_ 6,_ |
  5, 0_ 5,_ 5,_ 3,_ 3,_ 5,_~ | 5,_~ 6,_ 6, - - |
`

const NORTH_VERSE = `
  0. 4_ 4_ 3_ 2_ 1_ | 2_ 3_~ 3 - - |
  0. 4_ 4_ 3_ 2_ 1_ | 2_ 1_~ 1~ 1_ 1_ 3_ 5_ |
  5 1 6_ 5_ 5_ 3_ | 5 1 6_ 5_ 5_ 3_ |
  3_ 2_~ 2 6_ 5_ 5_ 3_ | 3_. 2=~ 2 - - |
  0. 4_ 4_ 3_ 2_ 1_ | 2_ 3_~ 3 - - |
  0. 4_ 4_ 3_ 2_ 1_ | 2_. 1=~ 1~ 1_ 1_ 3_ 7_ |
  7_ 1'_~ 1'_ 1'_ 1'_ 2'_ 2'_ 1'_ | 7_ 1'_~ 1'_ 1'_ 1'_ 2'_ 1'_ 2'_ |
  3'_ 2'_~ 2'_ 1'_ 1'_ 2'_ 1'_ 2'_ | 3'_ 4'_ 3'_ 2'_~ 2'_ 5_ 5_ 2'_ |
`

const NORTH_CHORUS = `
  2'_. 1'=~ 1'_ 3'_ 3'_ 2'_ 7_ 6_ | 6_. 5=~ 5~ 5_ 5_ 5_ 1'_ |
  1'_ 4_~ 4_ 1'_ 7_ 7_ 1'_ 2'_ | 2'_. 3'=~ 3' 0_ 5_ 5_ 2'_ |
  2'_. 1'=~ 1'_ 3'_ 3'_ 2'_ 7_ 6_ | 6_ 5_ 5_ 3= 2'=~ 2'= 1'_.~ 1'_. 5= |
  5_ 6= 1=~ 1_ 1_ 4_ 3_ 2_.~ 1= |
`

const NORTH_BRIDGE = `1~ - 1_ 5_ 5_ 2'_ |`

const NORTH_CODA = `
  1 - - 0_. 5= | 5_ 6= 1=~ 1_ 1_ | 4_ 3_ 2~ 2 - | 1~ - 1 - |
`

const NORTH_LYRICS = [
  '后视镜里的世界',
  '越来越远的道别',
  '你转身向背',
  '侧脸还是很美',
  '我用眼光去追',
  '竟听见你的泪',
  '在车窗外面徘徊',
  '是我错失的机会',
  '你站的方位',
  '跟我中间隔着泪',
  '街景一直在后退',
  '你的崩溃在窗外零碎',
  '我一路向北',
  '离开有你的季节',
  '你说你好累',
  '已无法再爱上谁',
  '风在山路吹',
  '过往的画面',
  '全都是我不对',
  '细数惭愧',
  '我伤你几回',
  '我一路向北',
  '离开有你的季节',
  '方向盘周围',
  '回转着我的后悔',
  '我加速超越',
  '却甩不掉紧紧跟随的伤悲',
  '细数惭愧',
  '我伤你几回',
  '停止狼狈',
  '就让错纯粹',
].join('，')

const SCORES: Record<SongId, ScoreDefinition> = {
  huanghun: {
    id: 'huanghun',
    title: '黄昏',
    meta: '小刚 演唱 · 周传雄 词曲 · 1=♭B 4/4',
    bpm: 72,
    tonicMidi: 70,
    sections: [
      {
        bars: HUANGHUN_VERSE,
        lyrics:
          '过完整个夏天，忧伤并没有好一些，开车行驶在公路无际无边，有离开自己的感觉，唱不完一首歌，疲倦还剩下黑眼圈，感情的世界伤害在所难免，黄昏再美终要黑夜',
      },
      {
        bars: HUANGHUN_CHORUS,
        lyrics: '依然记得，从你口中说出再见，坚决如铁，昏暗中，有种烈日灼身的错觉，黄昏的地平线，画出一句离别，爱情进入永夜',
      },
      {
        bars: HUANGHUN_CHORUS,
        lyrics: '依然记得，从你眼中滑落的泪，伤心欲绝，混乱中，有种热泪烧伤的错觉，黄昏的地平线，割断幸福喜悦，相爱已经幻灭',
      },
    ],
  },
  yiluxiangbei: {
    id: 'yiluxiangbei',
    title: '一路向北',
    meta: '周杰伦 演唱 · 方文山 词 · 周杰伦 曲 · 1=F 4/4',
    bpm: 67,
    tonicMidi: 65,
    sections: [
      {
        bars: NORTH_VERSE + NORTH_CHORUS + NORTH_BRIDGE + NORTH_CHORUS + NORTH_CODA,
        lyrics: NORTH_LYRICS,
      },
    ],
  },
}

export const SONGS: readonly SongInfo[] = Object.values(SCORES).map(({ id, title, meta }) => ({ id, title, meta }))

export function isSongId(value: string | null): value is SongId {
  return value !== null && value in SCORES
}

function parseBars(source: string): { tokens: Token[]; beats: number } {
  const tokens: Token[] = []
  const bars = source
    .split('|')
    .map((bar) => bar.trim())
    .filter(Boolean)
  let totalBeats = 0

  bars.forEach((bar, index) => {
    let barBeats = 0
    for (const raw of bar.split(/\s+/)) {
      if (raw === '-') {
        const last = tokens.at(-1)
        if (!last) throw new Error('Dash without a preceding note')
        last.beats += 1
        barBeats += 1
        continue
      }
      const match = TOKEN.exec(raw)
      if (!match) throw new Error(`Unknown token "${raw}"`)
      const [, digit, marks, length, dotted, tie] = match
      let beats = length === '_' ? 0.5 : length === '=' ? 0.25 : 1
      if (dotted) beats *= 1.5
      const octave = [...marks].reduce((sum, mark) => sum + (mark === "'" ? 1 : -1), 0)
      tokens.push({ degree: Number(digit), octave, beats, tieNext: tie === '~' })
      barBeats += beats
    }
    if (Math.abs(barBeats - 4) > 1e-6 && Math.abs(barBeats - 2) > 1e-6) {
      console.warn(`Bar ${index + 1} has ${barBeats} beats: ${bar}`)
    }
    totalBeats += barBeats
  })

  return { tokens, beats: totalBeats }
}

export function midiToFrequency(midi: number): number {
  return 440 * 2 ** ((midi - 69) / 12)
}

export function createSong(id: SongId = 'huanghun'): Song {
  const definition = SCORES[id]
  const secondsPerBeat = 60 / definition.bpm
  const events: MusicEvent[] = []
  const phrases: Phrase[] = []
  let sectionBeat = 0

  for (const section of definition.sections) {
    const { tokens, beats } = parseBars(section.bars)
    const lyricPhrases = section.lyrics.split('，').map((text) => [...text.replace(/\s/g, '')])
    let beat = sectionBeat
    let carry: { event: MusicEvent; beats: number } | null = null
    let phraseIndex = 0
    let syllableIndex = 0
    const timing = new Map<MusicEvent, number>()

    for (const token of tokens) {
      if (token.degree === 0) {
        beat += token.beats
        carry = null
        continue
      }
      const midi = definition.tonicMidi + SCALE[token.degree] + token.octave * 12
      let current: MusicEvent
      if (carry && carry.event.midi === midi) {
        current = carry.event
        timing.set(current, (timing.get(current) ?? 0) + token.beats)
      } else {
        let syllable = ''
        let phrase = phrases.length + phraseIndex
        if (!carry) {
          const words = lyricPhrases[phraseIndex]
          if (!words) throw new Error('More notes than lyrics')
          syllable = words[syllableIndex]
          phrase = phrases.length + phraseIndex
          syllableIndex += 1
          if (syllableIndex >= words.length) {
            phraseIndex += 1
            syllableIndex = 0
          }
        } else {
          phrase = carry.event.phrase
        }
        current = {
          time: LEAD_IN + beat * secondsPerBeat,
          duration: 0,
          midi,
          degree: token.degree,
          syllable,
          phrase,
        }
        timing.set(current, token.beats)
        events.push(current)
      }
      carry = token.tieNext ? { event: current, beats: token.beats } : null
      beat += token.beats
    }

    if (phraseIndex !== lyricPhrases.length || syllableIndex !== 0) {
      console.warn('Lyrics and notes are out of sync', section.lyrics)
    }
    for (const [event, eventBeats] of timing) event.duration = eventBeats * secondsPerBeat

    for (const words of lyricPhrases) {
      phrases.push({ text: words.join(''), start: 0, end: 0, firstEvent: -1, lastEvent: -1 })
    }
    sectionBeat += beats
  }

  events.forEach((event, index) => {
    const phrase = phrases[event.phrase]
    if (phrase.firstEvent < 0) {
      phrase.firstEvent = index
      phrase.start = event.time
    }
    phrase.lastEvent = index
    phrase.end = event.time + event.duration
  })

  const last = events.at(-1)!
  return {
    id: definition.id,
    title: definition.title,
    meta: definition.meta,
    bpm: definition.bpm,
    events,
    phrases,
    duration: last.time + last.duration + 2.5,
  }
}
