import { deflateSync } from 'node:zlib'

// Tileable material samples embedded in the GLB, with no external image dependencies.
const size = 256
const crcTable = Array.from({ length: 256 }, (_, value) => {
  for (let n = 0; n < 8; n++) value = (value & 1) ? (0xedb88320 ^ (value >>> 1)) : value >>> 1
  return value >>> 0
})
function chunk(type, content) {
  const data = Buffer.concat([Buffer.from(type), content])
  let crc = 0xffffffff
  for (const byte of data) crc = crcTable[(crc ^ byte) & 255] ^ (crc >>> 8)
  const result = Buffer.alloc(data.length + 8)
  result.writeUInt32BE(content.length); data.copy(result, 4); result.writeUInt32BE((crc ^ 0xffffffff) >>> 0, result.length - 4)
  return result
}
function hash(x, y) {
  let h = Math.imul(x + 3011, 374761393) + Math.imul(y + 1009, 668265263)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295
}
function noise(x, y, nx, ny = nx) {
  const ix = Math.floor(x * nx), iy = Math.floor(y * ny)
  let u = x * nx - ix, v = y * ny - iy
  u *= u * (3 - 2 * u); v *= v * (3 - 2 * v)
  const h = (dx, dy) => hash(((ix + dx) % nx + nx) % nx, ((iy + dy) % ny + ny) % ny)
  return (h(0, 0) * (1-u) + h(1, 0)*u)*(1-v) + (h(0, 1)*(1-u) + h(1, 1)*u)*v
}
function contactMask() {
  const raw = Buffer.alloc((size * 4 + 1) * size)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = Math.max(0, Math.abs(x / (size - 1) - .5) - .1) / .4
      const dy = Math.max(0, Math.abs(y / (size - 1) - .5) - .1) / .4
      const a = Math.max(0, 1 - Math.hypot(dx, dy))
      const offset = y * (size * 4 + 1) + x * 4 + 1
      raw.writeUInt32BE(0xffffff00 + Math.round(255 * a * a * (3 - 2 * a)), offset)
    }
  }
  return encodePNG(raw, true)
}

export function texturePNG(kind) {
  if (kind === 'contact') return contactMask()
  const raw = Buffer.alloc((size * 3 + 1) * size)
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = x / size, v = y / size, grain = hash(x, y), low = noise(u, v, 5)
    let level, tint = [1, 1, 1]
    if (kind === 'ripples' || kind === 'wave-normal') {
      level = 1
      tint = waveSample(u, v, kind === 'wave-normal')
    } else if (kind === 'travertine') {
      level = 1
      tint = tileSample(u, v, grain)
    } else if (kind === 'wood') {
      const bend = .019 * Math.sin(2*Math.PI*v) + .014*noise(u,v,5,2)
      const grainLine = noise(u+bend,v,95,3)
      level = .68 + .17*noise(u+bend,v,19,2) + .14*grainLine + .05*grain
      tint = [1,.981,.949]
    } else if (kind === 'water') {
      const seam = x % 16 === 0 || y % 16 === 0
      const waves = Math.sin(Math.PI*2*(u*8+noise(u,v,5)*1.4)) + Math.cos(Math.PI*2*(v*6+.7*noise(v,u,4)))
      level = (seam ? .46 : .60) + .22*low + .32*Math.exp(-7*waves*waves) + .045*grain
      tint = [.94,.98,1]
    } else if (kind === 'grass') {
      level = .65 + .17*low + .22*noise(u,v,86,38) + .1*grain
      tint = [1,.99,.86 + .09*low]
    } else if (kind === 'linen') {
      const thread = ((x >> 1) + (y >> 1)) % 2 ? x : y
      const crest = (thread % 4) / 3
      level = .79 + .085 * grain + .096 * crest + .065 * low + .03 * noise(u, v, 128, 6)
    } else {
      level = .85 + .055*low + .055*noise(u,v,36) + .055*grain - (grain>.975?.16:0)
    }
    const pos = y*(size*3+1)+1+x*3
    for(let k=0;k<3;k++) raw[pos+k]=Math.round(Math.min(1,level*tint[k])*255)
  }
  return encodePNG(raw)
}

function encodePNG(raw, alpha = false) {
  const ihdr=Buffer.alloc(13); ihdr.writeUInt32BE(size); ihdr.writeUInt32BE(size,4); ihdr[8]=8; ihdr[9]=alpha ? 6 : 2
  return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',ihdr),chunk('IDAT',deflateSync(raw)),chunk('IEND',Buffer.alloc(0))])
}

// Tangent-space waves and sun caustics share one periodic height field.
function poolHeight(u, v) {
  const warp = noise(u, v, 5, 4) * 0.09
  return noise(u + warp, v, 9, 14) * .53
    + noise(u - warp, v + warp, 6, 5) * .34
    + noise(u + warp, v - warp, 19, 23) * .13
}

function waveSample(u, v, normal) {
  const h = 1 / size
  const left = poolHeight(u - h, v), right = poolHeight(u + h, v)
  const bottom = poolHeight(u, v - h), top = poolHeight(u, v + h)
  if (normal) {
    const x = (left - right) * 1.65, y = (bottom - top) * 1.65
    const depth = Math.hypot(x, y, 1)
    return [x, y, 1].map(value => .5 + .5 * value / depth)
  }
  const height = poolHeight(u, v)
  const focus = Math.max(0, (left + right + top + bottom - 4 * height) * 13)
  const shade = .55 + noise(u, v, 4) * .31 + Math.min(focus, .28)
  return [shade * .93, shade, shade * 1.05]
}

function tileSample(u, v, grain) {
  const veining = noise(u, v + .05 * noise(u, v, 6), 7, 46)
  const pores = grain > .976 ? .16 : 0
  const base = .89 + noise(u, v, 4) * .055 + veining * .052 - pores
  const seam = Math.min(u, 1-u, v, 1-v) < .003 ? .73 : 1
  return [base * seam, base * seam, base * seam * .99]
}
