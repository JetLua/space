import { BALL_RADIUS, KEY_GAP, KEY_THICKNESS, KEY_WIDTH, SLIDE_THICKNESS } from './layout'
import type { Song } from './score'

export interface Vec2 {
  x: number
  y: number
}

export type StepKind = 'note' | 'rest' | 'ramp' | 'curve'

export interface Hit {
  time: number
  kind: StepKind
  event: number
  position: Vec2
  velocityIn: Vec2
  velocityOut: Vec2
  normal: Vec2
}

interface Roll {
  time: number
  duration: number
  length: number
  speed: number
  endSpeed: number
}

export interface Ramp extends Roll {
  kind: 'ramp'
  start: Vec2
  tangent: Vec2
  normal: Vec2
  from: number
  to: number
}

export interface Curve extends Roll {
  kind: 'curve'
  center: Vec2
  radius: number
  from: number
  to: number
}

export type Track = Ramp | Curve

interface Step {
  time: number
  kind: StepKind
  event: number
}

interface Box {
  x: number
  y: number
  nx: number
  ny: number
}

interface Obstacle {
  box: Box | null
  track: Track | null
  path: Vec2[]
  floor: Vec2[]
}

interface Flight {
  time: number
  x: number
  y: number
  vx: number
  vy: number
  duration: number
}

interface RampChoice {
  slope: number
  endSpeed: number
  flight: number
}

interface CurveChoice {
  exit: number
  endSpeed: number
  flight: number
}

type Choice = Vec2 | RampChoice | CurveChoice | null

interface Segment {
  time: number
  x: number
  y: number
  vx: number
  vy: number
  track: Track | null
}

interface Solution {
  hits: Hit[]
  tracks: Array<Track | undefined>
  flights: Flight[]
}

const DEGREE = Math.PI / 180
export const GRAVITY = 16
const DROP_HEIGHT = 2.6
const LANE = 1.9
const WIDE_LANE = 2.35
const RAMP_LANE = 1.95
const CURVE_LANE = 2.5
const MAX_HOP = 0.9
const HOLD = 1.2
const RAMP_SHARE = 1.6
const HOP_IN = 0.38
const HOP_OUT = 0.42
const FALL = 0.2
const CORNER = 0.52
const MAX_TILT = 52 * DEGREE
const TURN_CHANCE = 0.3
const LOOKBACK = 12
const SAMPLES = 28
const CANDIDATES = 12
const BUDGET = 20000
const SEEDS = 12
const HALF_WIDTH = KEY_WIDTH / 2
const HALF_DEPTH = KEY_THICKNESS / 2 + 0.08
const CLEARANCE = 0.06
const TOUCH = 0.004
const SETTLE_SPEED = 3.2
const SETTLE_BOUNCE = 0.55
const FLOOR = BALL_RADIUS + SLIDE_THICKNESS / 2
const LEAD = 0.22
const TRIM = 0.06
const SPACING = 0.1
const MIN_ROLL = 1.2
const MAX_ROLL = 4.2
const MAX_IMPACT = 5.6
const MIN_RAMP = 0.7
const MAX_RAMP = 3.4
const MIN_STEEP = 38 * DEGREE
const MAX_STEEP = 72 * DEGREE
const MIN_RADIUS = 0.42
const MAX_RADIUS = 0.85

export function mulberry32(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let value = Math.imul(state ^ (state >>> 15), 1 | state)
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296
  }
}

function buildSteps(song: Song, platforms: boolean): Step[] {
  const steps: Step[] = []
  song.events.forEach((event, index) => {
    steps.push({ time: event.time, kind: 'note', event: index })
    const next = song.events[index + 1]
    if (!next) return
    const gap = next.time - event.time
    if (gap <= MAX_HOP + 1e-6) return
    if (!platforms || gap < HOLD) {
      const hops = Math.ceil(gap / MAX_HOP - 1e-6)
      for (let hop = 1; hop < hops; hop += 1) steps.push({ time: event.time + (gap * hop) / hops, kind: 'rest', event: -1 })
      return
    }
    const ramps = Math.max(1, Math.round(gap / RAMP_SHARE))
    const roll = (gap - HOP_IN - HOP_OUT - (ramps - 1) * (FALL + CORNER)) / ramps
    let time = event.time + HOP_IN
    for (let ramp = 0; ramp < ramps; ramp += 1) {
      steps.push({ time, kind: 'ramp', event: -1 })
      if (ramp === ramps - 1) break
      steps.push({ time: time + roll + FALL, kind: 'curve', event: -1 })
      time += roll + FALL + CORNER
    }
  })
  return steps
}

function trackAt(track: Track, distance: number, point: Vec2, heading: Vec2): void {
  if (track.kind === 'ramp') {
    point.x = track.start.x + track.tangent.x * distance
    point.y = track.start.y + track.tangent.y * distance
    heading.x = track.tangent.x
    heading.y = track.tangent.y
    return
  }
  const turn = track.to > track.from ? 1 : -1
  const angle = track.from + (turn * distance) / track.radius
  point.x = track.center.x + track.radius * Math.sin(angle)
  point.y = track.center.y - track.radius * Math.cos(angle)
  heading.x = turn * Math.cos(angle)
  heading.y = turn * Math.sin(angle)
}

function sampleTrack(track: Track, elapsed: number, position: Vec2, velocity: Vec2): void {
  const time = Math.min(track.duration, Math.max(0, elapsed))
  const rate = (track.endSpeed - track.speed) / track.duration
  const speed = track.speed + rate * time
  trackAt(track, track.speed * time + 0.5 * rate * time * time, position, velocity)
  velocity.x *= speed
  velocity.y *= speed
}

function boxDistance(box: Box, x: number, y: number): number {
  const dx = x - box.x
  const dy = y - box.y
  const along = Math.abs(dx * box.ny - dy * box.nx) - HALF_WIDTH
  const across = Math.abs(dx * box.nx + dy * box.ny) - HALF_DEPTH
  return Math.hypot(Math.max(along, 0), Math.max(across, 0))
}

function floorDistance(track: Track, x: number, y: number): number {
  let px: number
  let py: number
  if (track.kind === 'ramp') {
    const dx = x - track.start.x
    const dy = y - track.start.y
    const along = Math.min(track.to, Math.max(track.from, dx * track.tangent.x + dy * track.tangent.y))
    px = track.start.x + track.tangent.x * along - track.normal.x * FLOOR
    py = track.start.y + track.tangent.y * along - track.normal.y * FLOOR
  } else {
    const radius = track.radius + FLOOR
    const low = Math.min(track.from, track.to)
    const high = Math.max(track.from, track.to)
    const angle = Math.min(high, Math.max(low, Math.atan2(x - track.center.x, track.center.y - y)))
    px = track.center.x + radius * Math.sin(angle)
    py = track.center.y - radius * Math.cos(angle)
  }
  return Math.max(0, Math.hypot(x - px, y - py) - SLIDE_THICKNESS / 2)
}

function solidDistance(obstacle: Obstacle, x: number, y: number): number {
  if (obstacle.box) return boxDistance(obstacle.box, x, y)
  return floorDistance(obstacle.track!, x, y)
}

function trackObstacle(track: Track): Obstacle {
  const path: Vec2[] = []
  const floor: Vec2[] = []
  const heading = { x: 0, y: 0 }
  const rolls = Math.max(2, Math.ceil(track.length / SPACING))
  for (let index = 0; index <= rolls; index += 1) {
    const point = { x: 0, y: 0 }
    trackAt(track, (track.length * index) / rolls, point, heading)
    path.push(point)
  }
  if (track.kind === 'ramp') {
    const count = Math.max(2, Math.ceil((track.to - track.from) / SPACING))
    for (let index = 0; index <= count; index += 1) {
      const along = track.from + ((track.to - track.from) * index) / count
      floor.push({
        x: track.start.x + track.tangent.x * along - track.normal.x * FLOOR,
        y: track.start.y + track.tangent.y * along - track.normal.y * FLOOR,
      })
    }
  } else {
    const radius = track.radius + FLOOR
    const count = Math.max(2, Math.ceil((Math.abs(track.to - track.from) * radius) / SPACING))
    for (let index = 0; index <= count; index += 1) {
      const angle = track.from + ((track.to - track.from) * index) / count
      floor.push({ x: track.center.x + radius * Math.sin(angle), y: track.center.y - radius * Math.cos(angle) })
    }
  }
  return { box: null, track, path, floor }
}

function extent(box: Box, ax: number, ay: number): number {
  return HALF_WIDTH * Math.abs(ax * box.ny - ay * box.nx) + HALF_DEPTH * Math.abs(ax * box.nx + ay * box.ny)
}

function boxesOverlap(a: Box, b: Box): boolean {
  const dx = b.x - a.x
  const dy = b.y - a.y
  for (const box of [a, b]) {
    for (const [ax, ay] of [
      [box.ny, -box.nx],
      [box.nx, box.ny],
    ]) {
      if (Math.abs(dx * ax + dy * ay) > extent(a, ax, ay) + extent(b, ax, ay) + KEY_GAP) return false
    }
  }
  return true
}

function trackHitsBox(platform: Obstacle, box: Box): boolean {
  for (const point of platform.path) {
    if (boxDistance(box, point.x, point.y) < BALL_RADIUS + 0.05) return true
  }
  for (const point of platform.floor) {
    if (boxDistance(box, point.x, point.y) < SLIDE_THICKNESS / 2 + 0.08) return true
  }
  return false
}

function trackHitsTrack(platform: Obstacle, other: Track): boolean {
  for (const point of platform.path) {
    if (floorDistance(other, point.x, point.y) < BALL_RADIUS + 0.03) return true
  }
  for (const point of platform.floor) {
    if (floorDistance(other, point.x, point.y) < SLIDE_THICKNESS / 2 + 0.06) return true
  }
  return false
}

function overlaps(a: Obstacle, b: Obstacle): boolean {
  if (a.box && b.box) return boxesOverlap(a.box, b.box)
  if (a.box) return trackHitsBox(b, a.box)
  if (b.box) return trackHitsBox(a, b.box)
  return trackHitsTrack(a, b.track!) || trackHitsTrack(b, a.track!)
}

function flightClears(flight: Flight, obstacle: Obstacle, limit: number): boolean {
  if (flight.duration <= 0) return true
  for (let sample = 1; sample < SAMPLES; sample += 1) {
    const elapsed = (flight.duration * sample) / SAMPLES
    const x = flight.x + flight.vx * elapsed
    const y = flight.y + flight.vy * elapsed - 0.5 * GRAVITY * elapsed * elapsed
    if (solidDistance(obstacle, x, y) < limit) return false
  }
  return true
}

function indexAt(entries: ReadonlyArray<{ time: number }>, time: number): number {
  let low = 0
  let high = entries.length - 1
  while (low < high) {
    const middle = (low + high + 1) >> 1
    if (entries[middle].time <= time) low = middle
    else high = middle - 1
  }
  return low
}

function solve(steps: Step[], random: () => number, strict: boolean): Solution | null {
  const last = steps.length - 1
  const positions: Vec2[] = [{ x: 0, y: 0 }]
  const incoming: Vec2[] = [{ x: 0, y: -Math.sqrt(2 * GRAVITY * DROP_HEIGHT) }]
  const outgoing: Vec2[] = []
  const normals: Vec2[] = []
  const obstacles: Obstacle[] = []
  const flights: Flight[] = []
  const tracks: Array<Track | undefined> = []
  const queues: Choice[][] = []
  const span = (index: number): number => steps[index + 1].time - steps[index].time
  const between = (low: number, high: number): number => low + (high - low) * random()

  const clear = (index: number): boolean => {
    const own = obstacles[index]
    const flight = flights[index]
    const touch = own.track ? TOUCH : 0
    for (let other = Math.max(0, index - LOOKBACK); other < index; other += 1) {
      if (overlaps(own, obstacles[other])) return false
      if (!flightClears(flight, obstacles[other], BALL_RADIUS + CLEARANCE)) return false
      const limit = other === index - 1 ? BALL_RADIUS - touch : BALL_RADIUS + CLEARANCE
      if (!flightClears(flights[other], own, limit)) return false
    }
    return flightClears(flight, own, BALL_RADIUS - touch)
  }

  const hops = (index: number): Vec2[] => {
    const from = positions[index]
    const duration = span(index)
    const heading = index > 0 ? Math.sign(from.x - positions[index - 1].x) || 1 : 1
    const preferred = random() < TURN_CHANCE ? -heading : heading
    const scale = index + 1 === last ? 0.45 : 1
    const list: Vec2[] = []
    for (let attempt = 0; attempt < CANDIDATES; attempt += 1) {
      const side = attempt % 3 === 2 ? -preferred : preferred
      const loose = attempt >= CANDIDATES / 2
      const reach = Math.min(1.75, Math.max(0.8, 0.55 + 1.5 * duration)) * (0.85 + 0.4 * random()) * scale
      const drop = (0.3 + 1.25 * duration) * (loose ? 0.3 + 0.8 * random() : 0.8 + 0.5 * random())
      const x = from.x + side * reach
      if (Math.abs(x) <= LANE) list.push({ x, y: from.y - drop })
    }
    return list.reverse()
  }

  const approaches = (index: number): Vec2[] => {
    const from = positions[index]
    const duration = span(index)
    const near = from.x >= 0 ? 1 : -1
    const zigzag = steps[index + 3]?.kind === 'curve'
    const list: Vec2[] = []
    for (let attempt = 0; attempt < CANDIDATES * 2 && list.length < CANDIDATES; attempt += 1) {
      const side = attempt % 3 === 2 ? -near : near
      const x = side * (zigzag ? between(1, 1.6) : between(0.4, 1.8))
      const drop = (0.3 + 1.25 * duration) * between(0.5, 1.3)
      const reach = Math.abs(x - from.x)
      if (reach >= 0.3 && reach <= 1.9) list.push({ x, y: from.y - drop })
    }
    return list.length > 0 ? list.reverse() : hops(index)
  }

  const arrivals = (index: number): Vec2[] => {
    const from = positions[index]
    const inward = from.x > 0 ? -1 : 1
    const list: Vec2[] = []
    for (let attempt = 0; attempt < CANDIDATES; attempt += 1) {
      const side = attempt % 6 === 5 ? -inward : inward
      list.push({ x: from.x + side * between(0.45, 0.95), y: from.y - between(0.1, 0.9) })
    }
    return list.reverse()
  }

  const rampChoices = (index: number): RampChoice[] => {
    const cornering = steps[index + 1].kind === 'curve'
    const list: RampChoice[] = []
    for (let attempt = 0; attempt < CANDIDATES; attempt += 1) {
      list.push({
        slope: between(5, 11) * DEGREE,
        endSpeed: between(1.6, 2.5),
        flight: cornering ? between(FALL - 0.04, FALL + 0.05) : between(HOP_OUT - 0.06, HOP_OUT + 0.08),
      })
    }
    return list
  }

  const curveChoices = (): CurveChoice[] => {
    const list: CurveChoice[] = []
    for (let attempt = 0; attempt < CANDIDATES; attempt += 1) {
      list.push({ exit: between(0, 12) * DEGREE, endSpeed: between(2.3, 3.1), flight: between(0.12, 0.22) })
    }
    return list
  }

  const placeKey = (index: number, target: Vec2 | null): boolean => {
    const position = positions[index]
    const velocityIn = incoming[index]
    let out: Vec2 = { x: velocityIn.x * 0.15, y: SETTLE_SPEED }
    let normal: Vec2 = { x: 0, y: 1 }
    if (target) {
      const duration = span(index)
      out = { x: (target.x - position.x) / duration, y: (target.y - position.y) / duration + 0.5 * GRAVITY * duration }
      const length = Math.hypot(out.x - velocityIn.x, out.y - velocityIn.y)
      normal = { x: (out.x - velocityIn.x) / length, y: (out.y - velocityIn.y) / length }
    }
    outgoing[index] = out
    normals[index] = normal
    obstacles[index] = {
      box: {
        x: position.x - normal.x * (BALL_RADIUS + HALF_DEPTH),
        y: position.y - normal.y * (BALL_RADIUS + HALF_DEPTH),
        nx: normal.x,
        ny: normal.y,
      },
      track: null,
      path: [],
      floor: [],
    }
    flights[index] = {
      time: steps[index].time,
      x: position.x,
      y: position.y,
      vx: out.x,
      vy: out.y,
      duration: target ? span(index) : 0,
    }

    if (strict) {
      const approach = -(velocityIn.x * normal.x + velocityIn.y * normal.y)
      const exit = out.x * normal.x + out.y * normal.y
      if (Math.abs(Math.atan2(normal.x, normal.y)) > MAX_TILT) return false
      if (approach < 0.3 * Math.hypot(velocityIn.x, velocityIn.y) || exit < 0.25) return false
      if (!clear(index)) return false
    }
    if (target) {
      positions[index + 1] = target
      incoming[index + 1] = { x: out.x, y: out.y - GRAVITY * span(index) }
    }
    return true
  }

  const launch = (index: number, track: Track, exit: Vec2, out: Vec2, flight: number, normal: Vec2): boolean => {
    tracks[index] = track
    outgoing[index] = out
    normals[index] = normal
    obstacles[index] = trackObstacle(track)
    flights[index] = { time: track.time + track.duration, x: exit.x, y: exit.y, vx: out.x, vy: out.y, duration: flight }
    if (strict && !clear(index)) return false
    positions[index + 1] = { x: exit.x + out.x * flight, y: exit.y + out.y * flight - 0.5 * GRAVITY * flight * flight }
    incoming[index + 1] = { x: out.x, y: out.y - GRAVITY * flight }
    return true
  }

  const placeRamp = (index: number, choice: RampChoice): boolean => {
    const entry = positions[index]
    const velocityIn = incoming[index]
    const direction = velocityIn.x >= 0 ? 1 : -1
    const tangent = { x: direction * Math.cos(choice.slope), y: -Math.sin(choice.slope) }
    const normal = { x: direction * Math.sin(choice.slope), y: Math.cos(choice.slope) }
    const speed = velocityIn.x * tangent.x + velocityIn.y * tangent.y
    const impact = -(velocityIn.x * normal.x + velocityIn.y * normal.y)
    if (speed < MIN_ROLL || speed > MAX_ROLL || impact < 0 || impact > MAX_IMPACT) return false

    const duration = span(index) - choice.flight
    const length = 0.5 * (speed + choice.endSpeed) * duration
    if (length < MIN_RAMP || length > MAX_RAMP) return false
    const exit = { x: entry.x + tangent.x * length, y: entry.y + tangent.y * length }
    if (Math.abs(entry.x) > WIDE_LANE || Math.abs(exit.x) > RAMP_LANE) return false
    const out = { x: tangent.x * choice.endSpeed, y: tangent.y * choice.endSpeed }
    if (steps[index + 1].kind !== 'curve' && Math.abs(exit.x + out.x * choice.flight) > WIDE_LANE) return false

    const ramp: Ramp = {
      kind: 'ramp',
      time: steps[index].time,
      duration,
      length,
      speed,
      endSpeed: choice.endSpeed,
      start: entry,
      tangent,
      normal,
      from: -LEAD,
      to: length - TRIM,
    }
    return launch(index, ramp, exit, out, choice.flight, normal)
  }

  const placeCurve = (index: number, choice: CurveChoice): boolean => {
    const entry = positions[index]
    const velocityIn = incoming[index]
    const speed = Math.hypot(velocityIn.x, velocityIn.y)
    const direction = velocityIn.x >= 0 ? 1 : -1
    const steep = Math.atan2(-velocityIn.y, Math.abs(velocityIn.x))
    if (steep < MIN_STEEP || steep > MAX_STEEP) return false

    const from = direction * (Math.PI - steep)
    const to = direction * choice.exit
    const duration = span(index) - choice.flight
    const length = 0.5 * (speed + choice.endSpeed) * duration
    const radius = length / Math.abs(to - from)
    if (radius < MIN_RADIUS || radius > MAX_RADIUS) return false
    const center = { x: entry.x - radius * Math.sin(from), y: entry.y + radius * Math.cos(from) }
    if (Math.abs(center.x + direction * radius) > CURVE_LANE) return false
    const exit = { x: center.x + radius * Math.sin(to), y: center.y - radius * Math.cos(to) }
    const out = { x: -direction * choice.endSpeed * Math.cos(to), y: -direction * choice.endSpeed * Math.sin(to) }

    const curve: Curve = {
      kind: 'curve',
      time: steps[index].time,
      duration,
      length,
      speed,
      endSpeed: choice.endSpeed,
      center,
      radius,
      from,
      to,
    }
    return launch(index, curve, exit, out, choice.flight, { x: 0, y: 1 })
  }

  const choices = (index: number): Choice[] => {
    if (index === last) return [null]
    if (steps[index].kind === 'ramp') return rampChoices(index)
    if (steps[index].kind === 'curve') return curveChoices()
    if (steps[index + 1].kind === 'ramp') return arrivals(index)
    return steps[index + 2]?.kind === 'ramp' ? approaches(index) : hops(index)
  }

  let index = 0
  for (let budget = BUDGET; index <= last; budget -= 1) {
    if (budget <= 0 || index < 0) return null
    const queue = (queues[index] ??= choices(index))
    const kind = steps[index].kind
    let placed = false
    while (!placed && queue.length > 0) {
      const choice = queue.pop() ?? null
      if (kind === 'ramp') placed = placeRamp(index, choice as RampChoice)
      else if (kind === 'curve') placed = placeCurve(index, choice as CurveChoice)
      else placed = placeKey(index, choice as Vec2 | null)
    }
    if (placed) {
      index += 1
    } else {
      queues.length = index
      index -= 1
    }
  }

  const hits = steps.map((step, at) => ({
    time: step.time,
    kind: step.kind,
    event: step.event,
    position: positions[at],
    velocityIn: incoming[at],
    velocityOut: outgoing[at],
    normal: normals[at],
  }))
  const rolling = steps.map((step, at) => (step.kind === 'ramp' || step.kind === 'curve' ? tracks[at] : undefined))
  return { hits, tracks: rolling, flights }
}

export class BallPath {
  readonly hits: Hit[]
  readonly noteHits: Hit[]
  readonly tracks: Track[]
  readonly strict: boolean
  readonly releaseTime: number
  readonly start: Vec2
  private readonly segments: Segment[] = []
  private readonly settleTime: number

  constructor(song: Song, seed = 20261124) {
    const steps = buildSteps(song, true)
    let found: Solution | null = null
    for (let attempt = 0; attempt < SEEDS && !found; attempt += 1) found = solve(steps, mulberry32(seed + attempt), true)
    this.strict = found !== null
    found ??= solve(buildSteps(song, false), mulberry32(seed), false)
    if (!found) throw new Error('No playable marble path found')
    const solution = found

    this.hits = solution.hits
    this.noteHits = this.hits.filter((hit) => hit.kind === 'note')
    this.tracks = solution.tracks.filter((track): track is Track => track !== undefined)

    const first = this.hits[0]
    this.releaseTime = first.time - Math.sqrt((2 * DROP_HEIGHT) / GRAVITY)
    this.start = { x: first.position.x, y: first.position.y + DROP_HEIGHT }

    this.hits.forEach((hit, index) => {
      const track = solution.tracks[index]
      if (track) this.segments.push({ time: hit.time, x: hit.position.x, y: hit.position.y, vx: 0, vy: 0, track })
      const flight = solution.flights[index]
      this.segments.push({ time: flight.time, x: flight.x, y: flight.y, vx: flight.vx, vy: flight.vy, track: null })
    })
    let bounce = this.segments.at(-1)!
    while (bounce.vy > 0.5) {
      const flight = (2 * bounce.vy) / GRAVITY
      bounce = {
        time: bounce.time + flight,
        x: bounce.x + bounce.vx * flight,
        y: bounce.y,
        vx: bounce.vx * 0.3,
        vy: bounce.vy * SETTLE_BOUNCE,
        track: null,
      }
      this.segments.push(bounce)
    }
    this.settleTime = bounce.time
  }

  sample(time: number, position: Vec2, velocity: Vec2): void {
    const first = this.segments[0]
    if (time < first.time) {
      const fall = Math.max(0, time - this.releaseTime)
      position.x = this.start.x
      position.y = this.start.y - 0.5 * GRAVITY * fall * fall
      velocity.x = 0
      velocity.y = -GRAVITY * fall
      return
    }
    const segment = this.segments[indexAt(this.segments, time)]
    if (time >= this.settleTime) {
      position.x = segment.x
      position.y = segment.y
      velocity.x = 0
      velocity.y = 0
      return
    }
    const elapsed = time - segment.time
    if (segment.track) {
      sampleTrack(segment.track, elapsed, position, velocity)
      return
    }
    position.x = segment.x + segment.vx * elapsed
    position.y = segment.y + segment.vy * elapsed - 0.5 * GRAVITY * elapsed * elapsed
    velocity.x = segment.vx
    velocity.y = segment.vy - GRAVITY * elapsed
  }

  focusY(time: number): number {
    const first = this.hits[0]
    const last = this.hits.at(-1)!
    if (time <= first.time) {
      const wait = Math.min(1, (first.time - time) / (first.time - this.releaseTime))
      return first.position.y + wait * DROP_HEIGHT * 0.5
    }
    if (time >= last.time) return last.position.y
    const index = indexAt(this.hits, time)
    const from = this.hits[index]
    const to = this.hits[index + 1]
    const progress = (time - from.time) / (to.time - from.time)
    return from.position.y + (to.position.y - from.position.y) * progress
  }

  get bottom(): number {
    return this.hits.at(-1)!.position.y
  }
}
