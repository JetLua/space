import './style.css'
import { Synth } from './audio'
import { BallPath } from './path'
import { createSong } from './score'
import { Stage } from './stage'

type Mode = 'idle' | 'playing' | 'paused' | 'ended'

const song = createSong()
const path = new BallPath(song)
const pans = path.hits.map((hit) => hit.position.x / 4)
const stage = new Stage(document.querySelector<HTMLElement>('#stage')!, path, song)
const synth = new Synth()

const intro = document.querySelector<HTMLElement>('#intro')!
const startButton = document.querySelector<HTMLButtonElement>('#start')!
const controls = document.querySelector<HTMLElement>('#controls')!
const toggleButton = document.querySelector<HTMLButtonElement>('#toggle')!
const restartButton = document.querySelector<HTMLButtonElement>('#restart')!
const progress = document.querySelector<HTMLProgressElement>('#progress')!
const nowSinging = document.querySelector<HTMLElement>('#now')!

const preview = Number(new URLSearchParams(location.search).get('preview'))
let mode: Mode = 'idle'
let lastFrame = performance.now()
let lastPhrase = -1

function setMode(next: Mode): void {
  mode = next
  document.body.dataset.mode = next
  const playing = next === 'playing'
  toggleButton.setAttribute('aria-label', playing ? '暂停' : '继续播放')
  toggleButton.dataset.state = playing ? 'pause' : 'play'
  controls.hidden = next === 'idle'
  intro.hidden = (next !== 'idle' && next !== 'ended') || (next === 'idle' && preview > 0)
  startButton.textContent = next === 'ended' ? '再听一遍' : '开始播放'
}

async function start(): Promise<void> {
  await synth.start()
  lastPhrase = -1
  setMode('playing')
}

async function toggle(): Promise<void> {
  if (mode === 'playing') {
    await synth.pause()
    setMode('paused')
  } else if (mode === 'paused') {
    await synth.resume()
    setMode('playing')
  } else {
    await start()
  }
}

function currentPhrase(time: number): number {
  return song.phrases.findIndex((phrase) => time >= phrase.start - 0.15 && time <= phrase.end + 0.4)
}

startButton.addEventListener('click', () => void start())
toggleButton.addEventListener('click', () => void toggle())
restartButton.addEventListener('click', () => void start())
window.addEventListener('keydown', (event) => {
  if (event.target instanceof HTMLButtonElement) return
  if (event.code === 'Space') {
    event.preventDefault()
    void toggle()
  } else if (event.key === 'r' || event.key === 'R') {
    void start()
  }
})

stage.renderer.setAnimationLoop(() => {
  const now = performance.now()
  const frameDelta = Math.min(0.1, (now - lastFrame) / 1000)
  lastFrame = now

  let time = 0
  if (mode === 'idle' && preview > 0) time = preview
  else if (mode !== 'idle') time = Math.max(0, synth.songTime())
  if (mode === 'ended') time = song.duration

  if (mode === 'playing') {
    synth.schedule(song.events, pans)
    if (time >= song.duration) setMode('ended')
  }

  progress.value = time / song.duration
  const phrase = mode === 'idle' ? -1 : currentPhrase(time)
  if (phrase !== lastPhrase && phrase >= 0) {
    nowSinging.textContent = song.phrases[phrase].text
    lastPhrase = phrase
  }

  stage.render(time, frameDelta)
})

setMode('idle')
