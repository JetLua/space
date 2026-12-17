import './drive.css'
import { Synth } from './audio'
import { createDriveScene, type DriveNote, type Lane } from './drive-scene'
import { createSong } from './score'

type Mode = 'loading' | 'idle' | 'playing' | 'paused' | 'ended' | 'error'
const ROUND_SECONDS = 60
const HIT_WINDOW = 0.18
const song = createSong('yiluxiangbei')
const events = song.events.filter(event => song.phrases[event.phrase].end <= ROUND_SECONDS)
const beatLength = 60 / song.bpm
const firstBeat = events[0].time % beatLength
const notes: DriveNote[] = events.map((event, i) => ({
  time: event.time,
  lane: ((i + event.phrase) % 2) as Lane,
  state: 'pending',
}))

function element<T extends HTMLElement>(id: string): T {
  return document.getElementById(`drive-${id}`) as T
}

const road = element<HTMLVideoElement>('road')
const primary = element<HTMLButtonElement>('start')
const restart = element<HTMLButtonElement>('restart')
const pads = [element<HTMLButtonElement>('left'), element<HTMLButtonElement>('right')]
const scoreDisplay = element('score')
const comboDisplay = element('combo')
const bestDisplay = element('best')
const timeDisplay = element('time')
const progress = element<HTMLProgressElement>('progress')
const status = element('status')
const feedback = element('feedback')
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
const synth = new Synth()
let scene: Awaited<ReturnType<typeof createDriveScene>>
let mode: Mode = 'loading'
let busy = false
let time = 0
let score = 0
let combo = 0
let best = 0
let hits = 0
let firstPending = 0
let nextBeat = 0
let feedbackUntil = 0
let animationFrame = 0
let videoGeneration = 0
let nextVideoCheck = 0
const padTimers = [0, 0]

function updateControls() {
  document.body.dataset.mode = mode
  const labels: Record<Mode, string> = {
    loading: '正在准备', idle: '开始演奏', playing: '暂停', paused: '继续演奏', ended: '再来一局', error: '重新载入',
  }
  primary.textContent = labels[mode]
  primary.disabled = busy || mode === 'loading'
  restart.disabled = busy || !['playing', 'paused', 'ended'].includes(mode)
  for (const pad of pads) pad.disabled = busy || mode !== 'playing'
}

function updateCounters() {
  scoreDisplay.textContent = String(score).padStart(6, '0')
  comboDisplay.textContent = String(combo)
  bestDisplay.textContent = String(best)
}

function updateTime(value: number) {
  const second = Math.floor(value)
  const label = `${Math.floor(second / 60)}:${String(second % 60).padStart(2, '0')} / 1:00`
  if (timeDisplay.textContent !== label) timeDisplay.textContent = label
  progress.value = value
}

function showFeedback(text: string, kind: string, now: number) {
  feedback.textContent = text
  feedback.dataset.kind = kind
  feedbackUntil = now + 0.46
}

function clearExpired(now: number) {
  while (firstPending < notes.length) {
    const note = notes[firstPending]
    if (note.state === 'pending') {
      if (note.time + HIT_WINDOW >= now) break
      note.state = 'miss'
      combo = 0
      updateCounters()
      showFeedback('漏拍', 'miss', now)
    }
    firstPending++
  }
}

function tap(lane: Lane) {
  if (mode !== 'playing' || busy) return
  const now = Math.max(0, synth.songTime())
  if (now >= ROUND_SECONDS) return
  clearExpired(now)
  let nearest = -1
  let closest = Infinity
  for (let i = firstPending; i < notes.length && notes[i].time <= now + HIT_WINDOW; i++) {
    const note = notes[i]
    const distance = Math.abs(note.time - now)
    if (note.state === 'pending' && note.lane === lane && distance <= HIT_WINDOW && distance < closest) {
      nearest = i
      closest = distance
    }
  }
  scene.tap(lane, nearest >= 0, now)
  const pad = pads[lane]
  pad.dataset.pressed = 'true'
  clearTimeout(padTimers[lane])
  padTimers[lane] = window.setTimeout(() => delete pad.dataset.pressed, 130)
  if (nearest < 0) {
    showFeedback('空拍', 'empty', now)
    combo = 0
  } else {
    notes[nearest].state = 'hit'
    synth.playNote(events[nearest], lane === 0 ? -0.45 : 0.45)
    const perfect = closest <= 0.085
    score += perfect ? 100 : 65
    best = Math.max(best, ++combo)
    hits++
    showFeedback(perfect ? '精准' : '命中', perfect ? 'perfect' : 'hit', now)
  }
  updateCounters()
}

function pauseRoad() {
  videoGeneration++
  road.pause()
}

function playRoad() {
  if (reducedMotion.matches) return
  const generation = ++videoGeneration
  if (!road.hasAttribute('src')) road.src = './media/northbound-road.mp4'
  if (road.readyState >= 1) road.currentTime = time
  void road.play().then(() => {
    if (generation === videoGeneration && mode === 'playing') road.currentTime = time
  }).catch(() => { /* The poster keeps the road visible when playback is unavailable. */ })
}

function frame() {
  animationFrame = 0
  if (mode !== 'playing') return
  time = Math.max(0, Math.min(ROUND_SECONDS, synth.songTime()))
  while (firstBeat + nextBeat * beatLength < Math.min(ROUND_SECONDS - 0.35, time + 0.25)) {
    synth.playBeatAt(firstBeat + nextBeat * beatLength, nextBeat % 4 === 2)
    nextBeat++
  }
  clearExpired(time)
  if (feedback.textContent && time > feedbackUntil) feedback.textContent = ''
  scene.render(time)
  updateTime(time)
  if (time >= nextVideoCheck) {
    nextVideoCheck = time + 1
    if (!road.paused && !road.seeking && road.readyState >= 2 && Math.abs(road.currentTime - time) > 0.35) road.currentTime = time
  }
  if (time < ROUND_SECONDS) {
    animationFrame = requestAnimationFrame(frame)
    return
  }
  mode = 'ended'
  pauseRoad()
  feedback.textContent = ''
  status.textContent = `完成演奏，命中 ${hits} / ${notes.length} 个音符。`
  updateControls()
  void synth.stop().catch(() => {})
}

async function changePlayback(action: 'start' | 'toggle') {
  if (busy || mode === 'loading') return
  if (mode === 'error') { location.reload(); return }
  busy = true
  updateControls()
  try {
    if (action === 'toggle' && mode === 'playing') {
      await synth.pause()
      time = Math.max(0, synth.songTime())
      mode = 'paused'
      cancelAnimationFrame(animationFrame)
      pauseRoad()
      scene.render(time)
      updateTime(time)
      status.textContent = '演奏已暂停。'
      return
    }
    if (action === 'toggle' && mode === 'paused') {
      await synth.resume()
    } else {
      await synth.start()
      cancelAnimationFrame(animationFrame)
      for (const note of notes) note.state = 'pending'
      for (const [lane, pad] of pads.entries()) { clearTimeout(padTimers[lane]); delete pad.dataset.pressed }
      score = combo = best = hits = firstPending = nextBeat = time = nextVideoCheck = feedbackUntil = 0
      scene.reset()
      feedback.textContent = ''
      updateCounters()
    }
    mode = 'playing'
    status.textContent = '音板抵达判定线时，按下对应车道。'
    playRoad()
    frame()
  } catch {
    mode = 'error'
    pauseRoad()
    status.textContent = '音频未能启动。请重新载入后再试。'
  } finally {
    busy = false
    updateControls()
    if (document.hidden && mode === 'playing') void changePlayback('toggle')
  }
}

primary.addEventListener('click', () => void changePlayback('toggle'))
restart.addEventListener('click', () => void changePlayback('start'))
pads.forEach((pad, lane) => {
  pad.addEventListener('pointerdown', event => { if (event.button === 0) tap(lane as Lane) })
  pad.addEventListener('click', event => { if (event.detail === 0) tap(lane as Lane) })
})
element('stage').addEventListener('pointerdown', event => {
  if (event.button !== 0 || (event.target instanceof Element && event.target.closest('button, a'))) return
  const bounds = element('stage').getBoundingClientRect()
  tap(event.clientX < bounds.left + bounds.width / 2 ? 0 : 1)
})
window.addEventListener('keydown', event => {
  if (event.ctrlKey || event.altKey || event.metaKey || event.repeat) return
  if (event.code === 'Space' && !(event.target instanceof HTMLButtonElement)) {
    event.preventDefault()
    void changePlayback('toggle')
    return
  }
  const lane = ['KeyA', 'ArrowLeft'].includes(event.code) ? 0 : ['KeyD', 'ArrowRight'].includes(event.code) ? 1 : null
  if (lane !== null && mode === 'playing') { event.preventDefault(); tap(lane) }
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden && mode === 'playing') void changePlayback('toggle')
})
reducedMotion.addEventListener('change', () => {
  if (reducedMotion.matches) pauseRoad()
  else if (mode === 'playing') playRoad()
})

async function prepare() {
  updateControls()
  try {
    scene = await createDriveScene(element('canvas'), notes)
    scene.render(1.65)
    mode = 'idle'
    status.textContent = `60 秒，${notes.length} 个音符。`
    updateCounters()
    updateTime(0)
  } catch {
    mode = 'error'
    status.textContent = '3D 画面未能启动。请启用浏览器图形加速后重试。'
  }
  updateControls()
}

void prepare()
