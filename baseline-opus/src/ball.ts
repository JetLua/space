import * as THREE from 'three'
import { BALL_RADIUS, type Vec2 } from './path'
import { PAD_Z } from './pads'

const AXIS = new THREE.Vector3()
const SPIN = new THREE.Quaternion()

function swirl(points: Array<[number, number, number]>, radius: number, color: string, emissive: string): THREE.Mesh {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x, y, z).multiplyScalar(BALL_RADIUS)))
  const geometry = new THREE.TubeGeometry(curve, 48, BALL_RADIUS * radius, 10, false)
  geometry.scale(1, 1, 0.45)
  const material = new THREE.MeshStandardMaterial({ color, emissive, emissiveIntensity: 0.55, roughness: 0.35 })
  return new THREE.Mesh(geometry, material)
}

export class Marble {
  readonly group = new THREE.Group()
  private readonly core = new THREE.Group()
  private readonly light = new THREE.PointLight('#fff6f0', 1.2, 4, 1.8)
  private readonly halo: THREE.Mesh

  constructor(glow: THREE.Texture) {
    const shell = new THREE.Mesh(
      new THREE.SphereGeometry(BALL_RADIUS, 64, 48),
      new THREE.MeshPhysicalMaterial({
        color: '#ffffff',
        transmission: 1,
        thickness: 0.45,
        roughness: 0.03,
        ior: 1.52,
        iridescence: 1,
        iridescenceIOR: 1.3,
        iridescenceThicknessRange: [180, 520],
        clearcoat: 1,
        envMapIntensity: 1.6,
        dispersion: 2,
      }),
    )
    shell.castShadow = true

    const rim = new THREE.Mesh(
      new THREE.SphereGeometry(BALL_RADIUS * 1.03, 48, 32),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { tint: { value: new THREE.Color('#ff9fd0') } },
        vertexShader: `
          varying vec3 vNormal;
          varying vec3 vView;
          void main() {
            vec4 world = modelViewMatrix * vec4(position, 1.0);
            vNormal = normalize(normalMatrix * normal);
            vView = normalize(-world.xyz);
            gl_Position = projectionMatrix * world;
          }
        `,
        fragmentShader: `
          uniform vec3 tint;
          varying vec3 vNormal;
          varying vec3 vView;
          void main() {
            float rim = pow(1.0 - max(dot(normalize(vNormal), normalize(vView)), 0.0), 3.0);
            gl_FragColor = vec4(tint * rim * 1.4, rim);
          }
        `,
      }),
    )

    this.core.add(
      swirl(
        [
          [-0.55, -0.45, 0.1],
          [-0.2, -0.05, 0.35],
          [0.15, 0.1, 0.2],
          [0.45, 0.5, -0.1],
        ],
        0.2,
        '#f2f8ff',
        '#a9d6ff',
      ),
      swirl(
        [
          [-0.35, 0.55, -0.2],
          [-0.05, 0.15, 0.1],
          [0.25, -0.2, 0.3],
          [0.5, -0.45, 0.05],
        ],
        0.1,
        '#ffe4f2',
        '#ff9ccf',
      ),
    )

    this.halo = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({
        map: glow,
        color: '#fff1f6',
        transparent: true,
        opacity: 0.1,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    )
    this.halo.scale.setScalar(2.4)

    this.light.position.z = 0.9
    this.group.add(shell, rim, this.core, this.light)
    this.group.position.z = PAD_Z
  }

  get wallHalo(): THREE.Mesh {
    return this.halo
  }

  update(position: Vec2, velocity: Vec2, delta: number): void {
    this.group.position.x = position.x
    this.group.position.y = position.y
    this.halo.position.set(position.x + 0.15, position.y - 0.2, 0.04)

    const speed = Math.hypot(velocity.x, velocity.y)
    if (speed > 1e-3 && delta > 0) {
      AXIS.set(-velocity.y, velocity.x, 0.35 * speed).normalize()
      SPIN.setFromAxisAngle(AXIS, (speed / BALL_RADIUS) * delta * 0.35)
      this.core.quaternion.premultiply(SPIN)
    }
  }
}
