import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { BALL_RADIUS, BALL_Z, SLIDE_DEPTH } from './layout'
import { mulberry32, type BallPath, type Track } from './path'
import { poolTexture, woodTexture } from './textures'

type Style = 'glass' | 'rail' | 'wood'

const STYLES: Style[] = ['glass', 'rail', 'wood']
const VIEW_RANGE = 13
const NEAR = BALL_Z - SLIDE_DEPTH / 2
const MIDDLE = SLIDE_DEPTH / 2
const NEON = new THREE.Color('#ff8fcf')
const GLASS_THICKNESS = 0.07
const WOOD_THICKNESS = 0.1
const WOOD_DEPTH = 0.8
const WOOD_TILE = 1.6
const RAIL_TUBE = 0.05
const RAIL_HALF = 0.22
const RAIL_DROP = Math.sqrt((BALL_RADIUS + RAIL_TUBE) ** 2 - RAIL_HALF ** 2)

interface Span {
  low: number
  high: number
}

interface Mount {
  x: number
  y: number
  outX: number
  outY: number
  angle: number
}

interface Glow {
  pool: THREE.Mesh
  neon: THREE.MeshBasicMaterial
  poolMaterial: THREE.MeshBasicMaterial
}

interface Platform {
  root: THREE.Group
  glow: Glow | null
  start: number
  end: number
  y: number
  phase: number
}

function spanOf(track: Track): Span {
  if (track.kind === 'curve') return { low: Math.min(track.from, track.to), high: Math.max(track.from, track.to) }
  return track.tangent.x >= 0 ? { low: track.from, high: track.to } : { low: -track.to, high: -track.from }
}

function mountsOf(track: Track, span: Span): Mount[] {
  return [0.2, 0.8].map((fraction) => {
    const at = span.low + (span.high - span.low) * fraction
    if (track.kind === 'ramp') return { x: at, y: 0, outX: 0, outY: -1, angle: 0 }
    const sin = Math.sin(at)
    const cos = Math.cos(at)
    return { x: track.radius * sin, y: -track.radius * cos, outX: sin, outY: -cos, angle: at }
  })
}

function slabGeometry(track: Track, span: Span, thickness: number, depth: number): THREE.BufferGeometry {
  if (track.kind === 'ramp') {
    const length = span.high - span.low
    const slab = new THREE.BoxGeometry(length, thickness, depth)
    const uv = slab.getAttribute('uv')
    for (let index = 0; index < uv.count; index += 1) uv.setX(index, (uv.getX(index) * length) / WOOD_TILE)
    slab.translate((span.low + span.high) / 2, -BALL_RADIUS - thickness / 2, MIDDLE)
    return slab
  }
  const inner = track.radius + BALL_RADIUS
  const low = span.low - Math.PI / 2
  const high = span.high - Math.PI / 2
  const shape = new THREE.Shape()
  shape.absarc(0, 0, inner + thickness, low, high, false)
  shape.absarc(0, 0, inner, high, low, true)
  shape.closePath()
  const scale = inner / WOOD_TILE
  const along = (vertices: number[], index: number): number =>
    Math.atan2(vertices[index * 3], -vertices[index * 3 + 1]) * scale
  const slab = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: false,
    curveSegments: 40,
    UVGenerator: {
      generateTopUV: (_geometry, vertices, a, b, c) =>
        [a, b, c].map((index) => new THREE.Vector2(along(vertices, index), Math.hypot(vertices[index * 3], vertices[index * 3 + 1]))),
      generateSideWallUV: (_geometry, vertices, a, b, c, d) =>
        [a, b, c, d].map((index) => new THREE.Vector2(along(vertices, index), vertices[index * 3 + 2] / depth)),
    },
  })
  slab.translate(0, 0, (SLIDE_DEPTH - depth) / 2)
  return slab
}

function lineGeometry(track: Track, span: Span, distance: number, tube: number, offsets: number[], capped: boolean): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = []
  for (const z of offsets) {
    if (track.kind === 'ramp') {
      const line = new THREE.CylinderGeometry(tube, tube, span.high - span.low, 12)
      line.rotateZ(Math.PI / 2)
      line.translate((span.low + span.high) / 2, -distance, z)
      parts.push(line)
    } else {
      const line = new THREE.TorusGeometry(track.radius + distance, tube, 12, 48, span.high - span.low)
      line.rotateZ(span.low - Math.PI / 2)
      line.translate(0, 0, z)
      parts.push(line)
    }
    if (!capped) continue
    for (const end of [span.low, span.high]) {
      const tip = new THREE.SphereGeometry(tube, 12, 8)
      if (track.kind === 'ramp') tip.translate(end, -distance, z)
      else tip.translate((track.radius + distance) * Math.sin(end), -(track.radius + distance) * Math.cos(end), z)
      parts.push(tip)
    }
  }
  return mergeGeometries(parts)
}

function bandGeometry(mounts: Mount[], thickness: number, depth: number): THREE.BufferGeometry {
  const distance = BALL_RADIUS + thickness / 2 + 0.025
  return mergeGeometries(
    mounts.map((mount) => {
      const band = new THREE.BoxGeometry(0.09, thickness + 0.04, depth + 0.1)
      band.rotateZ(mount.angle)
      band.translate(mount.x + mount.outX * distance, mount.y + mount.outY * distance, MIDDLE)
      return band
    }),
  )
}

function postGeometry(mounts: Mount[], distance: number, reach: number, cap: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = []
  for (const mount of mounts) {
    const x = mount.x + mount.outX * distance
    const y = mount.y + mount.outY * distance
    const rod = new THREE.CylinderGeometry(0.03, 0.03, NEAR + reach, 10)
    rod.rotateX(Math.PI / 2)
    rod.translate(x, y, (reach - NEAR) / 2)
    const base = new THREE.CylinderGeometry(0.09, 0.11, 0.04, 18)
    base.rotateX(Math.PI / 2)
    base.translate(x, y, 0.02 - NEAR)
    parts.push(rod, base)
    if (cap > 0) {
      const stud = new THREE.CylinderGeometry(cap, cap, 0.05, 18)
      stud.rotateX(Math.PI / 2)
      stud.translate(x, y, reach)
      parts.push(stud)
    }
  }
  return mergeGeometries(parts)
}

function causticGeometry(): THREE.BufferGeometry {
  const geometry = new THREE.PlaneGeometry(1, 1)
  geometry.translate(0, -0.5, 0)
  const colors: number[] = []
  for (const hex of ['#ff7fc4', '#ffb37a', '#8f9dff', '#7fe0d0']) colors.push(...new THREE.Color(hex).toArray())
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  return geometry
}

function placePool(pool: THREE.Mesh, track: Track, span: Span): void {
  const reach = BALL_RADIUS + GLASS_THICKNESS
  if (track.kind === 'ramp') {
    const middle = (span.low + span.high) / 2
    const x = track.start.x + track.normal.y * middle - track.normal.x * reach
    const y = track.start.y - track.normal.x * middle - track.normal.y * reach
    pool.position.set(x, y + 0.1, 0.02)
    pool.rotation.z = Math.atan2(-track.normal.x, track.normal.y)
    pool.scale.set(0.85 * (span.high - span.low), 2.4, 1)
    return
  }
  const lowest = Math.min(span.high, Math.max(span.low, 0))
  const radius = track.radius + reach
  pool.position.set(track.center.x + radius * Math.sin(lowest), track.center.y - radius * Math.cos(lowest) + 0.1, 0.02)
  pool.scale.set(1.3 * radius, 2.4, 1)
}

function solid(geometry: THREE.BufferGeometry, material: THREE.Material): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, material)
  mesh.castShadow = true
  return mesh
}

export class PlatformField {
  readonly group = new THREE.Group()
  private readonly platforms: Platform[] = []

  constructor(path: BallPath, seed = 11) {
    const random = mulberry32(seed)
    const glass = new THREE.MeshPhysicalMaterial({
      color: '#efe6ff',
      transparent: true,
      opacity: 0.3,
      roughness: 0.05,
      clearcoat: 1,
      clearcoatRoughness: 0.05,
      iridescence: 1,
      iridescenceIOR: 1.3,
      envMapIntensity: 1.5,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
    const grain = woodTexture()
    grain.wrapS = THREE.RepeatWrapping
    grain.wrapT = THREE.RepeatWrapping
    const wood = new THREE.MeshStandardMaterial({ map: grain, roughness: 0.6 })
    const lacquer = new THREE.MeshPhysicalMaterial({ color: '#17151a', roughness: 0.28, metalness: 0.4, clearcoat: 1 })
    const iron = new THREE.MeshStandardMaterial({ color: '#1a171d', metalness: 0.5, roughness: 0.45 })
    const brass = new THREE.MeshStandardMaterial({ color: '#8f7650', metalness: 0.85, roughness: 0.45 })
    const gold = new THREE.MeshStandardMaterial({ color: '#b3925a', metalness: 0.85, roughness: 0.55, envMapIntensity: 0.8 })
    const mask = poolTexture()
    const caustic = causticGeometry()
    let previous = -1

    path.tracks.forEach((track, index) => {
      let pick = Math.floor(random() * STYLES.length)
      if (pick === previous) pick = (pick + 1 + Math.floor(random() * (STYLES.length - 1))) % STYLES.length
      previous = pick
      const style = STYLES[pick]

      const span = spanOf(track)
      const mounts = mountsOf(track, span)
      const root = new THREE.Group()
      if (track.kind === 'ramp') {
        root.position.set(track.start.x, track.start.y, NEAR)
        root.rotation.z = Math.atan2(-track.normal.x, track.normal.y)
      } else {
        root.position.set(track.center.x, track.center.y, NEAR)
      }
      this.group.add(root)
      let glow: Glow | null = null

      if (style === 'glass') {
        const neon = new THREE.MeshBasicMaterial({ color: NEON })
        root.add(
          new THREE.Mesh(slabGeometry(track, span, GLASS_THICKNESS, SLIDE_DEPTH), glass),
          new THREE.Mesh(lineGeometry(track, span, BALL_RADIUS + GLASS_THICKNESS / 2, 0.022, [0, SLIDE_DEPTH], false), neon),
          solid(bandGeometry(mounts, GLASS_THICKNESS, SLIDE_DEPTH), iron),
          solid(postGeometry(mounts, BALL_RADIUS + GLASS_THICKNESS + 0.05, 0.1, 0), brass),
        )
        const poolMaterial = new THREE.MeshBasicMaterial({
          map: mask,
          vertexColors: true,
          transparent: true,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
        const pool = new THREE.Mesh(caustic, poolMaterial)
        placePool(pool, track, span)
        this.group.add(pool)
        glow = { pool, neon, poolMaterial }
      } else if (style === 'rail') {
        root.add(
          solid(lineGeometry(track, span, RAIL_DROP, RAIL_TUBE, [MIDDLE - RAIL_HALF, MIDDLE + RAIL_HALF], true), lacquer),
          solid(postGeometry(mounts, RAIL_DROP + RAIL_TUBE + 0.03, MIDDLE + RAIL_HALF + 0.1, 0.055), gold),
        )
      } else {
        root.add(
          solid(slabGeometry(track, span, WOOD_THICKNESS, WOOD_DEPTH), wood),
          solid(bandGeometry(mounts, WOOD_THICKNESS, WOOD_DEPTH), gold),
          solid(postGeometry(mounts, BALL_RADIUS + WOOD_THICKNESS + 0.05, (SLIDE_DEPTH - WOOD_DEPTH) / 2 + 0.1, 0), gold),
        )
      }

      this.platforms.push({
        root,
        glow,
        start: track.time,
        end: track.time + track.duration,
        y: track.kind === 'ramp' ? track.start.y : track.center.y,
        phase: index * 2.1,
      })
    })
  }

  update(time: number, focusY: number): void {
    for (const platform of this.platforms) {
      const visible = Math.abs(platform.y - focusY) < VIEW_RANGE
      platform.root.visible = visible
      const glow = platform.glow
      if (!glow) continue
      glow.pool.visible = visible
      if (!visible) continue
      let level = 0
      if (time >= platform.start) level = time <= platform.end ? 1 : Math.exp(-(time - platform.end) * 2.5)
      const shimmer = 0.94 + 0.06 * Math.sin(time * 1.5 + platform.phase)
      glow.neon.color.copy(NEON).multiplyScalar((0.6 + 1.2 * level) * shimmer)
      glow.poolMaterial.opacity = (0.26 + 0.34 * level) * shimmer
    }
  }

  dispose(): void {
    const geometries = new Set<THREE.BufferGeometry>()
    const materials = new Set<THREE.Material>()
    this.group.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return
      geometries.add(object.geometry)
      if (Array.isArray(object.material)) {
        for (const material of object.material) materials.add(material)
      } else {
        materials.add(object.material)
      }
    })
    for (const geometry of geometries) geometry.dispose()
    for (const material of materials) material.dispose()
  }
}
