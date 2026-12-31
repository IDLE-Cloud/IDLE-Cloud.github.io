// The two sections share the shoreline and the visitor's current gesture.
const catalog=/*WORK*/[]
const projectByPath=new Map(catalog.map(p=>[p.url,p]))
const work=catalog.filter(p=>p.featured)
let nearShore=0,glance=0,shoreAlpha=1,oldBank=-1,hoveredWork=-1
let facing=0,push=0,pan=0,selectedProject=-1
let previousW=0,previousH=0
const stackedBank=()=>W<=700&&!(W>=510&&H<=530)
// A breeze runs across the open side of the lake. Both renderers use
// this amount, and the flat water has no markers at all.
const shoreWind=()=>glance*shoreAlpha*(1-.86*max(0,Math.sign(glance)*facing))
// Leave headroom above a ridge. A project should never push the summit
// out of view just because its reflection is near the edge of the lake.
const bankGain=()=>1-.83*smooth(.38,.63,walk.waterline)
const deckScale=()=>1+max((abs(facing)*.16+push*.06)*bankGain(),2*abs(pan))
// The terrain is a child of the panned landscape. The trace is painted
// above it, so apply the same transform to all its screen coordinates.
function landscapePoint([x,y]){
  const s=deckScale(),bank=walk.waterline*H
  return [W*(.5+pan)+(x-W*.5)*s,bank+rise()+(y-bank)*s]
}
function toDeck(p){
  return landscapePoint(toScreen(p))
}
const surfaceY=()=>H*(walk.waterline||shore)+rise()
function toWater([x,y]){
  const zoom=deckScale(),bank=walk.waterline||shore
  return {x:clamp((x/W-.5-pan)/zoom+.5,.002,.998),
    y:clamp((y-surfaceY())/(zoom*max(1,H*(1-bank))),.001,.999)}
}
function onSurface({x,y}){
  const bank=walk.waterline||shore
  return landscapePoint([x*W,(bank+(1-bank)*y)*H])
}
function dropScreen(pt,force=1){
  if(!pt||!pool)return
  const u=toWater(pt)
  pool.drop(u.x,u.y,force,1.74)
}
function rise(){return (facing>0?-.031*facing:-shore*.106*facing)*H*(1-smooth(.39,.78,walk.waterline))}
function cameraStep(dt){
  const wanted=pane==='research'?1:pane==='life'?-1:0
  const zoom=selectedProject>=0&&wanted===1?1:0
  const parallax=zoom?((work.length-1)*.5-selectedProject)*.022:0
  const slide=(-.063*wanted+parallax)*bankGain()
  const room=H-surfaceY()
  const lit=free||modal()?0:min(1-smooth(.79,.94,walk.waterline),smooth(70,102,room))
  const target=free||modal()||drag||walk.hand||el.getAttribute('data-silent')!=null?0:nearShore
  const priorGlance=glance
  glance=towards(glance,target,6,dt)
  const priorAlpha=shoreAlpha
  shoreAlpha=towards(shoreAlpha,lit,5,dt)
  const prior=facing,oldPush=push,oldPan=pan
  if(!drag&&!drift){
    facing=towards(facing,wanted,3.35,dt)
    push=towards(push,zoom,3.9,dt)
    pan=towards(pan,slide,3.1,dt)
  }
  const resize=W!==previousW||H!==previousH
  if(resize){previousW=W;previousH=H}
  const reframe=resize||oldPan!==pan||prior!==facing||push!==oldPush||oldBank!==walk.waterline||shoreAlpha!==priorAlpha
  if(reframe||priorGlance!==glance){
    const wind=shoreWind()
    el.style.setProperty('--west',String(max(0,-wind)))
    el.style.setProperty('--east',String(max(0,wind)))
  }
  if(reframe){
    oldBank=walk.waterline
    el.style.setProperty('--shore-y',surfaceY()+'px')
    const scale=deckScale()
    $('#land').style.transform=`translate(${pan*W}px,${rise()}px) scale(${scale})`
    const amber=max(0,-facing),ice=max(0,facing)
    $('#land').style.filter=`sepia(${amber*.43}) saturate(${1+amber*.31+ice*.22}) hue-rotate(${-amber*17}deg) brightness(${1-amber*.16-ice*.07})`
    $('#dusk').style.opacity=amber
    $('#blue').style.opacity=ice
    el.toggleAttribute('data-deep',lit<.12&&!modal())
    placeBank()
  }
}
function enterResearch(){
  selectedProject=hoveredWork=-1
  const bank=$('#bank')
  bank.replaceChildren()
  for(const [i,p] of work.entries()){
    const b=document.createElement('button')
    b.dataset.n=i
    b.setAttribute('aria-label',p.name)
    b.setAttribute('aria-description',p.purpose)
    b.setAttribute('aria-pressed',String(i===selectedProject))
    b.onpointerenter=b.onfocus=()=>{hoveredWork=i;run()}
    b.onpointerleave=b.onblur=()=>{hoveredWork=-1;run()}
    waterTarget(b,()=>focusProject(i===selectedProject?-1:i))
    bank.append(b)
  }
  const info=document.createElement('div')
  info.className='detail'
  info.hidden=true
  bank.append(info)
  placeBank()
}
function focusProject(i){
  resetApproach()
  entryProject=null
  selectedProject=i
  for(const b of $$('#bank button'))b.setAttribute('aria-pressed',String(Number(b.dataset.n)===i))
  const info=$('#bank .detail')
  info.replaceChildren();info.hidden=i<0
  if(i>=0){
    const p=work[i]
    river.handOver(p)
    const name=document.createElement('a'),tag=document.createElement('small'),when=document.createElement('time'),link=document.createElement('a')
    name.textContent=p.name
    name.className='project-reading'
    name.href=p.url
    tag.textContent=p.purpose
    when.textContent=p.updated.replaceAll('-','.')
    when.dateTime=p.updated
    link.href='https://github.com/IDLE-Cloud/'+encodeURIComponent(p.name)
    link.rel='noopener';link.target='_blank'
    link.innerHTML='<svg aria-hidden="true"><use href="#external"/></svg>'
    link.setAttribute('aria-label',p.name+' GitHub')
    info.append(name,tag,when,link)
    dropScreen(bankPoint(i),1.31)
    prepareMountain()
  }
  placeBank()
  run()
}
// The near banks taper out at the valley in the middle. Leave that
// channel to the mountain and keep both banks within reach while panning.
function shoreWidth(side){
  const edge=landscapePoint([W*(side<0?.384:.641),H*walk.waterline])[0]
  return clamp(side<0?edge:W-edge,.26*W,.415*W)
}
function shorePoint(side){
  const half=shoreWidth(side)/2
  return [side<0?half:W-half,surfaceY()]
}
function fanPoint(side,i,count,x,y){
  const [ox,oy]=shorePoint(side)
  const f=count>1?i/(count-1):.5
  const delay=side>0?f:1-f
  const u=smooth(.16*delay,.9+.1*delay,side*facing)
  const start=ox+(f-.5)*shoreWidth(side)*.72
  return [lerp(start,x,u),lerp(oy+5,y,u)+sin(u*PI)*(9+9*f)]
}
function bankPoint(i){
  const fx=stackedBank()?[.14,.41,.61,.853]:[.152,.37,.604,.836]
  const fy=stackedBank()?[.63,1.25,.45,1.36]:[.89,.42,1.16,.69]
  const room=max(0,H-surfaceY())
  // In a shallow strip of water, leave the corners clear for weather
  // and sound. Space the reflections below the two shoreline targets.
  const inset=clamp(.06+63/W,.12,.27)*(1-smooth(155,225,room))
  const position=work.length===4?fx[i]:(work.length===1 ? .5 : .2+.6*i/(work.length-1))
  const x=W*clamp(position+(pan+.063)*.28,max(.12,inset),min(.88,1-inset))
  const dy=clamp(room*.159,47,86)*fy[i]+18
  const y=surfaceY()+max(i===0||i===work.length-1?68:55,dy)
  return fanPoint(1,i,work.length,x,min(H-23,y))
}
function momentPoint(i){
  const columns=min(moments.length,max(1,floor(W*.82/55)))
  const row=floor(i/columns)
  const count=min(columns,moments.length-row*columns)
  const x=W*(.09+.82*((i%columns)+.5)/count)
  const y=surfaceY()+63+9*sin(i*1.67)+row*51
  return fanPoint(-1,i,moments.length,x,y)
}
function alignTarget(b,[x,y]){
  b.style.left=x+'px'
  b.style.top=y+'px'
}
function placeBank(){
  for(const b of $$('[data-page]')){
    const side=b.dataset.page==='life'?-1:1
    alignTarget(b,shorePoint(side))
    b.style.width=shoreWidth(side)+'px'
  }
  if(pane==='research'){
    const bank=$('#bank')
    bank.inert=facing<.68
    for(const b of $$('#bank button'))alignTarget(b,bankPoint(+b.dataset.n))
    const detail=$('#bank .detail')
    if(selectedProject>=0&&detail){
      const [x,y]=bankPoint(selectedProject)
      const half=detail.getBoundingClientRect().width/2+12
      detail.style.left=clamp(x,half,W-half)+'px'
      const base=W<1050?max(...work.map((_,i)=>bankPoint(i)[1])):y
      const below=base+149<H||surfaceY()<140
      detail.style.top=(below?base+12:max(54,surfaceY()-81))+'px'
    }
  }
  if(pane==='life'){
    $('#moments').inert=facing>-.68
    for(const b of $$('#moments button'))alignTarget(b,momentPoint(+b.dataset.n))
  }
}
// These ripples only exist inside an open section. Refraction breaks
// the rim into short reflections that shift as the water moves.
const impacts=[]
function traceRain([x,y],amount,phase,active,amber){
  if(amount<.012||y>H)return
  const scale=clamp(W/1024,.78,1.24)*(active?1.2:1)
  const t=weatherClock
  const clock=t*(.268+.041*cos(phase*1.78))+phase*.572
  const period=floor(clock*3)
  if(!free&&!drag&&amount>.8&&impacts[phase]!==period){
    impacts[phase]=period
    dropScreen([x,y],active?.58:.27)
  }
  const p=toWater([x,y])
  const sx=pool.w/(W*deckScale()),sy=pool.h/(max(1,H*(1-walk.waterline))*deckScale())
  for(let i=0;i<3;i++){
    const u=(clock+i/3)%1
    const a=amount*smooth(0,.16,u)*(1-smooth(.3,.93,u))
    if(a<.02)continue
    const radius=(4+30*(1-(1-u)**1.49))*scale
    const minor=radius*(.192+.018*sin(phase+t*.48))
    const dark=[],bright=[],broken=[]
    const count=clamp(round(radius*3.1),32,106)
    let lastX,lastY
    for(let j=0;j<=count;j++){
      const theta=tau*j/count,dy=sin(theta)
      const dx=radius*cos(theta),dz=minor*dy
      const column=clamp(round(p.x*pool.w+dx*sx),0,pool.w-1)
      const row=clamp(round(p.y*pool.h+dz*sy),0,pool.h-1)
      const wave=clamp(pool.a[row*pool.w+column],-1,1)
      const n=noise((x+dx)*.095-t*.52,(y+dz)*.29+t*.61)
      const fleck=noise((x+dx)*.24+t*.39,(y+dz)*.38-t*.81)
      const xx=x+dx+1.5*sin(phase+u*3)+n*.86
      const yy=y+dz+u*1.7+scale*((n+.39*fleck)*(1.29+1.95*flow)+wave*.9)
      const k=abs(dy)*.68+n*.75+fleck*.95
      if(j&&k>.14){
        dark.push(lastX,lastY+.97,xx,yy+.97)
        const rim=k>.56?bright:broken
        rim.push(lastX,lastY,xx,yy)
      }
      lastX=xx;lastY=yy
    }
    function arc(list,hue,width,opacity){
      paint.lineWidth=width*scale
      paint.strokeStyle=hue
      paint.globalAlpha=a*opacity
      paint.beginPath()
      for(let j=0;j<list.length;j+=4){
        if(!j||list[j]!==list[j-2]||list[j+1]!==list[j-1])paint.moveTo(list[j],list[j+1])
        paint.lineTo(list[j+2],list[j+3])
      }
      paint.stroke()
    }
    arc(dark,'#102431',1.5,.39)
    arc(broken,'#d0e3ea',.86,active?.64:.36)
    arc(bright,amber?'#ffe2ae':'#eaf8fa',.99,active?.98:.84)
  }
}
function drawShore(){
  if(shoreAlpha<.008||abs(facing)<.05)return
  const study=smooth(.05,.76,facing)*shoreAlpha
  const life=smooth(.05,.76,-facing)*shoreAlpha
  paint.save();paint.lineCap='round'
  if(study)for(let i=0;i<work.length;i++){
    const selected=pane==='research'&&selectedProject===i
    const active=selected||pane==='research'&&hoveredWork===i
    traceRain(bankPoint(i),study,i,active,selected)
  }
  if(life)for(let i=0;i<moments.length;i++)traceRain(momentPoint(i),life,i,false,true)
  paint.restore()
}
function drawDeck(){
  if(walk.depth||walk.end||walk.approach)partingWake()
  else if(!drag&&abs(facing)>.001)drawReflection()
  else if(!river.filament())marks()
  drawShore()
}
function advancePlace(dir){
  if(pane==='research'){
    const index=selectedProject+dir
    focusProject(index<0||index>=work.length?-1:index)
  }else if(pane==='life'){
    if(moments.length)showNote(clamp(chosen+dir,0,moments.length-1))
  }else openPage(dir>0?'research':'life')
}
function initDeck(){
  addEventListener('wheel',travelWheel,{passive:false})
}
