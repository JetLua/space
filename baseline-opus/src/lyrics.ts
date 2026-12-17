import * as THREE from 'three'
import type { BallPath } from './path'
import type { Song } from './score'
import { LYRIC_COLORS, textTexture } from './textures'

const LINE_HEIGHT = 0.36
const HALF_WIDTH = 2.7

interface Line {
  group: THREE.Group
  text: THREE.MeshBasicMaterial
  blur: THREE.MeshBasicMaterial
  start: number
  end: number
}

function plane(texture: THREE.Texture, aspect: number, height: number): [THREE.Mesh, THREE.MeshBasicMaterial] {
  const material = new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, toneMapped: false })
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(height * aspect, height), material)
  mesh.renderOrder = 10
  return [mesh, material]
}

export class LyricLayer {
  readonly group = new THREE.Group()
  private readonly lines: Line[] = []

  constructor(song: Song, path: BallPath) {
    song.phrases.forEach((phrase, index) => {
      const hits = path.hits.slice(phrase.firstEvent, phrase.lastEvent + 1)
      const averageX = hits.reduce((sum, hit) => sum + hit.position.x, 0) / hits.length
      const top = hits[0].position.y
      const color = LYRIC_COLORS[index % LYRIC_COLORS.length]
      const side = averageX > 0 ? -1 : 1

      const sharp = textTexture(phrase.text, color, false)
      const soft = textTexture(phrase.text, color, true)
      const [textMesh, text] = plane(sharp.texture, sharp.aspect, LINE_HEIGHT)
      const [blurMesh, blur] = plane(soft.texture, soft.aspect, LINE_HEIGHT * 1.35)
      blurMesh.position.y = -LINE_HEIGHT * 1.05
      blurMesh.scale.x = 0.9

      const group = new THREE.Group()
      const width = LINE_HEIGHT * sharp.aspect
      const limit = Math.max(0, HALF_WIDTH - width / 2)
      const x = THREE.MathUtils.clamp(averageX + side * (1.1 + width / 2), -limit, limit)
      group.position.set(x, top - 0.2, 2.2)
      group.add(blurMesh, textMesh)
      this.group.add(group)
      this.lines.push({ group, text, blur, start: phrase.start, end: phrase.end })
    })
  }

  update(time: number, focusY: number): void {
    for (const line of this.lines) {
      line.group.visible = Math.abs(line.group.position.y - focusY) < 16
      if (!line.group.visible) continue
      const appear = THREE.MathUtils.smoothstep(time, line.start - 3, line.start - 1.2)
      const active = time >= line.start - 0.15 && time <= line.end + 0.4 ? 1 : 0
      const opacity = appear * (0.55 + 0.45 * active)
      line.text.opacity = opacity
      line.blur.opacity = opacity * 0.55
      const pulse = 1 + 0.05 * active * Math.exp(-Math.max(0, time - line.start) * 3)
      line.group.scale.setScalar(pulse)
    }
  }
}
