import { Box3, BufferGeometry, Float32BufferAttribute } from 'three'

// Bind contact shadows to the actual feet and plinths so layout changes move both.
export function createContactShadows() {
  const feet = []
  const rugs = []

  function measure(name, geometry, matrix) {
    if (!geometry.boundingBox) geometry.computeBoundingBox()
    const bounds = new Box3().copy(geometry.boundingBox).applyMatrix4(matrix)
    const { min, max } = bounds
    const floor = min.y >= 3.4 ? 3.46 : .16
    const bottom = min.y - floor
    if (bottom < -.05 || bottom > .055) return
    if (name.endsWith('woven field')) {
      rugs.push(bounds)
    } else if (max.y - min.y > .025) {
      feet.push({ min, max, floor, circular: /pot|round|oval|weighted foot/i.test(name) })
    }
  }

  function build({ mat, mesh }) {
    const positions = [], uvs = [], indices = []
    for (const { min, max, floor, circular } of feet) {
      const x = (min.x + max.x) / 2, z = (min.z + max.z) / 2
      const rug = rugs.find(r => r.max.y > floor && r.max.y < floor + .05 &&
        r.min.x < x && r.max.x > x && r.min.z < z && r.max.z > z)
      const y = (rug ? rug.max.y : floor) + .0018
      const w = max.x - min.x, d = max.z - min.z
      const spread = Math.min(.25, .064 + Math.min(w, d) * .31)
      if (circular) {
        const base = positions.length / 3
        positions.push(x, y, z)
        uvs.push(.5, .5)
        for (let i = 0; i <= 32; i++) {
          const a = i * Math.PI / 16
          positions.push(x + Math.cos(a) * (w * .48 + spread), y, z + Math.sin(a) * (d * .48 + spread))
          uvs.push(1, .5)
          if (i > 0) indices.push(base, base + i + 1, base + i)
        }
        continue
      }
      const xs = [min.x - spread, min.x + w * .10, max.x - w * .10, max.x + spread]
      const zs = [min.z - spread, min.z + d * .10, max.z - d * .10, max.z + spread]
      const uv = [0, .4, .6, 1]
      for (let row = 0; row < 4; row++) {
        for (let col = 0; col < 4; col++) {
          const i = positions.length / 3
          positions.push(xs[col], y, zs[row])
          uvs.push(uv[col], uv[row])
          if (row < 3 && col < 3) indices.push(i, i + 4, i + 1, i + 1, i + 4, i + 5)
        }
      }
    }
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
    geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2))
    geometry.setIndex(indices)
    const material = mat('interior/soft contact', {
      color: 0x302116, roughness: 1, alpha: .47, texture: 'contact', useMeshUV: true,
    })
    mesh('Soft furniture shadows', material, geometry)
  }
  return { measure, build }
}
