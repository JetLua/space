import * as THREE from 'three'

export const KEY_COLORS: Record<number, [string, string, string]> = {
  1: ['#ff7fb6', '#ffa98c', '#ffe07a'],
  2: ['#ffb866', '#ffe97a', '#b4f08f'],
  3: ['#f2ee70', '#97ec9c', '#7fe0d6'],
  4: ['#84eaa6', '#85d8ee', '#96b2ff'],
  5: ['#7cd3ff', '#9dabff', '#cd9cff'],
  6: ['#b594ff', '#ea92ea', '#ff93bf'],
  7: ['#ff93d3', '#d39eff', '#93bdff'],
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
  texture.anisotropy = 8
  return texture
}

export const WALL_TILE = 12

export function wallTexture(): THREE.CanvasTexture {
  const size = 1024
  const [element, context] = canvas(size, size)
  const base = context.createLinearGradient(0, 0, size, size)
  base.addColorStop(0, '#5a5462')
  base.addColorStop(0.5, '#615b69')
  base.addColorStop(1, '#56505e')
  context.fillStyle = base
  context.fillRect(0, 0, size, size)

  const image = context.getImageData(0, 0, size, size)
  for (let index = 0; index < image.data.length; index += 4) {
    const grain = (Math.random() - 0.5) * 9
    image.data[index] += grain
    image.data[index + 1] += grain
    image.data[index + 2] += grain
  }
  context.putImageData(image, 0, 0)

  const unit = size / WALL_TILE
  const seam = (x1: number, y1: number, x2: number, y2: number) => {
    context.strokeStyle = 'rgba(20, 16, 24, 0.9)'
    context.lineWidth = 3
    context.beginPath()
    context.moveTo(x1 * unit, y1 * unit)
    context.lineTo(x2 * unit, y2 * unit)
    context.stroke()
    context.strokeStyle = 'rgba(255, 255, 255, 0.08)'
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

const keyCache = new Map<number, THREE.CanvasTexture>()
let cachedPool: THREE.CanvasTexture | null = null
let cachedWood: THREE.CanvasTexture | null = null
let cachedRing: THREE.CanvasTexture | null = null

export function keyTexture(degree: number): THREE.CanvasTexture {
  const cached = keyCache.get(degree)
  if (cached) return cached
  const width = 128
  const height = 512
  const [near, middle, far] = KEY_COLORS[degree] ?? KEY_COLORS[1]
  const [element, context] = canvas(width, height)
  const gradient = context.createLinearGradient(0, 0, 0, height)
  gradient.addColorStop(0, far)
  gradient.addColorStop(0.5, middle)
  gradient.addColorStop(1, near)
  context.fillStyle = gradient
  context.fillRect(0, 0, width, height)

  const sheen = context.createLinearGradient(0, 0, width, height * 0.5)
  sheen.addColorStop(0, 'rgba(255,255,255,0.28)')
  sheen.addColorStop(0.5, 'rgba(255,255,255,0)')
  sheen.addColorStop(1, 'rgba(255,255,255,0.14)')
  context.fillStyle = sheen
  context.fillRect(0, 0, width, height)

  context.fillStyle = 'rgba(46, 34, 58, 0.8)'
  for (const fraction of [0.28, 0.72]) {
    context.beginPath()
    context.roundRect(width / 2 - 17, height * fraction - 5, 34, 10, 5)
    context.fill()
  }
  const texture = colorTexture(element)
  keyCache.set(degree, texture)
  return texture
}

export function poolTexture(): THREE.CanvasTexture {
  if (cachedPool) return cachedPool
  const width = 64
  const height = 256
  const [element, context] = canvas(width, height)
  const image = context.createImageData(width, height)
  for (let y = 0; y < height; y += 1) {
    const along = y / (height - 1)
    const fall = Math.min(1, along / 0.06) * (1 - along) ** 1.5
    for (let x = 0; x < width; x += 1) {
      const across = Math.sin((Math.PI * (x + 0.5)) / width) ** 1.6
      const value = Math.round(255 * fall * across)
      const index = (y * width + x) * 4
      image.data[index] = value
      image.data[index + 1] = value
      image.data[index + 2] = value
      image.data[index + 3] = 255
    }
  }
  context.putImageData(image, 0, 0)
  cachedPool = new THREE.CanvasTexture(element)
  return cachedPool
}

export function woodTexture(): THREE.CanvasTexture {
  if (cachedWood) return cachedWood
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
  cachedWood = colorTexture(element)
  cachedWood.wrapS = THREE.RepeatWrapping
  cachedWood.wrapT = THREE.RepeatWrapping
  return cachedWood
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
  if (cachedRing) return cachedRing
  const [element, context] = canvas(64, 64)
  context.strokeStyle = 'rgba(255,255,255,0.9)'
  context.lineWidth = 5
  context.beginPath()
  context.arc(32, 32, 22, 0, Math.PI * 2)
  context.stroke()
  cachedRing = colorTexture(element)
  return cachedRing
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
    context.fillRect(padding, height / 2 - 20, width - padding * 2, 40)
  } else {
    context.shadowColor = 'rgba(12, 8, 18, 0.7)'
    context.shadowBlur = 14
    context.fillStyle = color
    context.fillText(text, width / 2, height / 2)
    context.shadowBlur = 0
    context.fillStyle = 'rgba(255,255,255,0.55)'
    context.fillText(text, width / 2, height / 2)
  }
  return { texture: colorTexture(element), aspect: width / height }
}
