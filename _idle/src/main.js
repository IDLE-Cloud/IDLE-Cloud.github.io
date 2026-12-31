let pool,renderer,skybox,mist
const skyContext=air.getContext('2d',{alpha:false})
const glass=$('#pool')
let lastTime=0,skyAt=-1000,frameId=0,resizeId
let mirror=null
function background(){
  if(walk.mist<1){paintSky(skyContext,air.width,air.height);river.scenery()}
  if(!walk.cam||walk.cam.u<=.47||massif.hidden)return air
  // Keep the unblended sky behind the approaching mountains. Only the
  // reflection needs a composite of the two overlapping canvases.
  if(!mirror||mirror.width!==air.width||mirror.height!==air.height)mirror=layer(air.width,air.height)
  const ctx=mirror.getContext('2d',{alpha:false})
  if(walk.mist<1)ctx.drawImage(air,0,0)
  ctx.globalAlpha=smooth(.47,.746,walk.cam.u)
  ctx.drawImage(massif,0,0,massif.width,massif.height*walk.waterline/walk.sheet,0,0,air.width,air.height)
  ctx.globalAlpha=1
  return mirror
}
function measure(){
  // An embedded or background page may have no viewport until its first layout.
  if(innerWidth<2||innerHeight<2)return
  const first=!pool
  W=innerWidth;H=innerHeight;px=min(devicePixelRatio||1,2)
  shore=clamp(.335+(.98-W/H)*.036,.29,.36)
  el.style.setProperty('--horizon',shore*100+'%')
  const cell=clamp(W/440,1.6,5)
  const w=round(W/cell),h=round(wetHeight()/cell)
  pool=new Pool(w,h)
  walk.waterline=shore;walk.frame=-1e4
  skybox=makeMap()
  mist=mist||makeMist()
  mistField=mistField||makeVapour()
  makeRain()
  air.width=skybox.width;air.height=skybox.height
  pen.width=round(W*px);pen.height=round(H*px)
  river.prepare();scripture.prepare()
  walk.waterline=shore
  renderer.size(background(),pool)
  pool.advance(.042,0)
  renderer.draw(pool,crest,travel)
  run()
  if(first){
    initDeck()
    initMountain()
    restoreRoute()
    wakeInterface()
    prepareMountain()
  }
}
// Distance controls both the apparent falling speed and the ellipse
// of the impact. A few close drops also disturb the reflection field.
let rainField=[]
function makeRain(){
  const rng=randomSource(17229)
  const count=clamp(W*H/960,425,1850)
  rainField=[]
  for(let n=0;n<count;n++){
    const z=rng()**1.56
    const ground=.012+.976*z
    const speed=(.43+.78*z)*(.82+.37*rng())
    const duration=(1+z*.47)/speed
    rainField.push({x:rng(),ground,offset:rng()*duration,duration,speed,
      streak:.45+.85*rng(),shine:.52+.56*rng(),last:-1})
  }
}
function falling(){
  const bank=walk.waterline||shore
  const room=river.state.rain*(1-flow)**1.4*(1-.54*abs(facing)*shoreAlpha)*(1-smooth(.12,.72,walk.shown))
  if(walk.depth>.002){
    paint.globalAlpha=(1-walk.mist)*walk.mist*.69
    paint.drawImage(mistField,0,-.18*H,W,H*1.3)
    paint.globalAlpha=1
  }
  if(room<.02)return
  const time=weatherClock
  const reach=clamp(W/1270,.68,1.08)
  const wind=.178+sin(time*.38)*.038
  const size=clamp(H/760,.75,1.22)
  paint.strokeStyle='#e2f3f6'
  // Near-surface drifting vapour softens the waterline independently of
  // the banks behind the trees. The tide clears this thin foreground layer.
  paint.globalAlpha=room*.41
  paint.drawImage(mistField,W*(-.44+.31*sin(time*.052+1)),H*bank+rise()-.048*H,1.8*W,.125*H)
  paint.globalAlpha=room*.2
  paint.drawImage(mist,W*(-.31-.27*cos(time*.071)),H*bank+rise()-.024*H,1.75*W,.14*H)
  paint.lineCap='round'
  for(let i=0;i<rainField.length;i++){
    const d=rainField[i],z=d.ground
    const age=(time+d.offset)%d.duration
    const period=floor((time+d.offset)/d.duration)
    const sx=((d.x+.733*period)%1)*W
    const y0=H*(bank+z*(1-bank))
    const x=sx+(d.duration-age)*H*d.speed*wind
    const y=y0-(d.duration-age)*H*d.speed
    if(y>-5){
      const len=(6+z*18)*size*d.streak
      const opacity=(.088+.122*z)*(1-.63*smooth(.86,1,y/H))
      paint.lineWidth=.52+z*.49
      paint.globalAlpha=room*d.shine*opacity*(.93+.07*sin(x*.071+time))
      const left=x>W?x-W:x
      paint.beginPath()
      paint.moveTo(left+wind*len,y-len)
      paint.lineTo(left,y)
      paint.stroke()
    }
    if(bank>.985||i%5||age>1.2)continue
    const u=age/(.69+.5*z)
    if(u>1)continue
    const spot=((d.x+.733*(period-1)+1)%1)*W
    const rx=(3.5+23*z)*reach*(1-(1-u)**2.45)*d.shine
    const ry=rx*(.139+.192*z)
    paint.lineWidth=.56+.42*z
    paint.globalAlpha=room*(1-u)**1.55*(.23+.36*z)*d.shine*(1-.73*smooth(.86,1,y0/H))
    paint.strokeStyle='#e4f3f5'
    paint.beginPath()
    paint.ellipse(spot,y0,rx,ry,0,.09,PI*.94)
    paint.stroke();paint.beginPath()
    paint.ellipse(spot,y0,rx,ry,0,PI*1.05,PI*1.94)
    paint.stroke()
    if(z>.29&&u>.18){
      paint.globalAlpha*=.52
      paint.beginPath();paint.ellipse(spot,y0,rx*.72,ry*.74,0,0,tau);paint.stroke()
    }
    if(d.last!==period){
      d.last=period
      if(age<.09&&i%20===0)dropScreen([spot,y0],room*(.12+.3*z))
    }
  }
  paint.globalAlpha=1
}
function tick(now){
  frameId=0
  if(document.hidden){lastTime=0;return}
  const rate=walk.depth>0?1000/(movingMountain()||drift?42:18):hardware?1000/(drag||drift||nearShore||flow>.07?60:32):1000/28
  if(now-lastTime<rate-.8&&lastTime){run();return}
  let dt=clamp((now-(lastTime||now-16))/1000,.002,.078)
  lastTime=now
  T+=dt
  updateGesture(dt)
  river.advance(dt)
  stepMountain(dt,now)
  cameraStep(dt)
  placeByline(dt)
  if(walk.waterline<1&&now-skyAt>(river.state.gate>.00001?(hardware?32:36):hardware?135:320)){
    renderer.reflect(background())
    skyAt=now
  }
  if(walk.waterline<1){pool.advance(dt,flow);renderer.draw(pool,crest,travel)}
  paint.setTransform(px,0,0,px,0,0)
  paint.clearRect(0,0,W,H)
  falling()
  river.drizzle()
  if(free){
    if(!walk.end&&walk.cam&&path0)partingWake()
    drawShore()
    drawRipples()
  }
  else {drawDeck();river.sparks()}
  scripture.render(dt)
  if(live)audio?.blend(flow)
  run()
}
function run(){
  if(pool&&!frameId&&!document.hidden)frameId=requestAnimationFrame(tick)
}
$('#rain').onclick=()=>weather(0)
$('#wave').onclick=()=>weather(1)
glass.onpointerdown=e=>beginSurface(e)
function beginSurface(e,fromBank=false){
  if(e.button!==0||!e.isPrimary||(!free&&modal()))return
  e.preventDefault()
  if(document.activeElement?.matches('button,a'))document.activeElement.blur()
  if(!fromBank&&river.down(e))return
  if(free){
    if(inMountain()&&e.clientY<=surfaceY()){hillPointerDown(e);return}
    hideInterface()
    glass.setPointerCapture(e.pointerId)
    drift={id:e.pointerId,trail:null}
    driftSample(e)
    return
  }
  const dismissed=pane==='research'&&selectedProject>=0
  if(dismissed){
    // Remember the bank that brought us here, even when the project title folds away.
    const source=!inMountain()&&(onRange(e)||onWake(e))?work[selectedProject]:null
    focusProject(-1)
    entryProject=source
  }
  if(hillPointerDown(e,dismissed,fromBank))return
  const p=toWater([e.clientX,e.clientY])
  p.t=0
  glass.setPointerCapture(e.pointerId)
  drag={id:e.pointerId,points:[p],begin:eventTime(e),distance:0,dismissed}
  pool.drop(p.x,p.y,1.26,1.9)
  quietSince=weatherClock
  run()
}
let lastHover=null
glass.onpointermove=e=>{
  if(river.move(e))return
  if(drift?.id===e.pointerId||drag?.id===e.pointerId){
    const batch=e.getCoalescedEvents?.()
    for(const p of batch?.length?batch:[e]){
      if(drift)driftSample(p)
      else moveGesture(toWater([p.clientX,p.clientY]),false,eventTime(p))
    }
    run()
    return
  }
  const above=e.clientY<surfaceY()
  if(!free||walk.hand||inMountain()&&above){
    if(hillPointerMove(e))return
  }
  if(!free){
    if(walk.depth||walk.end)return
    glass.toggleAttribute('data-sky',above&&onRange(e))
    if(above)prepareMountain()
  }
  if(e.pointerType!=='mouse'||above){lastHover=null;return}
  const m=toWater([e.clientX,e.clientY])
  if(lastHover&&T-lastHover.time<.14){
    const d=Math.hypot((m.x-lastHover.x)*W,(m.y-lastHover.y)*H)
    if(d>1&&d<120)stir(lastHover,m,.139)
  }
  lastHover={...m,time:T}
  quietSince=weatherClock
}
glass.onpointerup=e=>{
  if(river.up(e))return
  if(drift?.id===e.pointerId){
    driftSample(e)
    const tap=!drift.trail||drift.trail.length<4
    drift=null
    if(tap&&e.pointerType!=='mouse')wakeInterface(e)
    run()
    return
  }
  if(hillPointerUp(e))return
  if(drag&&drag.id===e.pointerId){
    moveGesture(toWater([e.clientX,e.clientY]),true,eventTime(e))
    if(drag)endGesture(!drag.dismissed||drag.distance>5)
    run()
  }
}
glass.onlostpointercapture=glass.onpointercancel=e=>{
  if(river.up(e,true))return
  if(drift?.id===e.pointerId){drift=null;run();return}
  if(!hillPointerUp(e,true)&&drag?.id===e.pointerId)endGesture()
}
function keyboardTrace(){
  if(free||modal()||drag)return
  if(walk.end)seekMountain(0)
  else if(path0)seekMountain(bankDepth)
  else {finishGesture(makeExample(),2);run()}
}
glass.onkeydown=e=>{
  if(!e.metaKey&&!e.ctrlKey&&!e.altKey&&river.key(e)){e.preventDefault();return}
  if(e.repeat||(e.key!=='Enter'&&e.key!==' '))return
  e.preventDefault()
  if(free&&e.key==='Enter')rippleAt({x:.5,y:.58})
  else if(e.key===' ')rest(!free)
  else keyboardTrace()
}
window.addEventListener('keydown',e=>{
  if(e.altKey||e.metaKey||e.ctrlKey||e.defaultPrevented||e.isComposing)return
  if(modal()){
    if(e.key==='Escape')closeNotes()
    return
  }
  if(river.key(e)){e.preventDefault();return}
  if(hillKey(e))return
  if(e.key==='Enter'&&!e.repeat&&e.target===document.body)keyboardTrace()
  if(!free&&$('#notes').hidden&&!e.target.closest('[role=button]')){
    const dir=e.key==='ArrowLeft'?-1:e.key==='ArrowRight'?1:0
    if(dir){e.preventDefault();advancePlace(dir);return}
  }
  if(e.key==='Escape'){
    if(free)rest(false)
    else if(pane==='research'&&selectedProject>=0)focusProject(-1)
    else if(pane)openPage('')
    else{clearGesture();run()}
  }else if(e.key===' '&&!e.target.closest('button,a,[role=button]')){
    e.preventDefault()
    if(!e.repeat)rest(!free)
  }
})
window.addEventListener('resize',()=>{clearTimeout(resizeId);resizeId=setTimeout(measure,120)})
document.addEventListener('visibilitychange',()=>{
  if(!document.hidden){lastTime=0;if(!pool)measure();else run()}
  else if(live)stopAudio()
})
window.addEventListener('pagehide',stopAudio)
sea.addEventListener('webglcontextlost',ev=>{ev.preventDefault();cancelAnimationFrame(frameId);frameId=0})
sea.addEventListener('webglcontextrestored',()=>{renderer=surface();measure()})
renderer=surface()
measure()
