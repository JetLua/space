import fridge from '../../src/villa/fridge.json' with { type: 'json' }
import * as THREE from 'three'
import { mkdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { buildShell } from './shell.mjs'
import { buildInterior, interiorBlocks } from './interior.mjs'
import { buildGarden } from './garden.mjs'
import { texturePNG } from './material-textures.mjs'

import { createContactShadows } from './contact-shadows.mjs'

const contacts = createContactShadows()
const tiling = { linen: 1.85, grass: .37, water: .72, ripples: .41, travertine: .85 }
const materials = new Map(), batches = [], latestBatch = new Map()
let section
let hinge = null
const pivots = new Map()

function hingedDoor(name, translation, buildDoor) {
  if (hinge || pivots.has(name)) throw new Error('Duplicate or nested door hinge')
  hinge = { name, translation, origin: new THREE.Vector3(...translation) }
  pivots.set(name, hinge)
  try {
    buildDoor()
  } finally {
    hinge = null
  }
}
const transform = new THREE.Matrix4(), normalTransform = new THREE.Matrix3()
const vector = new THREE.Vector3(), normal = new THREE.Vector3(), q = new THREE.Quaternion(), up = new THREE.Vector3(0,1,0)
const boxGeo = new THREE.BoxGeometry(), sphere = new THREE.SphereGeometry(1,16,12)
const cylinders = new Map()
function mat(name, options) { materials.set(name,options); return name }
function collect(name, material, geometry, matrix) {
  if(!materials.has(material)) throw new Error(`Undefined material ${material}`)
  const surface = materials.get(material)
  if (section === 'Interiors' && !surface.useMeshUV) contacts.measure(name, geometry, matrix)
  const { position, color, uv } = geometry.attributes
  if (!geometry.attributes.normal) geometry.computeVertexNormals()
  const sourceNormals = geometry.attributes.normal
  const key = [section, hinge?.name, material, Boolean(color)].join('/')
  let batch = latestBatch.get(key)
  if (!batch || batch.pos.length / 3 + position.count > 64000) {
    batch = { key, name, material, section, hinge, pos:[], norm:[], uv:[], tangents:[], col:[], idx:[], min:[Infinity,Infinity,Infinity], max:[-Infinity,-Infinity,-Infinity] }
    latestBatch.set(key,batch); batches.push(batch)
  }
  const offset = batch.pos.length / 3
  normalTransform.getNormalMatrix(matrix)
  const tex = surface.texture
  for (let i=0; i<position.count; i++) {
    vector.fromBufferAttribute(position,i).applyMatrix4(matrix)
    normal.fromBufferAttribute(sourceNormals,i).applyMatrix3(normalTransform).normalize()
    if (hinge) vector.sub(hinge.origin)
    const { x,y,z } = vector
    batch.pos.push(x,y,z); batch.norm.push(normal.x,normal.y,normal.z)
    for (let axis=0;axis<3;axis++) {
      const value=vector.getComponent(axis)
      batch.min[axis]=Math.min(batch.min[axis],value);batch.max[axis]=Math.max(batch.max[axis],value)
    }
    if (surface.useMeshUV) {
      batch.uv.push(uv.getX(i), uv.getY(i))
    } else if (tex) {
      const factor = tiling[tex] ?? .68
      // Match the tangent and handedness to each axis-aligned UV projection.
      if (tex === 'travertine' && normal.y < .65) {
        batch.uv.push(.45 + z * .028, .45 + x * .028)
      } else if (Math.abs(normal.y) > .65) {
        batch.uv.push(z * factor, x * factor)
        if (surface.normal) batch.tangents.push(0, 0, 1, Math.sign(normal.y))
      } else if (Math.abs(normal.x) > .65) {
        batch.uv.push(z * factor, y * factor)
        if (surface.normal) batch.tangents.push(0, 0, 1, -Math.sign(normal.x))
      } else {
        batch.uv.push(x * factor, y * factor)
        if (surface.normal) batch.tangents.push(1, 0, 0, Math.sign(normal.z))
      }
    }
    if(color) batch.col.push(color.getX(i),color.getY(i),color.getZ(i))
  }
  const index=geometry.index
  for(let i=0;i<(index?.count??position.count);i++) batch.idx.push(offset+(index?index.getX(i):i))
}
function place(name,material,g,x,y,z,rx=0,ry=0,rz=0,sx=1,sy=1,sz=1) {
  q.setFromEuler(new THREE.Euler(rx,ry,rz));transform.compose(new THREE.Vector3(x,y,z),q,new THREE.Vector3(sx,sy,sz));collect(name,material,g,transform)
}
function cylinderGeo(top,bottom,height,segments){const key=[top,bottom,height,segments].join(',');if(!cylinders.has(key))cylinders.set(key,new THREE.CylinderGeometry(top,bottom,height,segments));return cylinders.get(key)}
const c={ THREE,mat,hingedDoor,
  box:(n,m,x,y,z,w,h,d,rx,ry,rz)=>place(n,m,boxGeo,x,y,z,rx,ry,rz,w,h,d),
  cylinder:(n,m,x,y,z,rt,rb,h,segments=16,rx,ry,rz)=>place(n,m,cylinderGeo(rt,rb,h,segments),x,y,z,rx,ry,rz),
  ball:(n,m,x,y,z,sx,sy,sz)=>place(n,m,sphere,x,y,z,0,0,0,sx,sy,sz),
  beam(n,m,a,b,r1,r2=r1,sides=10){const av=new THREE.Vector3(...a),bv=new THREE.Vector3(...b),d=bv.clone().sub(av);if(d.length()<.00001)return; const length=d.length();q.setFromUnitVectors(up,d.normalize());transform.compose(av.lerp(bv,.5),q,new THREE.Vector3(1,1,1));collect(n,m,cylinderGeo(r2,r1,length,sides),transform)},
  mesh(n,m,g,x=0,y=0,z=0,rx=0,ry=0,rz=0){place(n,m,g,x,y,z,rx,ry,rz)} }
for (const [part,build] of [['Architecture',buildShell],['Interiors',buildInterior],['Landscape',buildGarden]]){
  section = part
  build(c)
  if (part === 'Interiors') contacts.build(c)
}
const gltf={asset:{version:'2.0',generator:'Garden Villa model builder'},scene:0,scenes:[{name:'Garden Villa',nodes:[]}],nodes:[],meshes:[],materials:[],bufferViews:[],accessors:[],images:[],textures:[],samplers:[{wrapS:10497,wrapT:10497,magFilter:9729,minFilter:9987}],buffers:[]}
const buffers=[];let bytes=0
function append(data,target){const pad=(4-bytes%4)%4;if(pad){buffers.push(Buffer.alloc(pad));bytes+=pad}const id=gltf.bufferViews.length;gltf.bufferViews.push({buffer:0,byteOffset:bytes,byteLength:data.byteLength,...(target?{target}:{})});buffers.push(data);bytes+=data.byteLength;return id}
function accessor(arr,type,n,componentType,ArrayType,target,extra={}){const typed=new ArrayType(arr);const bufferView=append(Buffer.from(typed.buffer),target);const i=gltf.accessors.length;gltf.accessors.push({bufferView,type,count:arr.length/n,componentType,...extra});return i}
const textureIndices=new Map(), matIndices=new Map()
function textureIndex(kind) {
  if (!textureIndices.has(kind)) {
    const index = gltf.images.length
    const bufferView = append(texturePNG(kind))
    gltf.images.push({ name: kind, bufferView, mimeType: 'image/png' })
    gltf.textures.push({ source: index, sampler: 0 })
    textureIndices.set(kind, index)
  }
  return textureIndices.get(kind)
}
for (const [name, m] of materials) {
  const rgb = new THREE.Color(m.color ?? 0xffffff)
  const pbr = {
    baseColorFactor: [rgb.r, rgb.g, rgb.b, m.alpha ?? 1],
    roughnessFactor: m.roughness ?? .78,
    metallicFactor: m.metalness ?? 0,
  }
  if (m.texture) pbr.baseColorTexture = { index: textureIndex(m.texture) }
  const material = { name, pbrMetallicRoughness: pbr }
  if (m.emissive) material.emissiveFactor = m.emissive
  if (m.normal) material.normalTexture = { index: textureIndex(m.normal) }
  if (m.alpha < 1) material.alphaMode = 'BLEND'
  if (m.doubleSided) material.doubleSided = true
  matIndices.set(name, gltf.materials.length)
  gltf.materials.push(material)
}
for(const part of ['Architecture','Interiors','Landscape']){const id=gltf.nodes.length;gltf.scenes[0].nodes.push(id);const group={name:part,children:[]};gltf.nodes.push(group);
  if (part === 'Interiors') {
    for (const pivot of pivots.values()) {
      pivot.node = gltf.nodes.length
      group.children.push(pivot.node)
      gltf.nodes.push({ name: pivot.name, translation: pivot.translation, children: [] })
    }
  }
  for(const batch of batches.filter(b=>b.section===part)){
    const attrs={POSITION:accessor(batch.pos,'VEC3',3,5126,Float32Array,34962,{min:batch.min.map(Math.fround),max:batch.max.map(Math.fround)}),NORMAL:accessor(batch.norm,'VEC3',3,5126,Float32Array,34962)}
    if(batch.uv.length) attrs.TEXCOORD_0=accessor(batch.uv,'VEC2',2,5126,Float32Array,34962)
    if (batch.tangents.length) attrs.TANGENT = accessor(batch.tangents, 'VEC4', 4, 5126, Float32Array, 34962)
    if(batch.col.length) attrs.COLOR_0=accessor(batch.col,'VEC3',3,5126,Float32Array,34962)
    const type=batch.pos.length/3>65535?Uint32Array:Uint16Array
    const indices=accessor(batch.idx,'SCALAR',1,type===Uint32Array?5125:5123,type,34963)
    const label=`${batch.name} (${batch.material})`;const meshIndex=gltf.meshes.length;gltf.meshes.push({name:label,primitives:[{attributes:attrs,indices,material:matIndices.get(batch.material)}]});
    const parent = batch.hinge ? gltf.nodes[batch.hinge.node] : group
    parent.children.push(gltf.nodes.length);gltf.nodes.push({name:label,mesh:meshIndex})
  }
}
// Store each opening as a separate clip so the downloaded GLB also has usable joints.
const keyTimes = [0, .25, .5, .75, 1].map(t => t * fridge.seconds)
const input = accessor(keyTimes, 'SCALAR', 1, 5126, Float32Array, undefined, {
  min: [0], max: [Math.fround(fridge.seconds)],
})
const rotations = keyTimes.flatMap(time => {
  const t = time / fridge.seconds
  const angle = -THREE.MathUtils.degToRad(fridge.openAngle) * t * t * (3 - 2 * t)
  return [0, Math.sin(angle / 2), 0, Math.cos(angle / 2)]
})
const output = accessor(rotations, 'VEC4', 4, 5126, Float32Array)
gltf.animations = fridge.doors.map(door => ({
  name: 'Open ' + door.node,
  samplers: [{ input, output, interpolation: 'LINEAR' }],
  channels: [{ sampler: 0, target: { node: pivots.get(door.node).node, path: 'rotation' } }],
}))
gltf.buffers.push({byteLength:bytes});const bin=Buffer.concat(buffers);const json=Buffer.from(JSON.stringify(gltf));const jsonPad=(4-json.length%4)%4,binPad=(4-bin.length%4)%4
const header=Buffer.alloc(20);header.write('glTF');header.writeUInt32LE(2,4);header.writeUInt32LE(28+json.length+jsonPad+bin.length+binPad,8);header.writeUInt32LE(json.length+jsonPad,12);header.write('JSON',16)
const binHeader=Buffer.alloc(8);binHeader.writeUInt32LE(bin.length+binPad);binHeader.write('BIN\0',4)
const dest=fileURLToPath(new URL('../../public/models/',import.meta.url));mkdirSync(dest,{recursive:true});writeFileSync(`${dest}garden-villa.glb`,Buffer.concat([header,json,Buffer.alloc(jsonPad,32),binHeader,bin,Buffer.alloc(binPad)]));writeFileSync(new URL('../../src/villa/interior-blocks.json',import.meta.url),JSON.stringify(interiorBlocks)+'\n')
console.log('Villa GLB',gltf.meshes.length,'meshes,',batches.reduce((n,b)=>n+b.idx.length/3,0),'triangles,',Math.round(bytes/1024),'KiB')
