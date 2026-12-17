import * as THREE from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { Marble } from './ball'
import { Decor } from './decor'
import { LyricLayer } from './lyrics'
import { PadField } from './pads'
import type { BallPath, Vec2 } from './path'
import type { Song } from './score'
import { WALL_TILE, glowTexture, wallTexture } from './textures'

const FOV = 36
const SHADOW_SPAN = 34
const SHADOW_SIZE = 2048

export class Stage {
  readonly renderer: THREE.WebGLRenderer
  private readonly scene = new THREE.Scene()
  private readonly camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 120)
  private readonly composer: EffectComposer
  private readonly bloom: UnrealBloomPass
  private readonly sun = new THREE.DirectionalLight('#fff4ea', 1.15)
  private readonly pads: PadField
  private readonly marble: Marble
  private readonly decor: Decor
  private readonly lyrics: LyricLayer
  private readonly position: Vec2 = { x: 0, y: 0 }
  private readonly velocity: Vec2 = { x: 0, y: 0 }
  private cameraX = 0
  private cameraY = 0
  private lastTime = Number.NaN

  constructor(
    host: HTMLElement,
    private readonly path: BallPath,
    song: Song,
  ) {
    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 0.9
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFShadowMap
    renderer.domElement.setAttribute('role', 'img')
    renderer.domElement.setAttribute('aria-label', '玻璃弹珠沿着发光音板落下，每次撞击奏响《黄昏》的一个音符')
    host.append(renderer.domElement)
    this.renderer = renderer

    const environment = new THREE.PMREMGenerator(renderer)
    this.scene.environment = environment.fromScene(new RoomEnvironment(), 0.04).texture
    this.scene.environmentIntensity = 0.3
    this.scene.background = new THREE.Color('#2c2930')
    environment.dispose()

    const wallHeight = path.start.y - path.bottom + 80
    const wallMap = wallTexture()
    wallMap.repeat.set(60 / WALL_TILE, wallHeight / WALL_TILE)
    const wall = new THREE.Mesh(
      new THREE.PlaneGeometry(60, wallHeight),
      new THREE.MeshStandardMaterial({ map: wallMap, roughness: 0.85, metalness: 0, envMapIntensity: 0.25 }),
    )
    wall.position.y = (path.start.y + path.bottom) / 2
    wall.receiveShadow = true
    this.scene.add(wall)

    this.scene.add(new THREE.HemisphereLight('#d9d0ff', '#2a2530', 0.35))
    this.sun.castShadow = true
    this.sun.shadow.mapSize.set(SHADOW_SIZE, SHADOW_SIZE)
    this.sun.shadow.radius = 6
    this.sun.shadow.bias = -0.0004
    this.sun.shadow.normalBias = 0.02
    const shadowCamera = this.sun.shadow.camera
    shadowCamera.left = -SHADOW_SPAN / 2
    shadowCamera.right = SHADOW_SPAN / 2
    shadowCamera.top = SHADOW_SPAN / 2
    shadowCamera.bottom = -SHADOW_SPAN / 2
    shadowCamera.near = 1
    shadowCamera.far = 40
    this.scene.add(this.sun, this.sun.target)

    const glow = glowTexture()
    this.pads = new PadField(song, path)
    this.marble = new Marble(glow)
    this.decor = new Decor(song, path)
    this.lyrics = new LyricLayer(song, path)
    this.scene.add(this.pads.group, this.marble.group, this.marble.wallHalo, this.decor.group, this.lyrics.group)

    this.composer = new EffectComposer(renderer)
    this.composer.addPass(new RenderPass(this.scene, this.camera))
    this.bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.22, 0.4, 1.0)
    this.composer.addPass(this.bloom)
    this.composer.addPass(new OutputPass())

    this.resize()
    window.addEventListener('resize', () => this.resize())
  }

  resize(): void {
    const width = window.innerWidth
    const height = window.innerHeight
    const aspect = width / height
    const span = 2 * Math.tan(THREE.MathUtils.degToRad(FOV / 2))
    const distance = Math.max(9.6 / span, 5.8 / (aspect * span))
    this.camera.aspect = aspect
    this.camera.position.z = distance + 1.1
    this.camera.updateProjectionMatrix()
    this.renderer.setSize(width, height)
    this.composer.setPixelRatio(this.renderer.getPixelRatio())
    this.composer.setSize(width, height)
  }

  render(time: number, frameDelta: number): void {
    const simDelta = Number.isNaN(this.lastTime) ? 0 : time - this.lastTime
    this.lastTime = time

    this.path.sample(time, this.position, this.velocity)
    const focusY = this.path.focusY(time)
    const targetY = Math.min(focusY, this.position.y + 2.5) - 0.9
    const targetX = THREE.MathUtils.clamp(this.position.x * 0.3, -1, 1)
    const jump = Math.abs(simDelta) > 0.5 || Math.abs(this.cameraY - targetY) > 12
    const follow = jump ? 1 : 1 - Math.exp(-frameDelta * 3.2)
    this.cameraY += (targetY - this.cameraY) * follow
    this.cameraX += (targetX - this.cameraX) * follow
    this.camera.position.x = this.cameraX
    this.camera.position.y = this.cameraY - 1.2
    this.camera.lookAt(this.cameraX, this.cameraY, 0)

    const texel = SHADOW_SPAN / SHADOW_SIZE
    const anchorX = Math.round(this.cameraX / texel) * texel
    const anchorY = Math.round(this.cameraY / texel) * texel
    this.sun.position.set(anchorX - 5, anchorY + 7, 18)
    this.sun.target.position.set(anchorX, anchorY, 0)

    this.marble.update(this.position, this.velocity, simDelta > 0 ? simDelta : 0)
    this.pads.update(time, this.cameraY)
    this.decor.update(time, this.cameraY)
    this.lyrics.update(time, this.cameraY)
    this.composer.render(frameDelta)
  }
}
