// One time-indexed stroke, viewed in two coordinates. Length uses the
// original canvas metric. Turning uses a fixed arc-length neighbourhood,
// so running the same curve at a different pace cannot invent a corner.
const samplesCount=240
function readStroke(points,aspect){
  const last=points.at(-1),duration=max(.00001,last.t)
  const lengths=[],geometry=[]
  let length=0,previous=null,rest=null
  for(const p of points){
    const q={x:p.x*aspect,y:p.y}
    const d=previous?Math.hypot(q.x-previous.x,q.y-previous.y):0
    length+=d
    const prev=lengths.at(-1)
    if(prev&&d<.00002&&p.t-prev.t>.13&&p.t-prev.t>(rest?.duration||0)){
      rest={at:(p.t+prev.t)/2/duration,duration:p.t-prev.t}
    }
    lengths.push({x:length,y:0,t:p.t})
    if(!geometry.length||d>0)geometry.push({...q,t:length})
    previous=q
  }
  const travelled=f=>sample(lengths,clamp(f)*duration).x
  const clock=lengths.map(p=>({t:p.x,x:p.t/duration,y:0}))
  const timeAt=s=>s<=0?0:s>=1?1:sample(clock,s*length).x
  // Pointer coordinates can be rounded to CSS pixels. A narrow tube
  // about the end-to-end chord is straight only if it doesn't double back.
  const start=geometry[0],end=geometry.at(-1)
  const dx=end.x-start.x,dy=end.y-start.y,chord=Math.hypot(dx,dy)
  const tolerance=max(.0028,.0055*length)
  const straight=length<1e-10||(chord>=.981*length&&geometry.every(p=>
    abs((p.x-start.x)*dy-(p.y-start.y)*dx)<=tolerance*chord))
  const radius=min(.17,max(.033,.022/duration))
  const angleAt=s=>{
    if(straight)return 0
    const p=sample(geometry,s)
    const a=sample(geometry,max(0,s-.042*length)),b=sample(geometry,min(length,s+.042*length))
    const ux=p.x-a.x,uy=p.y-a.y,vx=b.x-p.x,vy=b.y-p.y
    if(Math.hypot(ux,uy)*Math.hypot(vx,vy)<1e-13)return 0
    return Math.atan2(abs(ux*vy-uy*vx),ux*vx+uy*vy)*180/PI
  }
  function observation(f){
    const lo=max(0,f-radius),hi=min(1,f+radius),s=travelled(f)
    const pace=(travelled(hi)-travelled(lo))/(max(hi-lo,.0001)*duration)
    const turn=angleAt(s)
    return {f,s:s/(length||1),pace,turn}
  }
  const table=Array.from({length:samplesCount+1},(_,i)=>observation(i/samplesCount))
  // Include every vertex when locating a turn, even in a very fast sweep.
  // The extrema of a moving distance window occur at its breakpoints.
  const knots=points.flatMap(p=>[p.t/duration,clamp(p.t/duration-radius),clamp(p.t/duration+radius)])
  const queries=table.concat(knots.map(observation))
  const maxTurn=queries.reduce((a,b)=>a.turn>=b.turn?a:b)
  const fastest=queries.reduce((a,b)=>a.pace>=b.pace?a:b)
  const smoothTurn=maxTurn.turn<1
  const uniform=length<1e-10||queries.every(p=>abs(p.pace*duration-length)<length*.025)
  table.push(maxTurn,fastest)
  table.sort((a,b)=>a.f-b.f)
  return {duration,length,table,maxTurn,fastest,rest,smoothTurn,uniform,observation,timeAt}
}

// Distance and time leave different reflections on the same water.
// Nothing advances along the line, even while the light itself shimmers.
let reflectionPath=null
function reflectStroke(points,aspect){
  if(!points)return null
  const reading=readStroke(points,aspect)
  const n=144
  const samples=Array.from({length:n},(_,i)=>{
    const u=(i+.5)/n
    const at=reading.timeAt(u)
    return {
      geometry:sample(points,at*reading.duration),
      time:sample(points,u*reading.duration),
      turn:smooth(3,84,reading.observation(at).turn)
    }
  })
  return {points,samples}
}
// Both readings ride the projected crest. Blend between two instants
// along its arc, so each gleam follows the line even round a sharp bend.
function projectedSample(pixels,t){
  let a=0,b=path0.length-1
  while(b-a>1){
    const j=(a+b)>>1
    if(path0[j].t<t)a=j
    else b=j
  }
  const k=clamp((t-path0[a].t)/(path0[b].t-path0[a].t||1))
  return [lerp(pixels[a][0],pixels[b][0],k),lerp(pixels[a][1],pixels[b][1],k)]
}
function drawReflection(){
  if(!path0||modal())return
  if(reflectionPath?.points!==path0)reflectionPath=reflectStroke(path0,pathAspect)
  const pixels=walk.source===path0&&walk.sketch?walk.sketch.map(landscapePoint):path0.map(toDeck)
  const u=abs(facing),sunset=clamp((1-facing)*.5)
  const warm='rgb('+round(lerp(205,255,sunset))+','+round(lerp(239,220,sunset))+','+round(lerp(255,157,sunset))+')'
  paint.save()
  paint.globalAlpha=lerp(1,lerp(.52,.26,sunset),u)
  drawWake(pixels,{color:warm,water:true})
  paint.strokeStyle=warm
  const t=weatherClock
  const k=clamp(W/1060,.73,1.35)
  for(const [i,p] of reflectionPath.samples.entries()){
    const [x,y]=projectedSample(pixels,lerp(p.geometry.t,p.time.t,sunset))
    const phase=i*74.71
    const shine=.5+.5*sin(t*(.81+.25*cos(phase))+phase)
    const intensity=lerp(.15+.78*p.turn,.52,sunset)
    const length=k*(.5+shine*3.1)*lerp(.63+p.turn,1.34,sunset)
    const spread=lerp(2.6,7,sunset)*k
    const sx=x+spread*sin(phase*2.81+t*.46)
    const sy=y+spread*.72*cos(phase*1.19+t*.62)
    paint.globalAlpha=u*intensity*(.28+.7*shine)
    paint.lineWidth=k*(.62+shine*.72)
    paint.beginPath();paint.moveTo(sx-length,sy);paint.lineTo(sx+length,sy);paint.stroke()
  }
  paint.restore()
}
