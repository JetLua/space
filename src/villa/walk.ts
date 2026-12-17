import furniture from './interior-blocks.json'

type Surface = 'ground' | 'stairs' | 'upper'
export interface Pose { x: number; z: number; yaw: number; pitch: number; surface: Surface }
type Rect = readonly [number, number, number, number]
const radius = 0.19
const step = { left: 3.95, right: 5.55, bottom: -2, top: -7.55 }
const upperHole: Rect = [3.75,5.7,-7.55,-1.55]
const perimeter: Rect[] = [
  [-6.05,-5.74,-9.52,0.02], [5.74,6.05,-9.52,0.02], [-6.05,6.05,-9.58,-9.32],
  [-6.05,-3,-0.12,0.12], [3,6.05,-0.12,0.12],
]
const pool: Rect = [-6.5,-1.4,1.55,8.65]
const walkables: Rect = [-12.2,12.2,-13.5,20]
function inside(x: number,z: number,box: readonly number[],pad = 0) {
  return x > box[0]-pad && x < box[1]+pad && z > box[2]-pad && z < box[3]+pad
}
const stairLane = (x: number) => x > step.left + radius && x < step.right - radius
function support(p: Pose, x: number, z: number): Surface | null {
  if (!inside(x,z,walkables,-radius)) return null
  let next = p.surface
  if (next === 'stairs') {
    if (!stairLane(x)) return null
    next = z >= step.bottom ? 'ground' : z <= step.top ? 'upper' : 'stairs'
  } else if (next === 'ground' && p.z >= step.bottom && z < step.bottom && stairLane(x)) {
    next = 'stairs'
  } else if (next === 'upper' && p.z <= step.top && z > step.top && stairLane(x)) {
    next = 'stairs'
  }
  if (next === 'ground') {
    if (inside(x,z,pool,radius) || perimeter.some(w => inside(x,z,w,radius))) return null
    if (inside(x,z,[step.left,step.right,step.top,step.bottom]) && !stairLane(x)) return null
    if (stairLane(x) && z<step.bottom && z>step.top) return null
  }
  if (next === 'upper') {
    if (!inside(x,z,[-5.82,5.82,-9.30,-.05],-radius)) return null
    if (inside(x,z,upperHole)) return null
    // On the landing the open stair mouth is the only unguarded edge of the void.
    if (inside(x,z,upperHole,radius) && !(stairLane(x) && z <= step.top)) return null
  }
  if (next !== 'stairs' && furniture.some(b => b[4] === (next === 'upper' ? 1 : 0) && inside(x,z,b,radius))) return null
  return next
}
export function move(p: Pose, dx: number, dz: number, blocked?: (x: number, z: number) => boolean) {
  const count = Math.max(1, Math.ceil(Math.hypot(dx,dz)/0.09))
  for (let i=0; i<count; i++) {
    const x = p.x + dx/count
    const sx = support(p,x,p.z)
    if (sx && (sx !== 'ground' || !blocked?.(x, p.z))) { p.x=x; p.surface=sx }
    const z = p.z + dz/count
    const sz = support(p,p.x,z)
    if (sz && (sz !== 'ground' || !blocked?.(p.x, z))) { p.z=z; p.surface=sz }
  }
}
export function footHeight(p: Pose) {
  if (p.surface === 'upper') return 3.46
  if (p.surface === 'stairs') return .16+3.3*(step.bottom-p.z)/(step.bottom-step.top)
  return inside(p.x,p.z,[-6.2,6.2,-9.65,1.4]) ? .16 : .035
}
export function locationName(p: Pose) {
  if (p.surface==='upper') return p.x < 1.35 && p.z < -3.2 ? '二楼主卧' : '二楼起居区'
  if (p.surface==='stairs') return '楼梯'
  if (p.x < -4.7 && inside(p.x,p.z,[-5.8,-4.7,-8.4,-3.85])) return '一楼厨房'
  if (inside(p.x,p.z,[-6,6,-9.5,0])) return p.z < -5.75 ? '一楼厨房' : '一楼客餐厅'
  return p.x < -1.1 && p.z > 0 ? '泳池庭院' : '前庭'
}
export interface Viewpoint { id:string; name:string; position:[number,number]; target:[number,number,number]; surface:Surface }
export const viewpoints: Viewpoint[] = [
  {id:'garden',name:'前庭全景',position:[0.65,16.2],target:[0,2.65,-1.2],surface:'ground'},
  {id:'pool',name:'泳池畔',position:[-7.25,8.85],target:[-.55,2.15,-1.15],surface:'ground'},
  {id:'living',name:'客餐厅',position:[-.15,-.95],target:[1.25,1.32,-5.5],surface:'ground'},
  {id:'kitchen',name:'开放厨房',position:[.25,-4.85],target:[-2.15,1.35,-8.9],surface:'ground'},
  {id:'fridge',name:'冰箱',position:[-5.04,-3.96],target:[-5.12,1.11,-8.33],surface:'ground'},
  {id:'bedroom',name:'二楼主卧',position:[.7,-4.4],target:[-3.15,4.42,-6.25],surface:'upper'},
]
export function poseAt(v: Viewpoint, aspect = 1): Pose {
  const [x,startZ]=v.position
  // The portrait camera sees more vertically. Move down the aisle to keep the
  // shelves within reach while leaving room for the open doors and navigation.
  const portrait = v.id === 'fridge' ? Math.max(0, Math.min(1, (.9-aspect)/.42)) : 0
  const z = startZ - 1.72 * portrait
  const p:Pose = {x,z,surface:v.surface,yaw:0,pitch:0}
  const [tx,ty,tz]=v.target
  p.yaw=Math.atan2(tx-x,z-tz)
  p.pitch=Math.atan2(ty + .24 * portrait - (footHeight(p)+1.58), Math.hypot(tx-x,tz-z))
  return p
}
