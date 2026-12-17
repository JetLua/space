import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { BALL_RADIUS, type BallPath } from './path'
import type { Song } from './score'
import { PAD_COLORS, glowTexture, padTexture } from './textures'

export const PAD_Z = 1.1
const PAD_WIDTH = 0.36
const PAD_THICKNESS = 0.13
const DARK = new THREE.Color('#121015')
const WHITE = new THREE.Color('#ffffff')

interface Pad {
  root: THREE.Group
  material: THREE.MeshPhysicalMaterial
  pool: THREE.Mesh
  poolMaterial: THREE.MeshBasicMaterial
  time: number
  angle: number
  swing: number
  y: number
  glow: THREE.Color
  phase: number
}

function pinGeometry(length: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = []
  const rodLength = PAD_Z - PAD_THICKNESS / 2
  for (const x of [-length * 0.22, length * 0.22]) {
    const rod = new THREE.CylinderGeometry(0.03, 0.03, rodLength + 0.12, 10)
    rod.rotateX(Math.PI / 2)
    rod.translate(x, 0, -rodLength / 2 + 0.06)
    const base = new THREE.CylinderGeometry(0.1, 0.12, 0.04, 20)
    base.rotateX(Math.PI / 2)
    base.translate(x, 0, -PAD_Z + 0.02)
    const cap = new THREE.CylinderGeometry(0.05, 0.05, 0.03, 14)
    cap.rotateX(Math.PI / 2)
    cap.translate(x, 0, PAD_THICKNESS / 2 + 0.07)
    parts.push(rod, base, cap)
  }
  return mergeGeometries(parts)
}

export class PadField {
  readonly group = new THREE.Group()
  readonly pads: Pad[] = []
  readonly hitLight = new THREE.PointLight('#ffffff', 0, 5, 1.6)

  constructor(song: Song, path: BallPath) {
    const brass = new THREE.MeshStandardMaterial({ color: '#8f7650', metalness: 0.85, roughness: 0.5, envMapIntensity: 0.5 })
    const poolTexture = glowTexture()
    const poolGeometry = new THREE.PlaneGeometry(1, 1)
    const slabs = new Map<number, THREE.BufferGeometry>()
    const pins = new Map<number, THREE.BufferGeometry>()

    path.hits.forEach((hit, index) => {
      const event = song.events[index]
      const length = Math.round((1.4 - (event.midi - 62) * 0.025) * 20) / 20
      if (!slabs.has(length)) {
        slabs.set(length, new RoundedBoxGeometry(length, PAD_WIDTH, PAD_THICKNESS, 3, 0.05))
        pins.set(length, pinGeometry(length))
      }

      const material = new THREE.MeshPhysicalMaterial({
        map: padTexture(event.degree),
        emissive: '#ffffff',
        emissiveMap: padTexture(event.degree),
        emissiveIntensity: 0.2,
        roughness: 0.3,
        metalness: 0,
        clearcoat: 0.6,
        clearcoatRoughness: 0.25,
        iridescence: 0.4,
        iridescenceIOR: 1.4,
      })
      const slab = new THREE.Mesh(slabs.get(length), material)
      slab.castShadow = true
      const pin = new THREE.Mesh(pins.get(length), brass)
      pin.castShadow = true

      const angle = Math.atan2(hit.normal.y, hit.normal.x) - Math.PI / 2
      const offset = BALL_RADIUS + PAD_WIDTH / 2
      const root = new THREE.Group()
      root.position.set(hit.position.x - hit.normal.x * offset, hit.position.y - hit.normal.y * offset, PAD_Z)
      root.rotation.z = angle
      root.add(slab, pin)
      this.group.add(root)

      const [from, to] = PAD_COLORS[event.degree]
      const glow = new THREE.Color(from).lerp(new THREE.Color(to), 0.5)
      const poolMaterial = new THREE.MeshBasicMaterial({
        map: poolTexture,
        color: glow,
        transparent: true,
        opacity: 0.3,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
      const pool = new THREE.Mesh(poolGeometry, poolMaterial)
      pool.position.set(root.position.x + 0.25, root.position.y - 1.25, 0.03)
      pool.scale.set(1.5, 3.4, 1)
      pool.rotation.z = angle * 0.35
      this.group.add(pool)

      this.pads.push({
        root,
        material,
        pool,
        poolMaterial,
        time: hit.time,
        angle,
        swing: hit.velocityIn.x >= 0 ? 1 : -1,
        y: root.position.y,
        glow,
        phase: index * 1.37,
      })
    })

    this.hitLight.position.z = PAD_Z + 0.8
    this.group.add(this.hitLight)
  }

  update(time: number, focusY: number): void {
    let latest: Pad | null = null
    for (const pad of this.pads) {
      const visible = Math.abs(pad.y - focusY) < 16
      pad.root.visible = visible
      pad.pool.visible = visible
      if (!visible) continue

      const age = time - pad.time
      if (age < 0) {
        const shimmer = 0.9 + 0.1 * Math.sin(time * 1.8 + pad.phase)
        pad.material.color.copy(WHITE)
        pad.material.emissiveIntensity = 0.2 * shimmer
        pad.material.metalness = 0
        pad.material.iridescence = 0.4
        pad.material.clearcoat = 0.6
        pad.material.envMapIntensity = 1
        pad.root.rotation.z = pad.angle
        pad.root.position.z = PAD_Z
        pad.poolMaterial.opacity = 0.4 * shimmer
        continue
      }

      if (!latest || pad.time > latest.time) latest = pad
      const flash = Math.exp(-age * 7)
      const dark = THREE.MathUtils.smoothstep(age, 0.06, 0.75)
      pad.material.color.copy(WHITE).lerp(DARK, dark)
      pad.material.emissiveIntensity = (1 - dark) * 0.2 + flash * 0.9
      pad.material.metalness = dark * 0.2
      pad.material.iridescence = 0.4 * (1 - dark)
      pad.material.clearcoat = 0.6 - dark * 0.3
      pad.material.envMapIntensity = 1 - dark * 0.8
      const wobble = Math.exp(-age * 4.5) * Math.sin(age * 26)
      pad.root.rotation.z = pad.angle + pad.swing * 0.14 * wobble
      pad.root.position.z = PAD_Z - 0.06 * Math.exp(-age * 9)
      pad.poolMaterial.opacity = 0.4 * (1 - dark) + flash * 0.5
    }

    if (latest) {
      const age = time - latest.time
      this.hitLight.color.copy(latest.glow)
      this.hitLight.intensity = 4 * Math.exp(-age * 5)
      this.hitLight.position.x = latest.root.position.x
      this.hitLight.position.y = latest.root.position.y
    } else {
      this.hitLight.intensity = 0
    }
  }
}
