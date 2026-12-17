import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { BALL_RADIUS, KEY_THICKNESS, KEY_WIDTH, REST_LENGTH, keyLength } from './layout'
import type { BallPath, Vec2 } from './path'
import type { Song } from './score'
import { KEY_COLORS, keyTexture, poolTexture } from './textures'

const MOUNT = 0.14
const VIEW_RANGE = 13
const GLOW = 0.8
const POOL = 0.7
const BASE = new THREE.Color('#6e6e6e')
const DARK = new THREE.Color('#15131a')

interface Key {
  root: THREE.Group
  arm: THREE.Group
  slab: THREE.Mesh
  material: THREE.MeshPhysicalMaterial
  pool: THREE.Mesh | null
  poolMaterial: THREE.MeshBasicMaterial | null
  glow: THREE.Color
  time: number
  x: number
  y: number
  phase: number
}

function vivid(hex: string): THREE.Color {
  const color = new THREE.Color(hex)
  const hsl = { h: 0, s: 0, l: 0 }
  color.getHSL(hsl)
  return color.setHSL(hsl.h, Math.min(1, hsl.s * 1.1 + 0.1), 0.56)
}

function mountGeometry(): THREE.BufferGeometry {
  const mount = new THREE.BoxGeometry(KEY_WIDTH * 0.5, 0.14, MOUNT + 0.06)
  mount.translate(0, -0.05, (MOUNT + 0.06) / 2)
  return mount
}

function pinGeometry(length: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = []
  for (const fraction of [0.28, 0.72]) {
    const z = MOUNT + length * fraction
    const pin = new THREE.CylinderGeometry(0.026, 0.026, 0.22, 10)
    pin.translate(0, -0.09, z)
    const foot = new THREE.SphereGeometry(0.05, 12, 8)
    foot.translate(0, -0.2, z)
    parts.push(pin, foot)
  }
  return mergeGeometries(parts)
}

function poolGeometry(degree: number): THREE.BufferGeometry {
  const [near, , far] = KEY_COLORS[degree]
  const geometry = new THREE.PlaneGeometry(1, 1)
  geometry.translate(0, -0.5, 0)
  const colors: number[] = []
  for (const hex of [near, near, far, far]) colors.push(...vivid(hex).toArray())
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  return geometry
}

export class KeyField {
  readonly group = new THREE.Group()
  readonly strikeGlow = new THREE.Color('#ffffff')
  strikeLevel = 0
  private readonly keys: Key[] = []

  constructor(song: Song, path: BallPath) {
    const brass = new THREE.MeshStandardMaterial({ color: '#8f7650', metalness: 0.85, roughness: 0.45 })
    const iron = new THREE.MeshStandardMaterial({ color: '#1a171d', metalness: 0.5, roughness: 0.5 })
    const mount = mountGeometry()
    const mask = poolTexture()
    const slabs = new Map<number, THREE.BufferGeometry>()
    const pins = new Map<number, THREE.BufferGeometry>()
    const pools = new Map<number, THREE.BufferGeometry>()
    const offset = BALL_RADIUS + KEY_THICKNESS / 2

    path.hits.forEach((hit, index) => {
      if (hit.kind === 'ramp' || hit.kind === 'curve') return
      const event = hit.kind === 'note' ? song.events[hit.event] : null
      const length = event ? keyLength(event.midi) : REST_LENGTH
      if (!slabs.has(length)) {
        slabs.set(length, new RoundedBoxGeometry(KEY_WIDTH, KEY_THICKNESS, length, 3, 0.035))
        pins.set(length, pinGeometry(length))
      }

      const material = event
        ? new THREE.MeshPhysicalMaterial({
            color: BASE,
            map: keyTexture(event.degree),
            emissive: '#ffffff',
            emissiveMap: keyTexture(event.degree),
            emissiveIntensity: GLOW,
            roughness: 0.28,
            clearcoat: 0.8,
            clearcoatRoughness: 0.2,
          })
        : new THREE.MeshPhysicalMaterial({
            color: '#1b1820',
            emissive: '#cfd8ff',
            emissiveIntensity: 0,
            roughness: 0.3,
            metalness: 0.5,
            clearcoat: 1,
            clearcoatRoughness: 0.15,
          })
      const slab = new THREE.Mesh(slabs.get(length), material)
      slab.position.z = MOUNT + length / 2
      slab.castShadow = !event
      const fittings = new THREE.Mesh(pins.get(length), brass)
      fittings.castShadow = true

      const arm = new THREE.Group()
      arm.add(slab, fittings, new THREE.Mesh(mount, iron))
      const root = new THREE.Group()
      const x = hit.position.x - hit.normal.x * offset
      const y = hit.position.y - hit.normal.y * offset
      root.position.set(x, y, 0)
      root.rotation.z = Math.atan2(-hit.normal.x, hit.normal.y)
      root.add(arm)
      this.group.add(root)

      let pool: THREE.Mesh | null = null
      let poolMaterial: THREE.MeshBasicMaterial | null = null
      const glow = new THREE.Color('#dfe6ff')
      if (event) {
        if (!pools.has(event.degree)) pools.set(event.degree, poolGeometry(event.degree))
        poolMaterial = new THREE.MeshBasicMaterial({
          map: mask,
          vertexColors: true,
          transparent: true,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
        pool = new THREE.Mesh(pools.get(event.degree), poolMaterial)
        pool.position.set(x, y, 0.02)
        pool.scale.set(KEY_WIDTH * 2.2, 3, 1)
        this.group.add(pool)
        glow.copy(vivid(KEY_COLORS[event.degree][1]))
      }

      this.keys.push({ root, arm, slab, material, pool, poolMaterial, glow, time: hit.time, x, y, phase: index * 1.37 })
    })
  }

  update(time: number, focusY: number, ball: Vec2): void {
    this.strikeLevel = 0
    for (const key of this.keys) {
      const visible = Math.abs(key.y - focusY) < VIEW_RANGE
      key.root.visible = visible
      if (key.pool) key.pool.visible = visible
      if (!visible) continue

      const age = time - key.time
      const struck = age >= 0
      const flash = struck ? Math.exp(-age * 6) : 0
      const dark = struck ? THREE.MathUtils.smoothstep(age, 0.04, 0.8) : 0
      key.arm.rotation.x = struck ? 0.05 * Math.exp(-age * 4) * Math.sin(age * 24) : 0
      if (flash > this.strikeLevel) {
        this.strikeLevel = flash
        this.strikeGlow.copy(key.glow)
      }
      if (!key.pool || !key.poolMaterial) {
        key.material.emissiveIntensity = flash * 0.7
        continue
      }

      const shimmer = 0.93 + 0.07 * Math.sin(time * 1.7 + key.phase)
      key.material.color.lerpColors(BASE, DARK, dark)
      key.material.emissiveIntensity = GLOW * shimmer * (1 - dark) + flash
      key.material.metalness = dark * 0.4
      key.slab.castShadow = dark > 0.5

      const dx = key.x - ball.x
      const dy = key.y - ball.y
      const distance = Math.hypot(dx, dy)
      if (distance > 0.05) {
        key.pool.rotation.z = Math.atan2(dx, -dy)
        key.pool.position.x = key.x - (dx / distance) * 0.3
        key.pool.position.y = key.y - (dy / distance) * 0.3
      }
      const lit = 0.35 + 0.65 / (1 + 0.05 * distance * distance)
      key.poolMaterial.opacity = POOL * lit * shimmer * (1 - dark) + flash * 0.45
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
