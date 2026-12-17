import { setupFridge } from './fridge'
import './style.css'
import { Application, Assets } from 'pixi.js'
import { AmbientLight, Box, DirectionalLight, Model3D, PointLight, View3D, type Scene3DSource } from '@pixi/3d'
import { footHeight, locationName, move, poseAt, viewpoints, type Viewpoint } from './walk'

const stage = document.querySelector<HTMLDivElement>('#viewport')!
const tour = document.querySelector<HTMLElement>('#tour')!
const notice = document.querySelector<HTMLElement>('#load')!
const controls = document.querySelector<HTMLElement>('#tour-controls')!
const nav = document.querySelector<HTMLElement>('#places')!
const where = document.querySelector<HTMLElement>('#where')!
const help = document.querySelector<HTMLButtonElement>('#help')!
const guide = document.querySelector<HTMLElement>('#guide')!
const keys = new Set<string>()
const held = new Map<number,string>()
const directions: Record<string,string> = { KeyW:'forward', ArrowUp:'forward', KeyS:'back', ArrowDown:'back', KeyA:'left', ArrowLeft:'left', KeyD:'right', ArrowRight:'right' }
const startId = new URLSearchParams(location.search).get('view')
const initial = viewpoints.find(v=>v.id===startId) ?? viewpoints[0]
let pose = poseAt(initial)
let frame = 0
let lastTick = 0
let eyeY = footHeight(pose) + 1.58
let activeView: Viewpoint | null = initial
let looking: { id:number; x:number; y:number; dragged:boolean } | null = null

async function init() {
  const app = new Application()
  await app.init({ preference:'webgl', antialias:true, backgroundColor:0xc5d9e1, resolution:Math.min(devicePixelRatio || 1,1.6),autoDensity:true,autoStart:false,width:stage.clientWidth,height:stage.clientHeight,eventFeatures:{click:false,move:false,globalMove:false,wheel:false} })
  app.stage.eventMode='none'
  app.canvas.setAttribute('aria-hidden','true')
  stage.appendChild(app.canvas)
  const view = new View3D({ autoResize:true, eventMode:'passive', shadowQuality:matchMedia('(pointer: coarse)').matches?'medium':'high',toneMapping:'aces',exposure:1.02,
    environment:{skyColor:0xe2eff4,groundColor:0xb7a589,intensity:.83},
    background:{skyColor:0x94c4e4,groundColor:0xf1e7cd,intensity:1.03} })
  app.stage.addChild(view)
  const modelUrl = document.querySelector<HTMLAnchorElement>('.download')!.href
  const source = await Assets.load<Scene3DSource>(modelUrl)
  const villa = new Model3D({source, autoPlay:false})
  view.root.addChild(villa)
  const sun = new DirectionalLight({ color:0xffeace,intensity:3.1,castShadow:true,position:{x:-12,y:16,z:8},shadow:{bounds:Box.fromCenterSize({x:0,y:2.8,z:0},{x:36,y:22,z:38}),bias:.00045,normalBias:.014} })
  sun.lookAt({x:0,y:0,z:-3})
  view.root.addChild(sun,new AmbientLight({color:0xffe9cf,intensity:.24}))
  for(const [x,y,z,intensity] of [[-3.5,2.7,-2.1,8],[1.8,2.8,-4.0,9],[-2.2,2.7,-8.1,12],[-3,5.9,-6,11],[1.8,6,-2.9,8]]){
    view.root.addChild(new PointLight({color:0xffdfad,intensity,range:6,position:{x,y,z}}))
  }
  const fridge = setupFridge(villa, view, wake)
  function paint() {
    const {x,z,pitch,yaw}=pose
    const cp=Math.cos(pitch)
    view.camera.position.set(x,eyeY,z)
    view.camera.lookAt({x:x+Math.sin(yaw)*cp,y:eyeY+Math.sin(pitch),z:z-Math.cos(yaw)*cp})
    app.render()
  }
  function select(place: Viewpoint | null) {
    activeView = place
    for(const b of nav.querySelectorAll('button')) b.setAttribute('aria-pressed',String(b.dataset.view===place?.id))
  }
  function updateLocation(){where.textContent=locationName(pose);tour.dataset.floor=pose.surface}
  for(const v of viewpoints){
    const b=document.createElement('button');b.type='button';b.textContent=v.name;b.dataset.view=v.id
    b.addEventListener('click',()=>{
      keys.clear()
      held.clear()
      pose=poseAt(v,stage.clientWidth/stage.clientHeight)
      eyeY=footHeight(pose)+1.58
      select(v)
      updateLocation()
      wake()
      stage.focus({preventScroll:true})
    })
    nav.appendChild(b)
  }
  function tick(now:number) {
    frame=0
    const dt=Math.max(0,Math.min(.055,(now-lastTick)/1000));lastTick=now
    const inputs=new Set([...keys].map(k=>directions[k]).concat([...held.values()]))
    const forward=Number(inputs.has('forward'))-Number(inputs.has('back'))
    const side=Number(inputs.has('right'))-Number(inputs.has('left'))
    const len=Math.hypot(forward,side)
    if(len){
      const speed=dt*(keys.has('ShiftLeft')||keys.has('ShiftRight')?4.3:2.55)/len
      const sin=Math.sin(pose.yaw),cos=Math.cos(pose.yaw)
      const px=pose.x,pz=pose.z
      move(pose,(sin*forward+cos*side)*speed,(-cos*forward+sin*side)*speed,fridge.blocks)
      if(px!==pose.x||pz!==pose.z){if(activeView)select(null);updateLocation()}
    }
    const target=footHeight(pose)+1.58
    eyeY += (target-eyeY)*(1-Math.exp(-18*dt))
    if(Math.abs(target-eyeY)<.002)eyeY=target
    const doorsMoving = fridge.update(pose, dt)
    paint()
    if(len || eyeY!==target || doorsMoving)frame=requestAnimationFrame(tick)
  }
  function wake(){if(!frame){lastTick=performance.now();frame=requestAnimationFrame(tick)}}
  function release(){keys.clear();held.clear();looking=null;stage.classList.remove('grabbing')}
  window.addEventListener('keydown',e=>{
    if(e.ctrlKey||e.metaKey||e.altKey)return
    if(e.key==='Escape'){guide.hidden=true;help.setAttribute('aria-expanded','false');release();return}
    if(!directions[e.code]&&!e.code.startsWith('Shift'))return
    if(e.target instanceof HTMLInputElement)return
    e.preventDefault();keys.add(e.code);wake()
  })
  window.addEventListener('keyup',e=>keys.delete(e.code));window.addEventListener('blur',release)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)release()})
  stage.addEventListener('pointerdown',e=>{if(looking||e.button!==0)return;stage.focus();stage.setPointerCapture(e.pointerId);looking={id:e.pointerId,x:e.clientX,y:e.clientY,dragged:false};stage.classList.add('grabbing')})
  stage.addEventListener('pointermove',e=>{
    if(!looking||looking.id!==e.pointerId)return
    const dx=e.clientX-looking.x,dy=e.clientY-looking.y
    if (!looking.dragged && Math.hypot(dx,dy) < 6) return
    looking.dragged = true
    looking.x=e.clientX;looking.y=e.clientY
    pose.yaw+=dx*.0042;pose.pitch=Math.max(-1.26,Math.min(1.26,pose.pitch-dy*.0042))
    if(activeView&&(dx||dy))select(null)
    wake()
  })
  stage.addEventListener('pointerup',e=>{
    if (!looking || looking.id!==e.pointerId || looking.dragged) return
    if (Math.hypot(e.clientX-looking.x,e.clientY-looking.y)>6) return
    const bounds=stage.getBoundingClientRect()
    fridge.tap(e.clientX-bounds.left, e.clientY-bounds.top, pose)
  })
  stage.addEventListener('lostpointercapture',()=>{looking=null;stage.classList.remove('grabbing')})
  for(const b of document.querySelectorAll<HTMLButtonElement>('[data-move]')){
    b.addEventListener('pointerdown',e=>{if(e.button!==0)return;e.preventDefault();b.setPointerCapture(e.pointerId);held.set(e.pointerId,b.dataset.move!);wake()})
    b.addEventListener('lostpointercapture',e=>held.delete(e.pointerId))
    b.addEventListener('click',e=>{if(e.detail===0){const tag=-1;held.set(tag,b.dataset.move!);wake();setTimeout(()=>held.delete(tag),180)}})
  }
  help.addEventListener('click',()=>{guide.hidden=!guide.hidden;help.setAttribute('aria-expanded',String(!guide.hidden))})
  function resize(){
    const width=stage.clientWidth,height=stage.clientHeight
    if(!width||!height)return
    app.renderer.resize(width,height,Math.min(devicePixelRatio||1,1.6))
    const aspect=width/height
    if (activeView?.id==='fridge') pose=poseAt(activeView,aspect)
    const fov=aspect<.9 ? 2*Math.atan(Math.tan(52*Math.PI/360)/aspect)*180/Math.PI : 48
    view.camera.usePerspective(Math.min(96,fov),.065,130)
    paint()
  }
  new ResizeObserver(resize).observe(stage)
  select(initial);updateLocation();fridge.update(pose,0);resize();controls.hidden=false;notice.hidden=true;tour.dataset.ready='true'
}
void init().catch(()=>{notice.textContent='三维场景加载失败，请开启浏览器图形加速后刷新，或下载 GLB 模型查看。';tour.dataset.ready='error'})
