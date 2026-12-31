// Water, ridge and cloud share a single reversible camera path.
let massif=$('#massif')
let ridgeEngine=null,relief=null,usedGesture=null
const climbs=[bankDepth,.61,1]
const walk={depth:0,end:0,yaw:0,turn:0,hand:null,drawn:-1,angle:0,frame:-1e4,
  mist:0,waterline:0,sheet:1,last:-1e4,flight:null,cam:null,sketch:null,
  source:null,aspect:1,shown:0,ready:-1,hover:false,angular:0,lean:0,
  bloom:false,approach:0}
const inMountain=()=>walk.end>0
const movingMountain=()=>walk.depth!==walk.end||abs(walk.angular)>.001||
  abs(walk.yaw-(walk.turn+walk.lean))>.0001||!!walk.hand||!!walk.flight
function resetApproach(){walk.approach=0}
// Build at most one prospective height field, on a worker when available.
// A visitor can enter immediately even if local workers are unavailable.
let prepared=null
function releasePreview(){
  if(!prepared)return
  clearTimeout(prepared.timer)
  prepared.worker?.terminate()
  prepared=null
}
function prepareMountain(){
  if(!hardware||typeof Worker==='undefined'||inMountain()||free||drag)return
  const source=path0||work[selectedProject]||null
  if((relief&&usedGesture===source)||prepared?.source===source)return
  releasePreview()
  const preview=prepared={source,aspect:pathAspect}
  preview.timer=setTimeout(()=>{
    if(preview!==prepared||inMountain())return
    const workerText=[
      'const {sin,cos,sqrt,exp,abs,min,max,round,floor,ceil,PI,pow}=Math',
      ...Object.entries({clamp,ease,smooth,lerp}).map(([k,f])=>'const '+k+'='+f),
      randomSource,noise,turbulence,sample,mountainSpine,terrainField,
      'const rnd=randomSource(67393),samples=Float32Array.from({length:65536},()=>rnd()-.5)',
      `onmessage=({data})=>{
        const f=terrainField(mountainSpine(data.source,data.aspect))
        postMessage(f,[f.axis.buffer,f.height.buffer,f.ridge.buffer,f.closest.buffer])
        close()
      }`
    ].join(';\n')
    let url
    try{
      url=URL.createObjectURL(new Blob([workerText],{type:'text/javascript'}))
      const worker=preview.worker=new Worker(url)
      worker.onmessage=e=>{if(preview===prepared)preview.field=e.data}
      worker.onerror=()=>{if(preview===prepared)releasePreview()}
      worker.postMessage({source:preview.source,aspect:preview.aspect})
    }catch{releasePreview()}
    finally{if(url)URL.revokeObjectURL(url)}
  },240)
}
function setupTerrain(){
  if(!ridgeEngine){
    const ctx=new URLSearchParams(location.search).get('renderer')!=='soft'&&
      massif.getContext('webgl',{depth:true,antialias:true,alpha:true,premultipliedAlpha:false,preserveDrawingBuffer:true})
    if(ctx){
      try{ridgeEngine=rangeGL(ctx)}catch(e){
        console.warn('Using terrain fallback',e)
        const clone=massif.cloneNode()
        massif.replaceWith(clone);massif=clone
      }
    }
    if(!ridgeEngine)ridgeEngine=rangeSoftware(massif)
    massif.addEventListener('webglcontextlost',e=>e.preventDefault())
    massif.addEventListener('webglcontextrestored',()=>{ridgeEngine=relief=null;walk.frame=-1e4;run()})
  }
  const source=walk.source
  if(!relief||usedGesture!==source){
    const cached=ridgeEngine.gpu&&prepared&&prepared.source===source&&prepared.aspect===walk.aspect&&prepared.field
    releasePreview()
    relief=cached||terrainField(mountainSpine(source,walk.aspect),ridgeEngine.gpu?385:233)
    ridgeEngine.upload(relief)
    walk.track=waterTrack(relief,source)
    usedGesture=source
    walk.frame=-1e4
  }
  const scale=min(px,1.5,sqrt((ridgeEngine.gpu?1750000:528000)/(W*H)))
  const w=round(W*scale),h=round(H*scale)
  if(massif.width!==w||massif.height!==h){
    massif.width=w;massif.height=h;walk.frame=-1e4
  }
}
function ridgeStatus(){
  const on=inMountain()
  el.toggleAttribute('data-mountain',on)
  $('#lake').setAttribute('aria-label',on?'山中':'水面')
  glass.setAttribute('aria-label',free?'发呆中的山水':on?'山景':'水面')
  glass.setAttribute('aria-description',free?'轻点泛起涟漪，拖动留下短暂水痕。轻点天空或按退出键返回。':on?'左右拖动旋转，上下拖动改变高度，轻点天空发呆':river.description())
  glass.setAttribute('aria-keyshortcuts',free?'Enter Space Escape':on?'ArrowLeft ArrowRight ArrowUp ArrowDown Escape':'Enter ArrowDown')
}
function seekMountain(dest,historyChange=true,glide=true){
  if(free&&!inMountain()&&dest>0)return
  resetApproach()
  const before=walk.end>0
  walk.end=clamp(dest)
  const after=walk.end>0
  if(!before&&after){
    if(drag)endGesture()
    walk.bloom=false
    chooseOrigin()
    walk.source=path0||activeProject
    walk.aspect=pathAspect
    if(usedGesture!==walk.source)walk.frame=-1e4
    walk.depth=walk.shown
    walk.turn=walk.yaw=walk.angular=walk.lean=0
    walk.hover=false
    glass.toggleAttribute('data-trace',false)
    glass.toggleAttribute('data-sky',false)
  }
  if(!after){
    walk.hand=null
    walk.angular=walk.lean=0
    // On the return use the short arc, even after several turns.
    walk.turn=walk.yaw=walk.yaw-round(walk.yaw/tau)*tau
    glass.toggleAttribute('data-return',false)
  }
  const distance=abs(walk.depth-walk.end)
  const cross=abs(min(walk.depth,bankDepth)-min(walk.end,bankDepth))/bankDepth
  const reading=abs(clamp((walk.depth-bankDepth)/.66)-clamp((walk.end-bankDepth)/.66))
  const duration=.42+distance*.86+cross*(after?2.55:1.01)+reading*(after?1.45:.95)
  const settling=after&&dest>.84&&walk.depth<=bankDepth+.025&&walk.depth>.27
  walk.flight=glide&&distance>.003?{start:walk.depth,age:0,duration,settling}:null
  if(before!==after&&historyChange){
    if(after&&activeProject)recordProject(activeProject)
    else rememberView(viewHash(),!after)
  }
  if(!after&&activeProject)setReadingTitle(null)
  if(before!==after)ridgeStatus()
  run()
}
function orbitBy(delta){
  walk.angular=walk.lean=0
  walk.turn+=delta
  run()
}
function hideRelief(){
  if(!massif.hidden){massif.hidden=true;skyAt=-1e4}
  walk.cam=walk.sketch=null
  walk.shown=walk.mist=0
  walk.waterline=shore
  walk.sheet=1
  el.style.setProperty('--horizon',shore*100+'%')
}
function moveEye(dt){
  const direct=walk.hand?.moved
  if(walk.flight){
    const f=walk.flight
    f.age+=dt
    if(f.age>=f.duration){walk.flight=null;walk.depth=walk.end}
    else{
      const age=f.age/f.duration
      // Reading has a slow opening, followed by a short approach to the paper.
      const depth=f.settling?.5*age+.50*age**4:ease(age)
      walk.depth=lerp(f.start,walk.end,depth)
    }
  }else{
    const next=towards(walk.depth,walk.end,direct?22:6.7,dt)
    // A whole trackpad fling must still show the water lifting.
    const speed=direct?1.45:walk.depth<bankDepth&&next>walk.depth?.174:1.29
    walk.depth+=clamp(next-walk.depth,-dt*speed,dt*speed)
    if(abs(walk.depth-walk.end)<.0001)walk.depth=walk.end
  }
  if(!direct&&abs(walk.angular)>.001){
    walk.turn+=walk.angular*dt
    walk.angular*=exp(-dt*6.9)
  }
  if(abs(walk.turn)>PI*2&&!walk.hand&&walk.depth>=bankDepth){
    const cycle=round(walk.turn/tau)*tau
    walk.turn-=cycle;walk.yaw-=cycle
  }
  walk.yaw=towards(walk.yaw,walk.turn+walk.lean,direct?26:7.4,dt)
}
function stepMountain(dt,stamp){
  moveEye(dt)
  let d=walk.depth
  // The stroke can lift without changing route, camera or shoreline. The
  // first part of foldCamera is an overhead projection, pinned to the lake.
  if(!walk.end&&(!drag||drag.distance<5)&&
     (path0&&!free||walk.approach||walk.shown&&walk.source===path0)){
    if(walk.source!==path0){
      walk.source=path0;walk.aspect=pathAspect
      hideRelief();walk.frame=-1e4
    }
    const crest=walk.bloom?.336:walk.hover?.21:.085
    const seed=path0&&!free?bankDepth*crest*smooth(.12,1.64,T-walk.ready):0
    const target=max(seed*(1-smooth(.015,.44,river.state.gate)),walk.approach)
    d=max(d,towards(walk.shown,target,walk.hand?.moved?24:6.7,dt))
  }
  if(d<.0002){
    if(walk.shown||walk.cam)hideRelief()
    else if(!walk.shown)walk.waterline=shore
    return
  }
  if(massif.hidden||!relief||walk.frame<0||usedGesture!==walk.source)setupTerrain()
  const cam=foldCamera(d,walk.yaw,relief)
  const moving=abs(d-walk.drawn)>.000032||abs(walk.yaw-walk.angle)>.0002
  const refresh=ridgeEngine.gpu?(d<bankDepth*.25?120:71):330
  walk.shown=d;walk.waterline=cam.bank;walk.sheet=cam.sheet;walk.mist=cam.sky
  el.style.setProperty('--horizon',cam.bank*100+'%')
  massif.style.height=cam.sheet*100+'%'
  massif.hidden=false
  if(moving||stamp-walk.frame>=refresh||walk.frame<0||!walk.cam){
    ridgeEngine.draw(cam,weatherClock)
    walk.cam=cam
    walk.sketch=cam.u<.82?projectTrack(walk.track,cam):null
    walk.drawn=d;walk.angle=walk.yaw;walk.frame=stamp
    if(cam.bank<1&&(cam.u>.47||river.state.gate>.01)&&moving)skyAt=-1e4
  }
}
function crestPicture(){
  if(!walk.cam||!relief?.mapping||usedGesture!==walk.source)return null
  return {main:(walk.sketch||projectTrack(walk.track,walk.cam)).map(landscapePoint),fromRidge:true}
}
function partingWake(){
  const cam=walk.cam
  if(!cam||!walk.sketch||cam.u>=.82)return
  const appear=walk.source?.length?1:smooth(.014,.194,cam.u)
  paint.globalAlpha=appear*(1-smooth(.22,.765,cam.u))*(free?shoreAlpha:1)
  drawWake(walk.sketch.map(landscapePoint),{water:true,live:true})
  paint.globalAlpha=1
}
function onWake(e){
  if(drag||!path0)return false
  const alt=walk.source===path0&&walk.sketch?.map(landscapePoint)
  const line=path0
  const radius=e.pointerType==='touch'?25:15
  const x=e.clientX,y=e.clientY
  // Keep the full swept area clickable as the crest rises under a still
  // pointer. A small hysteresis prevents flickering at the boundary.
  const near=(a,b)=>{
    const dx=b[0]-a[0],dy=b[1]-a[1]
    const t=clamp(((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy||1))
    return (a[0]+t*dx-x)**2+(a[1]+t*dy-y)**2<(radius+(walk.hover?5:0))**2
  }
  let a=toDeck(line[0])
  for(let i=1;i<line.length;i++){
    const b=toDeck(line[i])
    if(near(a,b))return true
    if(alt&&(near(alt[i-1],alt[i])||near(b,alt[i])))return true
    a=b
  }
  return false
}
// Hit-test the rendered ridgeline, not a rectangle covering the sky.
function onRange(e){
  const x=clamp((e.clientX/W-.5-pan)/deckScale()+.5)
  const top=river.ridgeY(x*W)/(H*shore)
  const bank=surfaceY()
  return e.clientY<=bank&&e.clientY>=bank-(1-top)*H*shore*deckScale()
}
function hillPointerDown(e,dismissed=false,fromBank=false){
  const hit=!inMountain()&&!fromBank&&onWake(e)
  if(!inMountain()&&!fromBank&&e.clientY<=surfaceY()&&!hit&&!onRange(e))return true
  if(!inMountain()&&(fromBank||e.clientY>surfaceY())&&!hit){
    resetApproach()
    // A new stroke during the return takes precedence over the old one.
    if(walk.depth||walk.flight){
      walk.depth=0;walk.flight=null;walk.hover=false
      hideRelief()
    }
    return false
  }
  e.preventDefault()
  glass.setPointerCapture(e.pointerId)
  const lifting=walk.flight&&walk.flight.start<bankDepth&&walk.shown<bankDepth*.76
  const from=walk.end&&!lifting?max(.001,walk.shown):0
  walk.hand={id:e.pointerId,x:e.clientX,y:e.clientY,base:from,initial:walk.shown,dismissed,
    turn:walk.end?walk.yaw:0,moved:false,prev:e.clientX,when:eventTime(e),speed:0}
  walk.angular=0
  return true
}
function hillPointerMove(e){
  const h=walk.hand
  if(!h){
    if(inMountain()&&e.pointerType==='mouse'){
      const nearWater=walk.depth<=bankDepth+.03&&e.clientY>surfaceY()
      glass.toggleAttribute('data-return',nearWater)
      if(walk.depth>=bankDepth){
        // Small eye movement on hover, unconstrained orbit on drag.
        walk.lean=(.5-e.clientX/W)*.31
        run()
      }
    }else if(!walk.depth&&!drag){
      const touch=e.pointerType==='touch'
      walk.hover=!touch&&onWake(e)
      glass.toggleAttribute('data-trace',walk.hover)
    }
    return false
  }
  if(h.id!==e.pointerId)return false
  const dx=e.clientX-h.x,dy=h.y-e.clientY
  if(!h.moved&&Math.hypot(dx,dy)<6)return true
  const now=eventTime(e)
  const start=h.base||bankDepth
  if(!h.moved){
    h.moved=true
    walk.lean=0
    h.axis=abs(dx)>abs(dy)*1.7?'x':abs(dy)>abs(dx)*1.7?'y':'both'
  }
  // Until release the entire lift belongs to the hand. Pulling back
  // restores the original crest without creating a history entry.
  if(!walk.end){
    walk.approach=h.axis==='x'||dy<=0?0:clamp(h.initial+dy/(H*.98))
    run()
    return true
  }
  const gain=PI/max(215,W*.79)
  if(h.axis!=='y'){
    const speed=-(e.clientX-h.prev)*gain*1000/max(12,now-h.when)
    h.speed=lerp(h.speed,clamp(speed,-3.4,3.4),.41)
    h.prev=e.clientX;h.when=now
    walk.turn=h.turn-dx*gain
  }
  if(h.axis!=='x'&&h.base){
    const scale=H*(dy>0?1.10:.95)
    seekMountain(clamp(start+dy/scale,.001,1),true,false)
  }else if(!h.base&&dy>0&&h.axis!=='x'){
    seekMountain(clamp(h.initial+dy/(H*.98),.017,1),true,false)
  }
  run()
  return true
}
function hillPointerUp(e,cancel=false){
  const h=walk.hand
  if(!h||h.id!==e.pointerId)return false
  walk.hand=null
  if(h.moved&&!walk.end){
    const d=walk.approach
    resetApproach()
    if(!cancel&&d>=bankDepth*.5)seekMountain(d>=bankDepth*.9?max(d,bankDepth):d,true,false)
    else run()
    return true
  }
  if(cancel){if(walk.end&&walk.end<bankDepth)seekMountain(walk.end<bankDepth/2?0:bankDepth);return true}
  if(!h.moved){
    if(h.base&&e.clientY<H*.108){toggleStillness();return true}
    if(h.dismissed&&!entryProject)return true
    if(pane&&h.base&&!free&&e.clientY<=surfaceY()){openPage('');return true}
    if(!h.base){
      if(!inMountain())seekMountain(bankDepth)
    }
    else if(h.base<=bankDepth+.03&&e.clientY>surfaceY())seekMountain(0)
    return true
  }
  resolveReading()
  if(eventTime(e)-h.when<105)walk.angular=h.speed
  if(!walk.end)return true
  if(walk.end<bankDepth*.5)seekMountain(0)
  else if(walk.end<bankDepth&&walk.end>=bankDepth*.9)seekMountain(bankDepth)
  return true
}
let readStop
function resolveReading(){
  clearTimeout(readStop)
  if(!walk.end||walk.hand||walk.end<=bankDepth+.005||walk.end>=.608)return
  readStop=setTimeout(()=>{
    if(walk.hand||walk.flight||free||modal()||walk.end<=bankDepth||walk.end>=.608)return
    const up=walk.end>.432
    seekMountain(up?.61:bankDepth)
  },410)
}
function travelWheel(e){
  if(river.wheel(e))return true
  if((free?!inMountain():modal())||drift||drag||walk.hand||e.ctrlKey||e.metaKey||(e.target.closest('button,a')&&!e.target.closest('#imprint')))return false
  if(pane&&!inMountain()&&(e.target!==glass||(!path0&&selectedProject<0)))return false
  const k=e.deltaMode===1?19:e.deltaMode===2?H:1
  if(abs(e.deltaX)>abs(e.deltaY)){
    if(!inMountain())return false
    orbitBy(clamp(e.deltaX*k*.0034,-.33,.33))
    return true
  }
  const dy=e.deltaY*k
  if(abs(dy)<.01)return true
  if(!inMountain()){
    if(walk.flight)return false
    const step=clamp(dy/max(650,H*1.1),-.084,.084)
    // The first scroll only gathers a little relief; a single wheel tick
    // cannot launch a flight. Reverse motion undoes the same distance.
    const start=walk.approach||min(walk.shown,bankDepth*.36)
    walk.approach=clamp(start+step,0,walk.approach?1:bankDepth*.51)
    if(walk.approach>=bankDepth*.53)seekMountain(walk.approach,true,false)
    run()
  }else{
    const next=walk.end+clamp(dy/max(950,H*1.52),-.105,.105)
    if(next<bankDepth*.48)seekMountain(0)
    else seekMountain(next,true,false)
    resolveReading()
  }
  return true
}
function hillKey(e){
  if(free&&(!inMountain()||e.key==='Escape')||modal()||!(inMountain()||['ArrowDown','PageDown'].includes(e.key)))return false
  if(e.key==='ArrowLeft'||e.key==='ArrowRight')orbitBy(e.key==='ArrowLeft'?-.23:.23)
  else if(e.key==='ArrowDown'||e.key==='PageDown')seekMountain(climbs.find(n=>n>walk.end+.01)??1)
  else if(e.key==='ArrowUp'||e.key==='PageUp')seekMountain(climbs.filter(n=>n<walk.end-.01).at(-1)??0)
  else if(e.key==='Escape'||e.key==='Home')seekMountain(0)
  else if(e.key==='End')seekMountain(1)
  else return false
  e.preventDefault()
  return true
}
function initMountain(){
  glass.onpointerleave=()=>{
    if(!walk.hand){walk.hover=false;walk.lean=0;run()}
  }
  ridgeStatus()
}
