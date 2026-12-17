import './style.css'
import { Synth } from './audio'
import { BallPath } from './path'
import { createSong, isSongId, type Song, type SongId } from './score'
import { Stage } from './stage'

type Mode = 'idle' | 'playing' | 'paused' | 'ended'

interface TrackBundle {
  song: Song
  path: BallPath
  pans: number[]
}

const tracks = new Map<SongId, TrackBundle>()

function loadTrack(id: SongId): TrackBundle {
  const cached = tracks.get(id)
  if (cached) return cached
  const song = createSong(id)
  const path = new BallPath(song)
  const pans = path.noteHits.map((hit) => hit.position.x / 2.4)
  const bundle = { song, path, pans }
  tracks.set(id, bundle)
  return bundle
}

const params = new URLSearchParams(location.search)
const preview = Number(params.get('preview'))
const initialParam = params.get('song')
let active = loadTrack(isSongId(initialParam) ? initialParam : 'huanghun')

const stage = new Stage(document.querySelector<HTMLElement>('#stage')!, active.path, active.song)
const synth = new Synth()

const picker = document.querySelector<HTMLElement>('#picker')!
const songSelect = document.querySelector<HTMLSelectElement>('#song-select')!
const intro = document.querySelector<HTMLElement>('#intro')!
const titleHeading = document.querySelector<HTMLElement>('#title')!
const metaText = document.querySelector<HTMLElement>('#meta')!
const startButton = document.querySelector<HTMLButtonElement>('#start')!
const controls = document.querySelector<HTMLElement>('#controls')!
const toggleButton = document.querySelector<HTMLButtonElement>('#toggle')!
const restartButton = document.querySelector<HTMLButtonElement>('#restart')!
const progress = document.querySelector<HTMLProgressElement>('#progress')!
const nowSinging = document.querySelector<HTMLElement>('#now')!

const MIN_FRAME_GAP = matchMedia('(pointer: coarse)').matches ? 10.5 : 0
let mode: Mode = 'idle'
let lastFrame = performance.now()
let lastPhrase = -1
let switchVersion = 0

function applySongMeta(song: Song): void {
  document.title = `${song.title} · 弹珠音板`
  titleHeading.textContent = song.title
  metaText.textContent = song.meta
  songSelect.value = song.id
}

function setMode(next: Mode): void {
  mode = next
  document.body.dataset.mode = next
  const playing = next === 'playing'
  const previewOnly = next === 'idle' && preview > 0
  toggleButton.setAttribute('aria-label', playing ? '暂停' : '继续播放')
  toggleButton.dataset.state = playing ? 'pause' : 'play'
  controls.hidden = next === 'idle'
  intro.hidden = (next !== 'idle' && next !== 'ended') || previewOnly
  picker.hidden = previewOnly
  startButton.textContent = next === 'ended' ? '再听一遍' : '开始播放'
}

async function start(): Promise<void> {
  await synth.start()
  lastPhrase = -1
  nowSinging.textContent = ''
  setMode('playing')
}

async function selectSong(nextId: SongId): Promise<void> {
  if (nextId === active.song.id) return
  switchVersion += 1
  const version = switchVersion
  const wasPlaying = mode === 'playing'

  active = loadTrack(nextId)
  lastPhrase = -1
  nowSinging.textContent = ''
  progress.value = 0
  applySongMeta(active.song)
  stage.load(active.path, active.song)

  if (wasPlaying) {
    await synth.start()
    if (version !== switchVersion) return
    setMode('playing')
  } else {
    await synth.stop()
    if (version !== switchVersion) return
    setMode('idle')
  }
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
  return active.song.phrases.findIndex((phrase) => time >= phrase.start - 0.15 && time <= phrase.end + 0.4)
}

songSelect.addEventListener('change', () => {
  if (isSongId(songSelect.value)) void selectSong(songSelect.value)
})
startButton.addEventListener('click', () => void start())
toggleButton.addEventListener('click', () => void toggle())
restartButton.addEventListener('click', () => void start())
window.addEventListener('keydown', (event) => {
  if (event.target instanceof HTMLButtonElement || event.target instanceof HTMLSelectElement) return
  if (event.code === 'Space') {
    event.preventDefault()
    void toggle()
  } else if (event.key === 'r' || event.key === 'R') {
    void start()
  }
})

stage.renderer.setAnimationLoop((now: number) => {
  if (now - lastFrame < MIN_FRAME_GAP) return
  const frameDelta = Math.min(0.1, (now - lastFrame) / 1000)
  lastFrame = now

  const { song, pans } = active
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

applySongMeta(active.song)
setMode('idle')
