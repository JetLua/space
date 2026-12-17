import * as THREE from 'three'

export const PAD_COLORS: Record<number, [string, string]> = {
  1: ['#ffb1cf', '#ffe2a6'],
  2: ['#ffcfa0', '#fff4b3'],
  3: ['#fff0a3', '#bff5c4'],
  4: ['#c4f6c4', '#b3e6ff'],
  5: ['#aef0d5', '#c6d0ff'],
  6: ['#d6bfff', '#ffc2e4'],
  7: ['#b3dcff', '#e4c5ff'],
}

export const LYRIC_COLORS = ['#fbe3ee', '#d4eef7', '#f8ead0', '#e2f5dd', '#e9e0fb']

function canvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const element = document.createElement('canvas')
  element.width = width
  element.height = height
  return [element, element.getContext('2d')!]
}

function colorTexture(element: HTMLCanvasElement): THREE.CanvasTexture {
  const texture = new THREE.CanvasTexture(element)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

export const WALL_TILE = 12

export function wallTexture(): THREE.CanvasTexture {
  const size = 1024
  const [element, context] = canvas(size, size)
  const base = context.createLinearGradient(0, 0, size, size)
  base.addColorStop(0, '#3e3a43')
  base.addColorStop(0.5, '#443f48')
  base.addColorStop(1, '#3b3740')
  context.fillStyle = base
  context.fillRect(0, 0, size, size)

  const image = context.getImageData(0, 0, size, size)
  for (let index = 0; index < image.data.length; index += 4) {
    const grain = (Math.random() - 0.5) * 7
    image.data[index] += grain
    image.data[index + 1] += grain
    image.data[index + 2] += grain
  }
  context.putImageData(image, 0, 0)

  const unit = size / WALL_TILE
  const seam = (x1: number, y1: number, x2: number, y2: number) => {
    context.strokeStyle = 'rgba(18, 15, 22, 0.85)'
    context.lineWidth = 3
    context.beginPath()
    context.moveTo(x1 * unit, y1 * unit)
    context.lineTo(x2 * unit, y2 * unit)
    context.stroke()
    context.strokeStyle = 'rgba(255, 255, 255, 0.06)'
    context.lineWidth = 1
    context.beginPath()
    context.moveTo(x1 * unit + 2, y1 * unit + 2)
    context.lineTo(x2 * unit + 2, y2 * unit + 2)
    context.stroke()
  }
  const columns = [0, 4.6, 8.1]
  const rows = [
    [0, 5.4],
    [2.6, 8.4],
    [1.2, 6.9],
  ]
  columns.forEach((x, column) => {
    seam(x, 0, x, WALL_TILE)
    const next = columns[column + 1] ?? WALL_TILE
    for (const y of rows[column]) seam(x, y, next, y)
  })

  const texture = colorTexture(element)
  texture.wrapS = THREE.RepeatWrapping
  texture.wrapT = THREE.RepeatWrapping
  return texture
}

const padCache = new Map<number, THREE.CanvasTexture>()

export function padTexture(degree: number): THREE.CanvasTexture {
  const cached = padCache.get(degree)
  if (cached) return cached
  const [from, to] = PAD_COLORS[degree] ?? PAD_COLORS[1]
  const [element, context] = canvas(512, 160)
  const gradient = context.createLinearGradient(0, 0, 512, 160)
  gradient.addColorStop(0, from)
  gradient.addColorStop(0.6, to)
  gradient.addColorStop(1, from)
  context.fillStyle = gradient
  context.fillRect(0, 0, 512, 160)

  const sheen = context.createLinearGradient(0, 0, 0, 160)
  sheen.addColorStop(0, 'rgba(255,255,255,0.3)')
  sheen.addColorStop(0.4, 'rgba(255,255,255,0)')
  sheen.addColorStop(1, 'rgba(255,255,255,0.08)')
  context.fillStyle = sheen
  context.fillRect(0, 0, 512, 160)

  context.fillStyle = 'rgba(40, 30, 50, 0.75)'
  for (const x of [512 * 0.28, 512 * 0.72]) {
    context.beginPath()
    context.roundRect(x - 16, 74, 32, 12, 6)
    context.fill()
  }
  const texture = colorTexture(element)
  padCache.set(degree, texture)
  return texture
}

export function woodTexture(): THREE.CanvasTexture {
  const [element, context] = canvas(512, 256)
  context.fillStyle = '#c99a5b'
  context.fillRect(0, 0, 512, 256)
  for (let line = 0; line < 90; line += 1) {
    const y = Math.random() * 256
    const amplitude = 2 + Math.random() * 6
    const phase = Math.random() * Math.PI * 2
    context.strokeStyle = `rgba(${110 + Math.random() * 40}, ${70 + Math.random() * 25}, 30, ${0.15 + Math.random() * 0.3})`
    context.lineWidth = 0.6 + Math.random() * 2
    context.beginPath()
    for (let x = 0; x <= 512; x += 8) {
      const offset = Math.sin(x / 60 + phase) * amplitude
      if (x === 0) context.moveTo(x, y + offset)
      else context.lineTo(x, y + offset)
    }
    context.stroke()
  }
  return colorTexture(element)
}

export function glowTexture(): THREE.CanvasTexture {
  const [element, context] = canvas(128, 128)
  const gradient = context.createRadialGradient(64, 64, 0, 64, 64, 64)
  gradient.addColorStop(0, 'rgba(255,255,255,1)')
  gradient.addColorStop(0.35, 'rgba(255,255,255,0.45)')
  gradient.addColorStop(1, 'rgba(255,255,255,0)')
  context.fillStyle = gradient
  context.fillRect(0, 0, 128, 128)
  return colorTexture(element)
}

export function ringTexture(): THREE.CanvasTexture {
  const [element, context] = canvas(64, 64)
  context.strokeStyle = 'rgba(255,255,255,0.9)'
  context.lineWidth = 5
  context.beginPath()
  context.arc(32, 32, 22, 0, Math.PI * 2)
  context.stroke()
  return colorTexture(element)
}

const FONT = '600 76px "PingFang SC", "Hiragino Sans GB", "Noto Sans SC", "Microsoft YaHei", sans-serif'

export function textTexture(text: string, color: string, blurred: boolean): { texture: THREE.CanvasTexture; aspect: number } {
  const measureContext = canvas(8, 8)[1]
  measureContext.font = FONT
  const padding = blurred ? 60 : 36
  const width = Math.ceil(measureContext.measureText(text).width) + padding * 2
  const height = 128 + (blurred ? 48 : 0)
  const [element, context] = canvas(width, height)
  context.font = FONT
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  if (blurred) {
    context.filter = 'blur(16px)'
    context.fillStyle = color
    context.globalAlpha = 0.8
    context.fillText(text, width / 2, height / 2)
    context.fillRect(padding, height / 2 - 18, width - padding * 2, 36)
  } else {
    context.shadowColor = color
    context.shadowBlur = 18
    context.fillStyle = color
    context.fillText(text, width / 2, height / 2)
    context.shadowBlur = 0
    context.fillStyle = 'rgba(255,255,255,0.85)'
    context.fillText(text, width / 2, height / 2)
  }
  return { texture: colorTexture(element), aspect: width / height }
}
