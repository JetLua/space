import { midiToFrequency, type MusicEvent } from './score'

const PARTIALS: Array<[ratio: number, gain: number, decay: number]> = [
  [1, 1, 2.2],
  [2, 0.16, 1.1],
  [2.756, 0.2, 0.75],
  [4.07, 0.06, 0.42],
  [5.404, 0.045, 0.28],
]

function createImpulse(context: AudioContext, seconds: number, decay: number): AudioBuffer {
  const length = Math.floor(context.sampleRate * seconds)
  const buffer = context.createBuffer(2, length, context.sampleRate)
  for (let channel = 0; channel < 2; channel += 1) {
    const data = buffer.getChannelData(channel)
    let smooth = 0
    for (let index = 0; index < length; index += 1) {
      const progress = index / length
      smooth = smooth * 0.55 + (Math.random() * 2 - 1) * 0.45
      data[index] = smooth * (1 - progress) ** decay
    }
  }
  return buffer
}

export class Synth {
  private context: AudioContext | null = null
  private output: GainNode | null = null
  private bus: GainNode | null = null
  private reverb: ConvolverNode | null = null
  private noise: AudioBuffer | null = null
  private startAt = 0
  private nextEvent = 0

  get running(): boolean {
    return this.context?.state === 'running'
  }

  async start(): Promise<void> {
    if (!this.context) this.setup()
    const context = this.context!
    await context.resume()
    this.replaceBus()
    this.startAt = context.currentTime + 0.15
    this.nextEvent = 0
  }

  async pause(): Promise<void> {
    await this.context?.suspend()
  }

  async resume(): Promise<void> {
    await this.context?.resume()
  }

  async stop(): Promise<void> {
    if (!this.context) return
    this.replaceBus()
    this.nextEvent = 0
    await this.context.suspend()
  }

  songTime(): number {
    const context = this.context
    if (!context) return 0
    const latency = context.outputLatency || context.baseLatency || 0
    return context.currentTime - this.startAt - latency
  }

  playNote(event: MusicEvent, pan: number): void {
    if (this.context?.state === 'running') this.strike(event, this.context.currentTime, pan)
  }

  playBeatAt(songTime: number, downbeat: boolean): void {
    const context = this.context
    if (context?.state !== 'running' || !this.bus) return
    const when = this.startAt + songTime
    if (when < context.currentTime - 0.025) return
    const start = Math.max(when, context.currentTime)
    const end = start + (downbeat ? 0.14 : 0.045)
    const tone = context.createOscillator()
    const gain = context.createGain()
    tone.frequency.setValueAtTime(downbeat ? 125 : 860, start)
    tone.frequency.exponentialRampToValueAtTime(downbeat ? 58 : 600, end)
    gain.gain.setValueAtTime(0, start)
    gain.gain.linearRampToValueAtTime(downbeat ? 0.11 : 0.04, start + 0.003)
    gain.gain.exponentialRampToValueAtTime(0.0001, end)
    tone.connect(gain).connect(this.bus)
    tone.start(start)
    tone.stop(end)
    tone.onended = () => { tone.disconnect(); gain.disconnect() }
  }

  schedule(events: MusicEvent[], pans: number[]): void {
    const context = this.context
    if (!context || context.state !== 'running') return
    const horizon = context.currentTime + 0.25
    while (this.nextEvent < events.length) {
      const event = events[this.nextEvent]
      const when = this.startAt + event.time
      if (when > horizon) break
      if (when > context.currentTime - 0.04) {
        this.strike(event, Math.max(when, context.currentTime), pans[this.nextEvent] ?? 0)
      }
      this.nextEvent += 1
    }
  }

  private setup(): void {
    const context = new AudioContext({ latencyHint: 'interactive' })
    const compressor = context.createDynamicsCompressor()
    compressor.threshold.value = -16
    compressor.ratio.value = 3
    compressor.attack.value = 0.004
    compressor.release.value = 0.2

    const output = context.createGain()
    output.gain.value = 0.7
    output.connect(compressor).connect(context.destination)

    const reverb = context.createConvolver()
    reverb.buffer = createImpulse(context, 3.2, 3.4)
    const wet = context.createGain()
    wet.gain.value = 0.42
    reverb.connect(wet).connect(output)

    const noise = context.createBuffer(1, context.sampleRate * 0.05, context.sampleRate)
    const data = noise.getChannelData(0)
    for (let index = 0; index < data.length; index += 1) data[index] = Math.random() * 2 - 1

    this.context = context
    this.output = output
    this.reverb = reverb
    this.noise = noise
  }

  private replaceBus(): void {
    const context = this.context!
    const previous = this.bus
    if (previous) {
      previous.gain.setTargetAtTime(0, context.currentTime, 0.03)
      setTimeout(() => previous.disconnect(), 400)
    }
    const bus = context.createGain()
    bus.connect(this.output!)
    bus.connect(this.reverb!)
    this.bus = bus
  }

  private strike(event: MusicEvent, when: number, pan: number): void {
    const context = this.context!
    const frequency = midiToFrequency(event.midi)
    const voice = context.createStereoPanner()
    voice.pan.value = Math.max(-0.8, Math.min(0.8, pan))
    voice.connect(this.bus!)

    const level = 0.22 * (1 - (event.midi - 62) * 0.012)
    const sustain = Math.min(1.6, event.duration * 0.45)
    let end = when
    let longest: AudioScheduledSourceNode | null = null

    for (const [ratio, gain, decay] of PARTIALS) {
      const partialFrequency = frequency * ratio
      if (partialFrequency > 16000) continue
      const oscillator = context.createOscillator()
      oscillator.frequency.value = partialFrequency
      const envelope = context.createGain()
      const length = decay + (ratio === 1 ? sustain : sustain * 0.3)
      envelope.gain.setValueAtTime(0, when)
      envelope.gain.linearRampToValueAtTime(level * gain, when + 0.003)
      envelope.gain.exponentialRampToValueAtTime(0.0001, when + length)
      oscillator.connect(envelope).connect(voice)
      oscillator.start(when)
      oscillator.stop(when + length + 0.05)
      if (when + length + 0.05 > end) {
        end = when + length + 0.05
        longest = oscillator
      }
    }

    const body = context.createOscillator()
    body.type = 'triangle'
    body.frequency.value = frequency
    const bodyFilter = context.createBiquadFilter()
    bodyFilter.type = 'lowpass'
    bodyFilter.frequency.value = frequency * 3
    const bodyGain = context.createGain()
    const bodyLength = 0.6 + sustain
    bodyGain.gain.setValueAtTime(0, when)
    bodyGain.gain.linearRampToValueAtTime(level * 0.35, when + 0.012)
    bodyGain.gain.exponentialRampToValueAtTime(0.0001, when + bodyLength)
    body.connect(bodyFilter).connect(bodyGain).connect(voice)
    body.start(when)
    body.stop(when + bodyLength + 0.05)
    if (when + bodyLength + 0.05 > end) longest = body

    const click = context.createBufferSource()
    click.buffer = this.noise
    const clickFilter = context.createBiquadFilter()
    clickFilter.type = 'bandpass'
    clickFilter.frequency.value = Math.min(9000, frequency * 5)
    clickFilter.Q.value = 2.5
    const clickGain = context.createGain()
    clickGain.gain.setValueAtTime(level * 0.5, when)
    clickGain.gain.exponentialRampToValueAtTime(0.0001, when + 0.035)
    click.connect(clickFilter).connect(clickGain).connect(voice)
    click.start(when)

    ;(longest ?? body).onended = () => voice.disconnect()
  }
}
