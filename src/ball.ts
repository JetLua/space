import * as THREE from 'three'
import { BALL_RADIUS, BALL_Z } from './layout'
import type { Vec2 } from './path'

const AXIS = new THREE.Vector3()
const SPIN = new THREE.Quaternion()
const WARM = new THREE.Color('#fff1e4')
const LIGHT = 5

function ribbon(points: Array<[number, number, number]>, radius: number, color: string): THREE.Mesh {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x, y, z).multiplyScalar(BALL_RADIUS)))
  const geometry = new THREE.TubeGeometry(curve, 48, BALL_RADIUS * radius, 10, false)
  geometry.scale(1, 1, 0.4)
  return new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color }))
}

export class Marble {
  readonly group = new THREE.Group()
  private readonly core = new THREE.Group()
  private readonly light = new THREE.PointLight(WARM, LIGHT, 0, 1.2)

  constructor(glow: THREE.Texture) {
    const shell = new THREE.Mesh(
      new THREE.SphereGeometry(BALL_RADIUS, 64, 48),
      new THREE.MeshPhysicalMaterial({
        color: '#ffffff',
        transmission: 1,
        thickness: 0.4,
        ior: 1.45,
        roughness: 0.02,
        clearcoat: 1,
        clearcoatRoughness: 0.02,
        envMapIntensity: 1.4,
        iridescence: 0.5,
        iridescenceIOR: 1.3,
        dispersion: 2,
      }),
    )

    this.core.add(
      ribbon(
        [
          [-0.55, -0.45, 0.1],
          [-0.2, -0.05, 0.35],
          [0.15, 0.1, 0.2],
          [0.45, 0.5, -0.1],
        ],
        0.2,
        '#c9d6ea',
      ),
      ribbon(
        [
          [-0.35, 0.55, -0.2],
          [-0.05, 0.15, 0.1],
          [0.25, -0.2, 0.3],
          [0.5, -0.45, 0.05],
        ],
        0.1,
        '#e7a9c9',
      ),
    )

    const halo = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({
        map: glow,
        color: '#fff1f6',
        transparent: true,
        opacity: 0.07,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    )
    halo.position.z = -BALL_RADIUS - 0.05
    halo.scale.setScalar(1.8)

    this.light.castShadow = true
    this.light.shadow.mapSize.set(1024, 1024)
    this.light.shadow.camera.near = 0.1
    this.light.shadow.camera.far = 12
    this.light.shadow.bias = -0.004
    this.light.shadow.radius = 7
    this.light.shadow.intensity = 0.7

    this.group.add(shell, this.core, halo, this.light)
    this.group.position.z = BALL_Z
  }

  update(position: Vec2, velocity: Vec2, delta: number, strikeLevel: number, strikeGlow: THREE.Color): void {
    this.group.position.x = position.x
    this.group.position.y = position.y
    this.light.color.lerpColors(WARM, strikeGlow, Math.min(1, strikeLevel) * 0.5)
    this.light.intensity = LIGHT * (1 + strikeLevel * 0.7)

    const speed = Math.hypot(velocity.x, velocity.y)
    if (speed > 1e-3 && delta > 0) {
      AXIS.set(-velocity.y, velocity.x, 0.35 * speed).normalize()
      SPIN.setFromAxisAngle(AXIS, (speed / BALL_RADIUS) * delta * 0.35)
      this.core.quaternion.premultiply(SPIN)
    }
  }

  reset(): void {
    this.core.quaternion.identity()
    this.light.color.copy(WARM)
    this.light.intensity = LIGHT
  }
}
