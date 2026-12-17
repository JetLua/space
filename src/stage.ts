import * as THREE from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { Marble } from './ball'
import { Decor } from './decor'
import { KeyField } from './keys'
import { CAMERA_FOLLOW, CAMERA_Z, PORTRAIT_HALF_TAN } from './layout'
import { LyricLayer } from './lyrics'
import type { BallPath, Vec2 } from './path'
import { PlatformField } from './platforms'
import type { Song } from './score'
import { WALL_TILE, glowTexture, wallTexture } from './textures'

const LEAD = 0.7
const MAX_PIXEL_RATIO = 1.5
const REFRACTION_SCALE = 0.75
const SAMPLES = 0
const SETTLED = 1e-3

export class Stage {
  readonly renderer: THREE.WebGLRenderer
  private readonly scene = new THREE.Scene()
  private readonly camera = new THREE.PerspectiveCamera(60, 1, 0.1, 80)
  private readonly composer: EffectComposer
  private readonly wall: THREE.Mesh
  private readonly wallMap: THREE.CanvasTexture
  private readonly marble: Marble
  private path!: BallPath
  private keys!: KeyField
  private platforms!: PlatformField
  private decor!: Decor
  private lyrics!: LyricLayer
  private readonly position: Vec2 = { x: 0, y: 0 }
  private readonly velocity: Vec2 = { x: 0, y: 0 }
  private cameraX = 0
  private cameraY = 0
  private lastTime = Number.NaN
  private stale = true

  constructor(
    host: HTMLElement,
    path: BallPath,
    song: Song,
  ) {
    const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO))
    renderer.transmissionResolutionScale = REFRACTION_SCALE
    renderer.toneMapping = THREE.NeutralToneMapping
    renderer.toneMappingExposure = 1
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFShadowMap
    renderer.domElement.setAttribute('role', 'img')
    host.append(renderer.domElement)
    this.renderer = renderer

    const environment = new THREE.PMREMGenerator(renderer)
    this.scene.environment = environment.fromScene(new RoomEnvironment(), 0.04).texture
    this.scene.environmentIntensity = 0.35
    this.scene.background = new THREE.Color('#2c2930')
    environment.dispose()

    this.wallMap = wallTexture()
    this.wall = new THREE.Mesh(
      new THREE.PlaneGeometry(60, 100),
      new THREE.MeshStandardMaterial({ map: this.wallMap, roughness: 0.82, metalness: 0, envMapIntensity: 0.3 }),
    )
    this.wall.receiveShadow = true
    this.scene.add(this.wall)

    this.scene.add(new THREE.HemisphereLight('#e6dcfa', '#4a4152', 0.45))
    const fill = new THREE.DirectionalLight('#ffe9f3', 0.25)
    fill.position.set(-3, 6, 10)
    this.scene.add(fill)

    this.marble = new Marble(glowTexture())
    this.scene.add(this.marble.group)
    this.load(path, song)

    this.composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: SAMPLES }))
    this.composer.addPass(new RenderPass(this.scene, this.camera))
    this.composer.addPass(new UnrealBloomPass(new THREE.Vector2(1, 1), 0.3, 0.6, 0.88))
    this.composer.addPass(new OutputPass())

    this.resize()
    window.addEventListener('resize', () => this.resize())
    document.addEventListener('visibilitychange', () => {
      this.stale = true
    })
  }

  load(path: BallPath, song: Song): void {
    if (this.keys) {
      this.scene.remove(this.keys.group, this.platforms.group, this.decor.group, this.lyrics.group)
      this.keys.dispose()
      this.platforms.dispose()
      this.decor.dispose()
      this.lyrics.dispose()
    }

    this.path = path
    const wallHeight = path.start.y - path.bottom + 80
    this.wallMap.repeat.set(60 / WALL_TILE, wallHeight / WALL_TILE)
    this.wall.geometry.dispose()
    this.wall.geometry = new THREE.PlaneGeometry(60, wallHeight)
    this.wall.position.y = (path.start.y + path.bottom) / 2

    this.keys = new KeyField(song, path)
    this.platforms = new PlatformField(path)
    this.decor = new Decor(song, path)
    this.lyrics = new LyricLayer(song, path)
    this.scene.add(this.keys.group, this.platforms.group, this.decor.group, this.lyrics.group)
    this.renderer.domElement.setAttribute('aria-label', `玻璃弹珠沿着发光音板落下，每次撞击奏响《${song.title}》的一个音符`)
    this.marble.reset()

    this.cameraX = 0
    this.cameraY = 0
    this.lastTime = Number.NaN
    this.stale = true
  }

  resize(): void {
    const width = window.innerWidth
    const height = window.innerHeight
    const aspect = width / height
    const halfTan = THREE.MathUtils.clamp(PORTRAIT_HALF_TAN / aspect, 0.55, 0.95)
    this.camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(halfTan))
    this.camera.aspect = aspect
    this.camera.updateProjectionMatrix()
    this.renderer.setSize(width, height)
    this.composer.setPixelRatio(this.renderer.getPixelRatio())
    this.composer.setSize(width, height)
    this.stale = true
  }

  render(time: number, frameDelta: number): void {
    const first = Number.isNaN(this.lastTime)
    const simDelta = first ? 0 : time - this.lastTime
    this.lastTime = time

    this.path.sample(time, this.position, this.velocity)
    const targetY = this.path.focusY(time) - LEAD
    const targetX = this.position.x * CAMERA_FOLLOW
    const settled = Math.abs(targetY - this.cameraY) < SETTLED && Math.abs(targetX - this.cameraX) < SETTLED
    if (simDelta === 0 && settled && !this.stale) return
    this.stale = false
    const jump = first || Math.abs(simDelta) > 0.5 || Math.abs(this.cameraY - targetY) > 10
    const follow = jump ? 1 : 1 - Math.exp(-frameDelta * 4)
    this.cameraY += (targetY - this.cameraY) * follow
    this.cameraX += (targetX - this.cameraX) * follow
    this.camera.position.set(this.cameraX, this.cameraY, CAMERA_Z)
    this.camera.lookAt(this.cameraX, this.cameraY, 0)

    this.keys.update(time, this.cameraY, this.position)
    this.platforms.update(time, this.cameraY)
    this.marble.update(this.position, this.velocity, simDelta > 0 ? simDelta : 0, this.keys.strikeLevel, this.keys.strikeGlow)
    this.decor.update(time, this.cameraY)
    this.lyrics.update(time, this.cameraY)
    this.composer.render(frameDelta)
  }
}
