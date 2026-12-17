// Garden is authored in metres in the same frame as the architecture. The lawn is cut around the pool.
export function buildGarden(c) {
  const { THREE:T, mat, box, beam, cylinder, mesh }=c
  const surface=(name,color,options={})=>mat(`garden/${name}`,{color,roughness:.88,...options})
  const sod=surface('mown zoysia',0x829744,{texture:'grass'}), earth=surface('mulched bed',0x64523a,{texture:'stone'})
  const pavers=surface('limestone terrace',0xd0c9af,{texture:'stone'}), edge=surface('pool coping',0xe3e0ce,{texture:'stone'})
  const tile=surface('mosaic lining',0x2e7193,{texture:'water'}), water=surface('blue pool water',0x187aa4,{texture:'ripples',normal:'wave-normal',roughness:.30,metalness:.04})
  const steel=surface('brushed ladder steel',0xcad9d5,{roughness:.24,metalness:.62}),foam=surface('water caustics',0xb1eee5,{alpha:.42})
  const grip=surface('ladder gaskets and grip ridges',0x53615e,{roughness:.55,metalness:.28})
  const bark=surface('grey olive bark',0xffffff),palmBark=surface('palm trunk and rachis',0xffffff)
  const boards=surface('garden hardwood',0x966b45,{texture:'wood'}),canvas=surface('chair weave',0xd6b478,{texture:'linen'}),basalt=surface('garden stones',0x857e69,{texture:'stone'})
  const canopy=surface('broadleaf canopy',0xffffff,{doubleSided:true}),frondMat=surface('palm leaflets',0xffffff,{doubleSided:true}),grassMat=surface('liriope and fern',0xffffff,{doubleSided:true})
  let seed=87231;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};const range=(a,b)=>a+(b-a)*random();const tau=Math.PI*2
  const rect=(name,m,x0,x1,z0,z1,top,h)=>box(name,m,(x0+x1)/2,top-h/2,(z0+z1)/2,x1-x0,h,z1-z0)
  rect('west grass',sod,-25,-6.5,-24,24,0,.14);rect('east lawn',sod,-1.4,25,-24,24,0,.14)
  rect('lawn under rear of house',sod,-6.5,-1.4,-24,1.55,0,.14);rect('lawn by front coping',sod,-6.5,-1.4,8.65,24,0,.14)
  rect('front terrace',pavers,-7.0,7.9,-.12,1.36,.12,.12);rect('west side path',pavers,-7.18,-5.98,-9.82,.04,.108,.115)
  rect('return terrace',pavers,-7.18,7.0,-10.24,-9.5,.105,.11);rect('east side path',pavers,6,7.0,-9.5,.04,.105,.11)
  for(const x of [-6.49,-1.405])box('pool wall',tile,x,-.52,5.10,.06,1.36,7.1)
  for(const z of [1.57,8.63])box('pool end wall',tile,-3.95,-.52,z,5.10,1.36,.06)
  rect('pool tiled bed',tile,-6.5,-1.4,1.55,8.65,-.99,.08)
  rect('pool water',water,-6.48,-1.42,1.57,8.63,.025,.021)
  rect('pool border west',edge,-6.88,-6.48,1.36,9.01,.13,.14);rect('pool border east',edge,-1.42,-1.03,1.36,9.01,.13,.14)
  rect('pool border back',edge,-6.48,-1.42,1.35,1.59,.13,.14);rect('pool border front',edge,-6.48,-1.42,8.63,9.01,.13,.14)
  const dabs={pos:[],col:[]},palms={pos:[],col:[]},border={pos:[],col:[]}
  const color=(hex,gain=1)=>{const v=new T.Color(hex).multiplyScalar(gain);return [v.r,v.g,v.b]}
  function tri(batch,a,b,d,t1,t2=t1,t3=t1){batch.pos.push(...a,...b,...d);batch.col.push(...t1,...t2,...t3)}
  function addBatch(title,m,b){if(!b.pos.length)return;const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(b.pos,3));g.setAttribute('color',new T.Float32BufferAttribute(b.col,3));g.computeVertexNormals();mesh(title,m,g)}
  for(let i=0;i<370;i++){
    const x=range(-6.38,-1.6),z=range(1.7,8.50),len=range(.035,.215),wid=range(.002,.009),y=.032
    const bias=range(-.04,.045);tri(dabs,[x-len,y,z],[x,y,z+wid+bias],[x+len,y,z+bias*1.2],color(0xffffff,range(.4,.95)))
  }
  addBatch('sun lines over water',foam,dabs)
  const railXs=[-5.63,-5.1],postZ=1.01,stepZ=1.71
  for(const x of railXs){
    const p=(y,z)=>new T.Vector3(x,y,z)
    const rail=new T.CurvePath()
    rail.add(new T.LineCurve3(p(.14,postZ),p(.58,postZ)))
    rail.add(new T.CubicBezierCurve3(p(.58,postZ),p(.93,postZ),p(.9,1.53),p(.62,1.65)))
    rail.add(new T.CubicBezierCurve3(p(.62,1.65),p(.48,1.71),p(.38,stepZ),p(.23,stepZ)))
    rail.add(new T.LineCurve3(p(.23,stepZ),p(-.66,stepZ)))
    mesh('continuous pool handrail',steel,new T.TubeGeometry(rail,44,.032,12,false))
    cylinder('deck flange gasket',grip,x,.124,postZ,.088,.088,.008,16)
    cylinder('deck flange',steel,x,.136,postZ,.079,.086,.017,16)
    cylinder('flange socket',steel,x,.161,postZ,.039,.046,.045,12)
    for(let i=0;i<3;i++){
      const a=tau*i/3
      cylinder('flange anchor bolt',steel,x+.061*Math.cos(a),.149,postZ+.061*Math.sin(a),.009,.009,.011,6)
    }
    beam('wall stand-off',steel,[x,-.622,1.62],[x,-.622,stepZ],.032,.034,10)
    beam('rubber wall bumper',grip,[x,-.622,1.598],[x,-.622,1.632],.041,.036,12)
    beam('rail end plug',grip,[x,-.668,stepZ],[x,-.65,stepZ],.027,.032,12)
  }
  const step=new T.Shape()
  step.moveTo(-.045,-.016)
  step.lineTo(.043,-.016);step.quadraticCurveTo(.062,-.016,.062,0)
  step.quadraticCurveTo(.062,.016,.043,.016);step.lineTo(-.045,.016)
  step.quadraticCurveTo(-.062,.016,-.062,0);step.quadraticCurveTo(-.062,-.016,-.045,-.016)
  const tread=new T.ExtrudeGeometry(step,{depth:railXs[1]-railXs[0],curveSegments:3,bevelEnabled:false})
  for(const y of [-.62,-.335,-.05,.235]){
    mesh('rounded ladder tread',steel,tread,railXs[0],y,stepZ,0,Math.PI/2)
    for(const x of railXs)cylinder('tread weld collar',steel,x,y,stepZ,.039,.039,.046,12)
    for(const dz of [-.03,0,.03])box('tread grip ridge',grip,(railXs[0]+railXs[1])/2,y+.016,stepZ+dz,.432,.006,.008)
  }
  for(let i=0;i<21;i++)rect('sun deck planking',boards,-10.75,-7.02,4.4+i*.235,4.621+i*.235,.115,.12)
  function chair(cx,cz,angle){const p=(x,y,z)=>[cx+x*Math.cos(angle)+z*Math.sin(angle),y,cz-x*Math.sin(angle)+z*Math.cos(angle)];for(const side of [-.31,.31]){beam('lounger cross frame',boards,p(side,.03,-.66),p(side,.62,.25),.034,.034,6);beam('lounger front leg',boards,p(side,.035,.69),p(side,.34,-.15),.034,.034,6);beam('lounger back',boards,p(side,.30,-.06),p(side,.91,-.64),.035,.035,6)}for(let i=0;i<7;i++){const t=i/6;beam('sun lounger woven seat',canvas,p(-.29,.37-.02*t,-.06+t*.60),p(.29,.37-.02*t,-.06+t*.60),.045,.045,6)}for(let i=0;i<7;i++){const t=i/6;beam('sun lounger back slats',canvas,p(-.29,.39+.50*t,-.11-.45*t),p(.29,.39+.50*t,-.11-.45*t),.044,.044,6)}}
  chair(-8.65,7.2,.22);chair(6.7,10.0,-.52)
  // Bent, folded blades: dark base, sunlit face, narrow tip. Their silhouette stays irregular at eye level.
  function blade(batch,x,y,z,az,len,width,rise,drop,col){
    const dx=Math.cos(az),dz=Math.sin(az),wx=-dz*width,wz=dx*width
    const a=[x,y,z],t=[x+dx*len,y+rise-drop,z+dz*len],left=[x+dx*len*.53+wx,y+rise+width*.10,z+dz*len*.53+wz],right=[x+dx*len*.53-wx,y+rise-width*.17,z+dz*len*.53-wz],ridge=[x+dx*len*.49,y+rise+width*.49,z+dz*len*.49]
    const lo=col.map(v=>v*.56),hi=col.map(v=>v*1.22);tri(batch,a,ridge,left,lo,hi,col);tri(batch,a,right,ridge,lo,col,hi);tri(batch,left,ridge,t,col,hi,col);tri(batch,ridge,right,t,hi,col,col)
  }
  const greens=[0x395c31,0x50743d,0x688445,0x69894a,0x8c9b51,0x466a39,0x365f40]
  function plant(x,z,s,hue){const basal=range(.07,.20)*s;for(let j=0;j<19;j++){
    const angle=tau*j/19+range(-.2,.2),L=range(.43,1.02)*s, tint=color(hue,range(.72,1.10));blade(border,x+range(-.09,.09)*s,.012,z+range(-.09,.09)*s,angle,L,range(.025,.081)*s,range(.32,.86)*s+basal-.012,range(.11,.44)*s,tint)
  }}
  function pebble(x,z,s){const g=new T.IcosahedronGeometry(1,0);g.scale(s*range(.7,1.3),s*.45,s*range(.65,1.13));mesh('rounded border stone',basalt,g,x,.04,z,0,range(0,tau),range(-.14,.14))}
  for(let side of [-1,1])for(let j=0;j<65;j++){
    const z=range(-14,16),x=side*(7.8+range(0,3.65)+.6*Math.sin(z*.37));if(side<0&&z>4&&z<9&&x>-10.7)continue
    plant(x,z,range(.55,1.48),greens[Math.floor(range(0,greens.length))]);if(j%7===0)pebble(x,z,range(.29,.58))
  }
  for(let j=0;j<32;j++) plant(range(-10,10),range(-14.8,-11.3),range(.65,1.4),greens[j%greens.length])
  // Low foreground planting curves around the outside of the pool; keep the walk-in axis open.
  for(let j=0;j<38;j++){
    const a=range(-.15,3.18),r=range(.3,1.05),x=-5.05+Math.cos(a)*2.92*r,z=9.83+Math.sin(a)*1.1*r
    plant(x,z,range(.43,.83),[0x768b36,0x9eac41,0x829642,0x687d35][j%4]);if(j%5===0)pebble(x,z+.2,range(.21,.49))
  }
  for(let i=0;i<62;i++){const z=-15+i*.49;for(const side of [-1,1]){const width=1.2+.35*Math.sin(z*.52);rect('garden bed',earth,side<0?-11.9:8.05,side<0?-8.4:8.05+width,z,z+.50,.007,.012)}}
  const foliage={pos:[],col:[],index:[]},wood={pos:[],col:[],index:[]}
  const canopyColors=[0x3e6241,0x4d7145,0x5e7e48,0x718e53,0x869b61,0x507349,0x739058,0x62844e]
  const oliveWood=0x81745d,shrubWood=0x6d6143,twigWood=0x686448
  // Detail has its own seed so changes to tessellation do not shift the plantings.
  let detailSeed=681293
  const detailRange=(a,b)=>{
    detailSeed=(Math.imul(detailSeed,1664525)+1013904223)>>>0
    return a+(b-a)*detailSeed/4294967296
  }
  const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t)
  function flushIndexed(name,m,batch){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(batch.pos,3))
    g.setAttribute('color',new T.Float32BufferAttribute(batch.col,3))
    g.setIndex(batch.index)
    g.computeVertexNormals()
    mesh(name,m,g)
    batch.pos.length=batch.col.length=batch.index.length=0
  }
  function taperedWood(batch,points,radii,sides,tint,furrow=0,bands=.03){
    const start=batch.pos.length/3,phase=detailRange(0,tau)
    const axis=new T.Vector3(...points.at(-1)).sub(new T.Vector3(...points[0])).normalize()
    const ref=Math.abs(axis.y)>.8?new T.Vector3(1,0,0):new T.Vector3(0,1,0)
    const tangent=new T.Vector3(),side=new T.Vector3(),other=new T.Vector3()
    const tone=color(tint)
    for(let i=0;i<points.length;i++){
      const [x,y,z]=points[i]
      tangent.set(...points[Math.min(i+1,points.length-1)]).sub(new T.Vector3(...points[Math.max(i-1,0)])).normalize()
      side.crossVectors(ref,tangent).normalize()
      other.crossVectors(tangent,side)
      for(let j=0;j<sides;j++){
        const a=tau*j/sides+phase+furrow*.19*Math.sin(i*.9+j*.8)
        const ridge=furrow*((j%2===0?.57:-.68)+.27*Math.sin(j*3+i*.75))
        const radius=radii[i]*(1+ridge)
        const u=radius*Math.cos(a),v=radius*Math.sin(a)
        batch.pos.push(x+side.x*u+other.x*v,y+side.y*u+other.y*v,z+side.z*u+other.z*v)
        const gain=.9+.08*Math.cos(a)+ridge*1.45+(i%2===0?bands:-bands)
        batch.col.push(tone[0]*gain,tone[1]*gain,tone[2]*gain)
        if(i===points.length-1)continue
        const p=start+i*sides+j,q=start+i*sides+(j+1)%sides
        batch.index.push(p,q,p+sides,q,q+sides,p+sides)
      }
    }
  }
  function leaf(batch,[x,y,z],angle,length,width,lift,roll,tone){
    const i=batch.pos.length/3,dx=Math.cos(angle)*length,dz=Math.sin(angle)*length
    const wx=-Math.sin(angle)*width,wz=Math.cos(angle)*width
    const midY=y+lift*.61+width*.26
    batch.pos.push(x,y,z,x+dx*.47+wx,midY+roll,z+dz*.47+wz,
      x+dx*.50,midY+width*.37,z+dz*.50,x+dx*.53-wx,midY-roll,z+dz*.53-wz,x+dx,y+lift,z+dz)
    for(const gain of [.6,.83,1.12,.94,1.05])batch.col.push(tone[0]*gain,tone[1]*gain,tone[2]*gain)
    batch.index.push(i,i+1,i+2,i,i+2,i+3,i+1,i+4,i+2,i+2,i+4,i+3)
  }
  function spray(origin,tip,az,r,leafPairs,palette,exposure){
    const knee=mix(origin,tip,.48)
    knee[1]+=detailRange(.045,.16)*r
    taperedWood(wood,[origin,knee,tip],[.011,.006,.0017].map(v=>v*r),3,twigWood)
    for(let i=0;i<leafPairs;i++){
      for(const side of [-1,1]){
        const t=.18+.78*i/(leafPairs-1)+side*.014
        const base=t<.48?mix(origin,knee,t/.48):mix(knee,tip,(t-.48)/.52)
        const length=r*detailRange(.25,.42)*(1-.44*t)
        const heading=az+side*(1.45-.73*t)+detailRange(-.26,.26)
        const tone=color(palette,exposure*detailRange(.74,1.17))
        leaf(foliage,base,heading,length,length*detailRange(.23,.38),length*detailRange(-.40,.53),length*detailRange(-.21,.21),tone)
      }
    }
    const length=r*.19
    leaf(foliage,tip,az,length,length*.28,length*.17,length*.12,color(palette,exposure))
  }
  function crown(x,y,z,r,shrub=false){
    const az=range(0,tau),sx=r*range(.82,1.13),sy=r*range(.46,.69),sz=r*range(.84,1.18)
    const paletteIndex=Math.floor(range(0,canopyColors.length))
    // Advance through the old leaf sampling so later trees, shrubs and palms keep their positions.
    for(let i=0;i<74*8;i++)random()
    const hubs=[[x,y,z]]
    if(shrub){
      for(let i=0;i<3;i++){
        const a=az+tau*i/3,dx=Math.cos(a)*sx,dz=Math.sin(a)*sz
        const hub=[x+dx*.21,y*detailRange(.65,.86),z+dz*.21]
        hubs[i]=hub
        taperedWood(wood,[[x+dx*.035,-.028,z+dz*.035],[x+dx*.09,hub[1]*.34,z+dz*.09],hub],
          [.045,.032,.014].map(v=>v*r),6,shrubWood,.08)
      }
    }
    for(let i=0;i<11;i++){
      const inner=i>=8,angle=az+tau*(inner?(i-8)/3:i/8)+detailRange(-.25,.25)
      const reach=inner?detailRange(.24,.55):detailRange(.57,.92)
      const tier=inner?detailRange(.51,.93):i%3===0?detailRange(-.77,-.35):detailRange(-.27,.61)
      const origin=hubs[i%hubs.length]
      const tip=[x+Math.cos(angle)*sx*reach,Math.max(.21,y+sy*tier),z+Math.sin(angle)*sz*reach]
      const palette=canopyColors[(paletteIndex+(i%3===0?0:i+1))%canopyColors.length]
      spray(origin,tip,Math.atan2(tip[2]-origin[2],tip[0]-origin[0]),r,inner?4:6,palette,.86+.28*tier)
    }
  }
  function shadeTree(x,z,h,w){
    const lean=range(-.45,.45),leanZ=range(-.55,.55),radius=h*.038
    const sway=detailRange(-.37,.37),swayZ=detailRange(-.35,.35)
    const trunk=[0,.08,.21,.36,.53,.67,.76].map(t=>{
      const bend=Math.min(t/.36,1)
      return [x+lean*t/.53+sway*bend*Math.sin(t*7),h*t-.075,z+leanZ*t/.53+swayZ*bend*Math.sin(t*8)]
    })
    taperedWood(wood,trunk,[1.25,1,.84,.70,.47,.23,.035].map(v=>v*radius),14,oliveWood,.16)
    const phase=detailRange(0,tau)
    for(let i=0;i<5;i++){
      const a=phase+tau*i/5,dx=Math.cos(a)*radius,dz=Math.sin(a)*radius
      taperedWood(wood,[[x+dx*.5,.31,z+dz*.5],[x+dx*1.15,.105,z+dz*1.15],
        [x+dx*detailRange(1.35,1.69),-.064,z+dz*detailRange(1.35,1.69)]],
        [.42,.32,.08].map(v=>v*radius),6,oliveWood,.14)
    }
    for(let i=0;i<7;i++){
      const a=tau*i/7+range(-.28,.28),r=w*range(.33,.76),top=h*range(.77,1.02)
      const dx=Math.cos(a)*r,dz=Math.sin(a)*r,tip=[x+lean+dx,top,z+leanZ+dz]
      const joint=[x+lean*.8+dx*.37,h*range(.58,.7),z+leanZ*.8+dz*.38]
      const y=h*range(.39,.49),origin=mix(trunk[3],trunk[4],(y-trunk[3][1])/(trunk[4][1]-trunk[3][1]))
      const elbow=mix(joint,tip,.61)
      elbow[0]+=.10*Math.sin(a);elbow[2]-=.10*Math.cos(a)
      taperedWood(wood,[origin,mix(origin,joint,.47),joint,elbow,tip],
        [h*.022,h*.018,h*.012,h*.006,.021],8,oliveWood,.13)
      crown(...tip,w*range(.35,.54))
    }
  }
  for(const tree of [[-10.8,4.0,6.8,3.3],[-8.6,-4,8.2,3.4],[-9.4,10.4,9.4,4.1],[8.7,1.0,7.9,3.3],[10.3,7.3,7.1,3.2],[7.7,-7.1,7.4,3.4],[-6.7,-12.8,8.6,3.7],[3.1,-14.5,10.1,3.9],[9,-13.4,8.5,3.1],[-13.5,-9,8,3.7],[-13.9,13.5,8.1,3.4],[13,13,8.2,3.4]])shadeTree(...tree)
  flushIndexed('shade tree foliage',canopy,foliage)
  for(let j=0;j<12;j++){const z=-13+j*2.3;for(const side of [-1,1]){const x=side*range(9.1,12.2);crown(x,range(1.1,1.9),z,range(1.15,1.85),true)}}
  for(let j=0;j<9;j++)crown(-10+j*2.55,range(1.1,2.6),range(-15.3,-12.4),range(1.4,2.15),true)
  flushIndexed('layered shrub foliage',canopy,foliage)
  flushIndexed('tapered trunks, roots and branchlets',bark,wood)
  function palm(x,z,h,spread){
    const leaning=range(-.28,.35),zLean=range(-.24,.24),top=[x+leaning,h,z+zLean]
    const arcX=detailRange(-.21,.21),arcZ=detailRange(-.16,.16),ringCount=Math.ceil(h/.22)
    const levels=[0]
    for(let i=1;i<ringCount;i++)levels.push((i-.14)/ringCount,i/ringCount)
    levels.push(1)
    const stem=levels.map(t=>[x+leaning*t+arcX*Math.sin(Math.PI*t),-.04+(h+.04)*t,z+zLean*t+arcZ*Math.sin(Math.PI*t)])
    taperedWood(wood,stem,levels.map((t,i)=>.128-.053*t+.043*Math.exp(-t*30)+(i%2===0?.004:0)),10,0x998064,.045,.17)
    for(let i=0;i<12;i++){
      const az=tau*i/12+range(-.14,.14),dx=Math.cos(az),dz=Math.sin(az),length=spread*range(.8,1.16)
      function at(u){return [top[0]+dx*length*u,top[1]+spread*(.38*Math.sin(Math.PI*u)-.25*u*u),top[2]+dz*length*u]}
      const tone=color([0x557b30,0x79933c,0x829843,0x6a862f][i%4],range(.84,1.05))
      const rib=Array.from({length:10},(_,j)=>at(j/9))
      taperedWood(wood,rib,rib.map((_,j)=>.026*(1-j/9)+.002),3,0x777645)
      for(let j=1;j<=17;j++){
        const u=j/18,segment=Math.floor(j/2),pt=mix(rib[segment],rib[segment+1],j%2*.5)
        const lengthScale=length*(.07+.21*Math.sin(Math.PI*u))*(.6+.4*(1-u))
        for(const side of [-1,1])blade(palms,...pt,az+side*(1.12-.39*u),lengthScale,lengthScale*.067,-.04*lengthScale,lengthScale*(.35+.3*u),tone)
      }
    }
  }
  for(const p of [[-7.6,1.5,3.3,2.6],[8.1,4.2,3.8,2.5],[-8.7,-10.2,4.4,2.8],[7.75,-3.7,3.0,2.0],[-1.4,-12.7,4.1,2.65],[8.9,10.6,2.3,1.85]])palm(...p)
  flushIndexed('ringed palms and curved midribs',palmBark,wood)
  addBatch('arching palm fronds',frondMat,palms);addBatch('ornamental border planting',grassMat,border)
}
