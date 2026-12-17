import * as THREE from 'three'
import type { BallPath, Vec2 } from './path'
import type { Song } from './score'
import { ringTexture, woodTexture } from './textures'

function mulberry(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0
    return state / 4294967296
  }
}

function arcShape(inner: number, outer: number, sweep: number): THREE.Shape {
  const shape = new THREE.Shape()
  const start = Math.PI / 2 + sweep / 2
  const end = Math.PI / 2 - sweep / 2
  shape.absarc(0, 0, outer, start, end, true)
  shape.absarc(0, 0, inner, end, start, false)
  shape.closePath()
  return shape
}

export class Decor {
  readonly group = new THREE.Group()
  private readonly bubbles: THREE.Points
  private readonly bubbleSeeds: Float32Array
  private readonly crystals: THREE.Mesh[] = []

  constructor(song: Song, path: BallPath) {
    const random = mulberry(7)
    const samples: Vec2[] = []
    const velocity = { x: 0, y: 0 }
    for (let time = 0; time < song.duration; time += 0.05) {
      const point = { x: 0, y: 0 }
      path.sample(time, point, velocity)
      samples.push(point)
    }
    const occupied: Vec2[] = path.hits.map((hit) => hit.position)
    const isFree = (x: number, y: number, radius: number) =>
      samples.every((point) => Math.hypot(point.x - x, point.y - y) > radius) &&
      occupied.every((point) => Math.hypot(point.x - x, point.y - y) > radius + 0.5)

    const wood = new THREE.MeshStandardMaterial({ map: woodTexture(), roughness: 0.6 })
    const black = new THREE.MeshPhysicalMaterial({ color: '#17151a', roughness: 0.28, metalness: 0.4, clearcoat: 1 })
    const brass = new THREE.MeshStandardMaterial({ color: '#c9a76a', metalness: 1, roughness: 0.3 })
    const crystal = new THREE.MeshPhysicalMaterial({
      color: '#c98bff',
      emissive: '#8a3dff',
      emissiveIntensity: 0.6,
      roughness: 0.1,
      transmission: 0.4,
      thickness: 0.2,
    })
    const neon = new THREE.MeshStandardMaterial({ color: '#ff9ad5', emissive: '#ff6fc0', emissiveIntensity: 2.2 })
    const glass = new THREE.MeshPhysicalMaterial({
      color: '#ffffff',
      transmission: 1,
      roughness: 0.05,
      thickness: 0.3,
      iridescence: 0.8,
      transparent: true,
      opacity: 0.9,
    })
    const woodArc = new THREE.ExtrudeGeometry(arcShape(0.75, 1.25, 1.1), { depth: 0.22, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2 })
    woodArc.center()
    const neonArc = new THREE.TorusGeometry(1.1, 0.05, 12, 64, 1.5)
    const glassArc = new THREE.TorusGeometry(1.1, 0.2, 20, 64, 1.5)
    const railCurve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(-0.55, 0.05, 0), new THREE.Vector3(0, -0.25, 0), new THREE.Vector3(0.55, 0.05, 0))
    const rail = new THREE.TubeGeometry(railCurve, 24, 0.05, 8, false)
    const plate = new THREE.BoxGeometry(1.2, 0.4, 0.12)
    const stud = new THREE.CylinderGeometry(0.08, 0.1, 0.05, 16).rotateX(Math.PI / 2)
    const bead = new THREE.OctahedronGeometry(0.07)
    const string = new THREE.CylinderGeometry(0.008, 0.008, 0.5, 4)
    const pin = new THREE.CylinderGeometry(0.025, 0.025, 1, 8).rotateX(Math.PI / 2)

    const place = (object: THREE.Object3D, x: number, y: number, z: number) => {
      object.position.set(x, y, z)
      object.traverse((child) => {
        if (child instanceof THREE.Mesh) child.castShadow = true
      })
      const post = new THREE.Mesh(pin, brass)
      post.scale.z = z
      post.position.set(x, y, z / 2)
      post.castShadow = true
      this.group.add(object, post)
    }

    for (let y = path.start.y + 4; y > path.bottom - 8; y -= 2.6) {
      for (let attempt = 0; attempt < 6; attempt += 1) {
        const x = (random() * 2 - 1) * 3.8
        const jitterY = y + (random() - 0.5) * 2
        if (!isFree(x, jitterY, 1.5)) continue
        const kind = random()
        const group = new THREE.Group()
        group.rotation.z = (random() - 0.5) * 1.4
        if (kind < 0.18) {
          group.add(new THREE.Mesh(woodArc, wood))
          for (let index = 0; index < 5; index += 1) {
            const holder = new THREE.Group()
            holder.position.set(-0.4 + index * 0.2, -0.45, 0.05)
            const line = new THREE.Mesh(string, brass)
            line.position.y = -0.2
            const gem = new THREE.Mesh(bead, crystal)
            gem.position.y = -0.45
            holder.add(line, gem)
            group.add(holder)
            this.crystals.push(gem)
          }
          place(group, x, jitterY, 0.9)
        } else if (kind < 0.3) {
          group.add(new THREE.Mesh(neonArc, neon), new THREE.Mesh(glassArc, glass))
          group.rotation.z += Math.PI * 0.25
          place(group, x, jitterY, 1.0)
        } else if (kind < 0.6) {
          const left = new THREE.Mesh(stud, brass)
          left.position.set(-0.22, 0.25, 0.05)
          const right = left.clone()
          right.position.x = 0.22
          const lower = new THREE.Mesh(rail, black)
          lower.position.y = -0.12
          group.add(new THREE.Mesh(rail, black), lower, left, right)
          place(group, x, jitterY, 0.7)
        } else {
          const slab = new THREE.Mesh(plate, black)
          const capA = new THREE.Mesh(stud, brass)
          capA.position.set(-0.3, 0, 0.08)
          const capB = capA.clone()
          capB.position.x = 0.3
          group.add(slab, capA, capB)
          group.rotation.x = (random() - 0.5) * 0.6
          place(group, x, jitterY, 0.6 + random() * 0.6)
        }
        occupied.push({ x, y: jitterY })
        break
      }
    }

    const count = 220
    const positions = new Float32Array(count * 3)
    this.bubbleSeeds = new Float32Array(count * 3)
    for (let index = 0; index < count; index += 1) {
      this.bubbleSeeds[index * 3] = (random() * 2 - 1) * 4.5
      this.bubbleSeeds[index * 3 + 1] = random() * 26
      this.bubbleSeeds[index * 3 + 2] = 0.3 + random() * 2.5
    }
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    this.bubbles = new THREE.Points(
      geometry,
      new THREE.PointsMaterial({
        map: ringTexture(),
        size: 0.09,
        transparent: true,
        opacity: 0.6,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    )
    this.bubbles.frustumCulled = false
    this.group.add(this.bubbles)
  }

  update(time: number, focusY: number): void {
    const attribute = this.bubbles.geometry.getAttribute('position') as THREE.BufferAttribute
    const positions = attribute.array as Float32Array
    const span = 26
    for (let index = 0; index < positions.length / 3; index += 1) {
      const seedX = this.bubbleSeeds[index * 3]
      const seedY = this.bubbleSeeds[index * 3 + 1]
      const z = this.bubbleSeeds[index * 3 + 2]
      const rise = seedY + time * (0.12 + z * 0.05)
      const local = ((((rise - focusY) % span) + span) % span) - span / 2
      positions[index * 3] = seedX + Math.sin(time * 0.4 + seedY) * 0.3
      positions[index * 3 + 1] = focusY + local
      positions[index * 3 + 2] = z
    }
    attribute.needsUpdate = true

    this.crystals.forEach((gem, index) => {
      gem.parent!.rotation.z = Math.sin(time * 1.3 + index * 0.7) * 0.08
      gem.rotation.y = time * 0.8 + index
    })
  }
}
