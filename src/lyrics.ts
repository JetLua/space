import * as THREE from 'three'
import type { BallPath } from './path'
import type { Song } from './score'
import { LYRIC_COLORS, textTexture } from './textures'

const LINE_HEIGHT = 0.36
const HALF_WIDTH = 2
const DEPTH = 1
const VIEW_RANGE = 13

interface Line {
  group: THREE.Group
  text: THREE.MeshBasicMaterial
  blur: THREE.MeshBasicMaterial
  start: number
  end: number
}

function plane(texture: THREE.Texture, aspect: number, height: number, order: number): [THREE.Mesh, THREE.MeshBasicMaterial] {
  const material = new THREE.MeshBasicMaterial({
    map: texture,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    depthTest: false,
    toneMapped: false,
  })
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(height * aspect, height), material)
  mesh.renderOrder = order
  return [mesh, material]
}

export class LyricLayer {
  readonly group = new THREE.Group()
  private readonly lines: Line[] = []

  constructor(song: Song, path: BallPath) {
    song.phrases.forEach((phrase, index) => {
      const hits = path.noteHits.slice(phrase.firstEvent, phrase.lastEvent + 1)
      const averageX = hits.reduce((sum, hit) => sum + hit.position.x, 0) / hits.length
      const color = LYRIC_COLORS[index % LYRIC_COLORS.length]
      const side = averageX > 0 ? -1 : 1

      const sharp = textTexture(phrase.text, color, false)
      const soft = textTexture(phrase.text, color, true)
      const [textMesh, text] = plane(sharp.texture, sharp.aspect, LINE_HEIGHT, 11)
      const [blurMesh, blur] = plane(soft.texture, soft.aspect, LINE_HEIGHT * 1.35, 10)
      blurMesh.position.y = -LINE_HEIGHT * 1.05
      blurMesh.scale.x = 0.85

      const group = new THREE.Group()
      const width = LINE_HEIGHT * sharp.aspect
      const limit = Math.max(0, HALF_WIDTH - width / 2)
      const x = THREE.MathUtils.clamp(averageX + side * (1 + width / 2), -limit, limit)
      group.position.set(x, hits[0].position.y - 0.35, DEPTH)
      group.add(blurMesh, textMesh)
      this.group.add(group)
      this.lines.push({ group, text, blur, start: phrase.start, end: phrase.end })
    })
  }

  update(time: number, focusY: number): void {
    for (const line of this.lines) {
      line.group.visible = Math.abs(line.group.position.y - focusY) < VIEW_RANGE
      if (!line.group.visible) continue
      const appear = THREE.MathUtils.smoothstep(time, line.start - 3.2, line.start - 1.4)
      const leave = 1 - THREE.MathUtils.smoothstep(time, line.end + 2.5, line.end + 5)
      const active = time >= line.start - 0.15 && time <= line.end + 0.4 ? 1 : 0
      const opacity = appear * leave * (0.6 + 0.4 * active)
      line.text.opacity = opacity
      line.blur.opacity = opacity * 0.5
      line.group.scale.setScalar(1 + 0.05 * active * Math.exp(-Math.max(0, time - line.start) * 3))
    }
  }

  dispose(): void {
    this.group.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return
      object.geometry.dispose()
      const material = object.material as THREE.MeshBasicMaterial
      material.map?.dispose()
      material.dispose()
    })
  }
}
