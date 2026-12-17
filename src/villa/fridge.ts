import { Mesh3D, type Container3D, type Model3D, type View3D } from '@pixi/3d'
import spec from './fridge.json'
import type { Pose } from './walk'

const openAngle = spec.openAngle * Math.PI / 180
const clamp = (value: number) => Math.max(0, Math.min(1, value))
const easing = (value: number) => value * value * (3 - 2 * value)

// Distance to the rotating panel in the horizontal plane, including its door racks.
function intersects(x: number, z: number, angle: number) {
  const dx = x - spec.hingeX
  const dz = z - spec.hingeZ
  const along = dx * Math.cos(angle) + dz * Math.sin(angle)
  const across = -dx * Math.sin(angle) + dz * Math.cos(angle)
  const endGap = Math.max(0, -along, along - spec.width)
  const panelGap = Math.max(0, -across - .21, across - .06)
  return Math.hypot(endGap, panelGap) < .18
}

export function setupFridge(villa: Model3D, view: View3D, wake: () => void) {
  const controls = document.querySelector<HTMLElement>('#fridge-controls')!
  const hint = document.querySelector<HTMLElement>('#fridge-message')!
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
  // Include furniture in the nearest-hit test so a tap on the kitchen island
  // can't reach the freezer through the countertop.
  const interior = villa.getChildByLabel('Interiors', true)
  if (!interior) throw new Error('Missing villa interior')
  interior.traverse(node => {
    if (node instanceof Mesh3D) {
      node.eventMode = 'static'
      node.hitVolume = 'geometry'
    }
  })
  const doors = spec.doors.map(door => {
    const pivot = interior.getChildByLabel(door.node, true)
    if (!pivot) throw new Error('Missing refrigerator hinge')
    const button = document.createElement('button')
    button.type = 'button'
    button.dataset.door = door.node
    button.setAttribute('aria-pressed', 'false')
    button.textContent = '打开' + door.label
    controls.insertBefore(button, hint)
    const state = { pivot, button, progress: 0, open: false, angle: 0 }
    button.addEventListener('click', () => {
      state.open = !state.open
      button.setAttribute('aria-pressed', String(state.open))
      button.textContent = (state.open ? '关闭' : '打开') + door.label
      hint.textContent = ''
      wake()
    })
    return state
  })

  function available(p: Pose) {
    return p.surface === 'ground' && p.x > -5.8 && p.x < 1.05 && p.z < -3.7 && p.z > -8.35
  }

  function update(p: Pose, seconds: number) {
    const towardX = spec.hingeX + spec.width / 2 - p.x
    const towardZ = spec.hingeZ - p.z
    const facing = (towardX * Math.sin(p.yaw) - towardZ * Math.cos(p.yaw)) / Math.hypot(towardX, towardZ)
    controls.hidden = !(available(p) && facing > .45 && Math.abs(p.pitch) < 1.05)
    let moving = false
    let blocked = false
    for (const state of doors) {
      const target = state.open ? 1 : 0
      if (state.progress === target) continue
      const delta = reducedMotion.matches ? 1 : seconds / spec.seconds
      const progress = clamp(state.progress + (state.open ? delta : -delta))
      const angle = easing(progress) * openAngle
      const steps = Math.max(1, Math.ceil(Math.abs(angle - state.angle) / .07))
      let obstructed = false
      if (p.surface === 'ground') {
        for (let i = 1; i <= steps; i++) {
          if (intersects(p.x, p.z, state.angle + (angle - state.angle) * i / steps)) {
            obstructed = true
            break
          }
        }
      }
      if (obstructed) {
        blocked = true
        continue
      }
      state.progress = progress
      state.angle = angle
      state.pivot.rotation.y = -angle
      moving ||= progress !== target
    }
    const message = blocked ? '请后退一步，给冰箱门留出空间' : ''
    if (message !== hint.textContent) hint.textContent = message
    return moving
  }

  function tap(x: number, y: number, p: Pose) {
    if (!available(p)) return
    const hit = view.raycast({ x, y })
    if (!hit) return
    const door = doors.find(item => {
      let node: Container3D | null = hit.target
      while (node) {
        if (node === item.pivot) return true
        node = node.parent
      }
      return false
    })
    door?.button.click()
  }
  function blocks(x: number, z: number) {
    return doors.some(door => door.angle > 0 && intersects(x, z, door.angle))
  }
  return { update, tap, blocks }
}
