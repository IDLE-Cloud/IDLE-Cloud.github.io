// One gesture in water coordinates. Nothing is stored between visits.
function sample(pts,t){
  if(t<=0)return pts[0]
  let lo=0,hi=pts.length-1
  if(t>=pts[hi].t)return pts[hi]
  while(hi-lo>1){
    const i=(lo+hi)>>1
    if(pts[i].t<t)lo=i
    else hi=i
  }
  const a=pts[lo],b=pts[hi],k=clamp((t-a.t)/(b.t-a.t||.01))
  return {x:lerp(a.x,b.x,k),y:lerp(a.y,b.y,k),t}
}
function reducePath(pts,n=300){
  if(pts.length<=n)return pts.slice()
  return Array.from({length:n},(_,i)=>pts[round(i*(pts.length-1)/(n-1))])
}
// Keyboard alternative to drawing on the water.
function makeExample(){
  // Joined cubic strokes, with a slowing turn and a light exit.
  const spans=[
    [[.166,.65],[.295,.655],[.484,.246],[.575,.246]],
    [[.575,.246],[.675,.246],[.455,.696],[.42,.55]],
    [[.42,.55],[.396,.449],[.62,.395],[.826,.527]]
  ]
  const pts=[]
  for(let i=0;i<=216;i++){
    const t=i/216
    const phase=3*(t+.088*sin(tau*t)+.021*sin(PI*t))
    const k=clamp(floor(phase),0,2),u=clamp(phase-k),v=1-u
    const [a,b,c,d]=spans[k]
    const at=j=>v*v*v*a[j]+3*v*v*u*b[j]+3*v*u*u*c[j]+u*u*u*d[j]
    pts.push({x:at(0),y:at(1),t:t*2.46})
  }
  return pts
}
const paint=pen.getContext('2d')
let path0=null,drag=null
let pathAspect=1,power=0,travel=0,crest=-.45,boostAt=-100
function weather(value){
  if(value===power)return
  if(value===1)boostAt=weatherClock
  power=value
  const rain=$('#rain'),wave=$('#wave'),focus=document.activeElement
  rain.setAttribute('aria-pressed',String(!power))
  wave.setAttribute('aria-pressed',String(!!power))
  if(focus===rain||focus===wave)(power?rain:wave).focus({preventScroll:true})
  quietSince=weatherClock
  skyAt=-1000
  run()
}
function clearGesture(){
  resetApproach()
  drag=path0=null
  reflectionPath=null
  releasePreview()
  walk.hover=false
  glass.removeAttribute('data-trace')
  run()
}
function stir(a,b,weight=1){
  const length=Math.hypot((a.x-b.x)*pool.w,(a.y-b.y)*pool.h)
  const n=clamp(ceil(length*.44),1,49)
  const force=min(.36,.125+length*.053)*weight
  for(let i=1;i<=n;i++){
    const x=lerp(a.x,b.x,i/n),y=lerp(a.y,b.y,i/n)
    const variation=noise(x*91+T*.2,y*129)
    pool.drop(x,y,force*(.94+.75*variation),1.33+.37*variation)
  }
}
function finishGesture(points,aspect=W/wetHeight()){
  if(!points||points.length<2)return
  resetApproach()
  reflectionPath=null
  entryProject=null
  path0=reducePath(points)
  walk.ready=T
  walk.bloom=false
  pathAspect=aspect
  quietSince=weatherClock
  prepareMountain()
}
// A tap in open water clears the current mark. Tapping the wake itself
// is intercepted by the camera before a drawing gesture is started.
// Pointer events often stop during a pause. Treat that silent interval
// as a hold, instead of distributing a later movement over the whole gap.
function drawSample(points,p,t,ending=false){
  const prev=points.at(-1)
  p.t=max(.0001+prev.t,t)
  const delta=Math.hypot((prev.x-p.x)*W,(prev.y-p.y)*wetHeight())
  if(delta<1.1){
    if(ending&&p.t-prev.t>.045)points.push({...prev,t:p.t})
    return 0
  }
  if(p.t-prev.t>.095)points.push({...prev,t:p.t-.027})
  const a=points.at(-1)
  const count=clamp(ceil(delta/7),1,150)
  for(let i=1;i<=count;i++){
    const k=i/count
    points.push(i===count?p:{x:lerp(prev.x,p.x,k),y:lerp(prev.y,p.y,k),t:lerp(a.t,p.t,k)})
  }
  return delta
}
function eventTime(e){return e.timeStamp>0?e.timeStamp:performance.now()}
function moveGesture(p,ending=false,now=performance.now()){
  if(!drag)return
  const t=(now-drag.begin)/1000
  if(t>30||drag.points.length>5000){endGesture();return}
  const prev=drag.points.at(-1)
  const d=drawSample(drag.points,p,t,ending)
  if(d){stir(prev,p);drag.distance+=d}
}
function endGesture(released=false){
  if(!drag)return
  const old=drag
  drag=null
  if(old.distance>max(12,min(W,H)*.036)){
    finishGesture(old.points)
    walk.bloom=released
  }
  else if(released&&old.distance<5){
    if(pane)openPage('')
    else if(path0)clearGesture()
  }
  quietSince=weatherClock
}
function updateGesture(dt){
  weatherClock+=dt
  flow=towards(flow,power,power>flow?1.48:.84,dt)
  quietness=towards(quietness,!drag&&!drift&&weatherClock-quietSince>3.7&&flow<.065?1:0,.83,dt)
  travel+=dt*flow
  crest=flow>.01?((weatherClock-boostAt)*.235)%1.82-.14:-.4
}
// Idle strokes only disturb the surface. Keep a short, independent trail
// so touching the water never replaces the visitor's original ridge.
let drift=null
const ripples=[]
function rippleAt(p){
  p.t=T
  const trail={origin:p,points:[p],length:0,next:6}
  ripples.push(trail)
  if(ripples.length>8)ripples.shift()
  quietSince=weatherClock
  pool.drop(p.x,p.y,.65,1.9)
  run()
  return trail
}
function driftSample(e){
  if(e.clientY<=surfaceY()){
    drift.trail=null
    return
  }
  const p=toWater([e.clientX,e.clientY])
  const trail=drift.trail
  if(!trail||!ripples.includes(trail)){
    drift.trail=rippleAt(p)
    return
  }
  const points=trail.points,last=points.at(-1)
  const d=drawSample(points,p,T)
  if(!d)return
  // Small, uneven impulses break up the long parallel wave fronts of
  // fast swipes. Space them by distance, independent of event frequency.
  while(trail.next<trail.length+d){
    const u=(trail.next-trail.length)/d
    const x=lerp(last.x,p.x,u),y=lerp(last.y,p.y,u)
    const n=noise(x*91,y*129+T)
    pool.drop(x,y,(.22+.24*n)*(1+.46*flow),1.58+.48*n)
    trail.next+=clamp(W/1060,.75,1.6)*(10+7*n)
  }
  trail.length+=d
  if(points.length>512)points.splice(0,points.length-512)
  quietSince=weatherClock
  run()
}
function drawRipples(){
  paint.globalAlpha=1
  for(let i=ripples.length-1;i>=0;i--){
    const trail=ripples[i],pts=trail.points
    const age=T-pts.at(-1).t
    const life=trail.length<4?1.55:2.9
    if(age>=life){ripples.splice(i,1);continue}
    const fade=1-smooth(.1,1,age/life)
    const depth=trail.origin.y
    const u=clamp((T-trail.origin.t)/1.55)
    if(u<1){
      const [x,y]=onSurface(trail.origin)
      const r=(4+57*(1-(1-u)**1.9))*(.55+.63*depth)*clamp(W/920,.65,1.2)
      paint.strokeStyle=moonlight
      paint.lineWidth=.85
      for(const k of [1,.71]){
        paint.globalAlpha=(1-u)**1.65*fade*(k===1?.55:.32)*(trail.length<4?1:.52)
        paint.beginPath()
        paint.ellipse(x,y,r*k,r*k*(.15+.21*depth),0,.06,PI*.966)
        paint.stroke()
        paint.beginPath()
        paint.ellipse(x,y,r*k,r*k*(.15+.21*depth),0,PI*1.06,tau-.07)
        paint.stroke()
      }
      paint.globalAlpha=1
    }
    if(trail.length>=4){
      while(pts.length>2&&T-pts[1].t>life)pts.shift()
      const pixels=pts.map(p=>[...onSurface(p),p.t])
      drawWake(pixels,{water:true,live:true,weight:fade,life})
      if(drift?.trail===trail)wakeTip(pixels.at(-1),.84,fade)
    }
  }
}
// A light on the water and a ridge share exactly the same samples.
function marks(){
  paint.globalAlpha=1
  if(drag){
    drawWake(drag.points.map(toDeck),{water:true,live:true})
    wakeTip(toDeck(drag.points.at(-1)))
  }else if(path0){
    const pixels=walk.source===path0&&walk.sketch?walk.sketch.map(landscapePoint):path0.map(toDeck)
    drawWake(pixels,{water:true})
  }
}
