import type { Song } from './score'

export interface Vec2 {
  x: number
  y: number
}

export interface Hit {
  time: number
  position: Vec2
  velocityIn: Vec2
  velocityOut: Vec2
  normal: Vec2
}

export const GRAVITY = 5.5
export const DESCENT_SPEED = 2.1
export const BALL_RADIUS = 0.3
const DROP_HEIGHT = 2.4
const LANE = 2.7
const MAX_TILT = (60 * Math.PI) / 180

function mulberry32(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let value = Math.imul(state ^ (state >>> 15), 1 | state)
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296
  }
}

export class BallPath {
  readonly hits: Hit[]
  readonly releaseTime: number
  readonly start: Vec2

  constructor(song: Song, seed = 20261124) {
    const random = mulberry32(seed)
    const times = song.events.map((event) => event.time)
    const positions: Vec2[] = [{ x: 0, y: 0 }]
    let direction = 1

    for (let index = 1; index < times.length; index += 1) {
      const dt = times[index] - times[index - 1]
      const previous = positions[index - 1]
      if (random() < 0.32) direction *= -1
      const reach = Math.min(2.2, Math.max(0.72, 0.5 + 0.85 * dt)) * (0.8 + random() * 0.35)
      let x = previous.x + direction * reach
      if (Math.abs(x) > LANE) {
        direction *= -1
        x = previous.x + direction * reach
      }
      positions.push({ x, y: previous.y - Math.max(DESCENT_SPEED * dt, 0.5) })
    }

    const velocityOut: Vec2[] = []
    for (let index = 0; index < positions.length - 1; index += 1) {
      const dt = times[index + 1] - times[index]
      const from = positions[index]
      const to = positions[index + 1]
      velocityOut.push({
        x: (to.x - from.x) / dt,
        y: (to.y - from.y + 0.5 * GRAVITY * dt * dt) / dt,
      })
    }
    const lastDirection = Math.sign(positions.at(-1)!.x) || 1
    velocityOut.push({ x: -lastDirection * 1.1, y: 2.2 })

    const dropSpeed = Math.sqrt(2 * GRAVITY * DROP_HEIGHT)
    this.hits = positions.map((position, index) => {
      let velocityIn: Vec2
      if (index === 0) {
        velocityIn = { x: 0, y: -dropSpeed }
      } else {
        const dt = times[index] - times[index - 1]
        const previous = velocityOut[index - 1]
        velocityIn = { x: previous.x, y: previous.y - GRAVITY * dt }
      }
      const out = velocityOut[index]
      let angle = Math.atan2(out.x - velocityIn.x, out.y - velocityIn.y)
      angle = Math.max(-MAX_TILT, Math.min(MAX_TILT, angle))
      return {
        time: times[index],
        position,
        velocityIn,
        velocityOut: out,
        normal: { x: Math.sin(angle), y: Math.cos(angle) },
      }
    })

    this.releaseTime = times[0] - dropSpeed / GRAVITY
    this.start = { x: 0, y: DROP_HEIGHT }
  }

  private segmentAt(time: number): number {
    let low = 0
    let high = this.hits.length - 1
    while (low < high) {
      const mid = (low + high + 1) >> 1
      if (this.hits[mid].time <= time) low = mid
      else high = mid - 1
    }
    return low
  }

  sample(time: number, position: Vec2, velocity: Vec2): void {
    const first = this.hits[0]
    if (time <= this.releaseTime) {
      position.x = this.start.x
      position.y = this.start.y
      velocity.x = 0
      velocity.y = 0
      return
    }
    if (time < first.time) {
      const elapsed = time - this.releaseTime
      position.x = this.start.x
      position.y = this.start.y - 0.5 * GRAVITY * elapsed * elapsed
      velocity.x = 0
      velocity.y = -GRAVITY * elapsed
      return
    }
    const hit = this.hits[this.segmentAt(time)]
    const elapsed = time - hit.time
    position.x = hit.position.x + hit.velocityOut.x * elapsed
    position.y = hit.position.y + hit.velocityOut.y * elapsed - 0.5 * GRAVITY * elapsed * elapsed
    velocity.x = hit.velocityOut.x
    velocity.y = hit.velocityOut.y - GRAVITY * elapsed
  }

  focusY(time: number): number {
    const first = this.hits[0]
    const last = this.hits.at(-1)!
    if (time <= first.time) return first.position.y + Math.max(0, first.time - time) * DESCENT_SPEED * 0.6
    if (time >= last.time) return last.position.y - (time - last.time) * DESCENT_SPEED
    const index = this.segmentAt(time)
    const from = this.hits[index]
    const to = this.hits[index + 1]
    const progress = (time - from.time) / (to.time - from.time)
    return from.position.y + (to.position.y - from.position.y) * progress
  }

  get bottom(): number {
    return this.hits.at(-1)!.position.y
  }
}
