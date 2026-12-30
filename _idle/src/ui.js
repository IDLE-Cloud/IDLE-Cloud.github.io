const listen=$('#listen')
function setLive(on){
  live=on
  const text=on?'关闭环境声':'开启环境声'
  listen.setAttribute('aria-label',text)
  listen.setAttribute('aria-pressed',String(on))
}
function stopAudio(){
  setLive(false)
  if(audio){
    audio.fade(0)
    clearTimeout(release)
    release=setTimeout(()=>{
      if(!live&&audio){audio.dispose();audio=null}
    },490)
  }
}
function message(text){
  $('#hint').textContent=text
  clearTimeout(message.id)
  message.id=setTimeout(()=>$('#hint').textContent='',2450)
}
listen.onclick=async()=>{
  if(live){stopAudio();return}
  try{
    clearTimeout(release)
    audio=audio||engine()
    audio.blend(flow)
    setLive(true)
    await audio.ac.resume()
    if(live)audio.fade(.45)
  }catch{
    stopAudio()
    message('无法播放环境声')
  }
}
let savedFocus=null,idleTimer
// Shore choice and viewpoint are independent. Opening a project never
// swaps the landscape, rebuilds the terrain or moves back to the lake.
function viewHash(name=pane,mountain=inMountain()){
  return (mountain?'#/mountain':'')+(name?(mountain?'/':'#/')+name:'')
}
function rememberView(hash,replace=false){
  const project=projectByPath.has(location.pathname)
  if(project&&inMountain())return
  if(!project&&location.hash===hash)return
  try{history[replace?'replaceState':'pushState'](null,'',(project?'/':location.pathname)+location.search+hash)}
  catch{location.hash=hash}
}
function layout(name){
  if(name===pane)return
  if(modal())closeNotes(true)
  if(pane==='research'&&selectedProject>=0)focusProject(-1)
  pane=name
  el.toggleAttribute('data-pane',!!pane)
  for(const page of $$('.page'))page.hidden=page.id!==pane
  for(const b of $$('[data-page]'))b.setAttribute('aria-expanded',String(b.dataset.page===pane))
  $('#reading').hidden=!pane
  if(name==='research')enterResearch()
  if(name==='life')enterLife()
  placeBank()
  run()
}
function openPage(name){
  if(free)rest(false)
  if(name&&name===pane)name=''
  rememberView(viewHash(name),!name)
  layout(name)
}
function restoreRoute(){
  if(!pool)return
  const item=byPath(location.pathname)
  if(!item&&modal())closeNotes(true)
  const project=projectByPath.get(location.pathname)||item&&projectByPath.get(history.state?.projectUrl)
  if(project){
    showProject(project,true)
    if(!item)return
  }
  const hash=item?(history.state?.from??'#/'+item.side):location.hash
  const [first,second]=hash.slice(2).split('/')
  if(free&&first==='idle')return
  if(free)rest(false)
  const high=first==='mountain',name=high?second:first
  layout(['research','life'].includes(name)?name:'')
  if(!project&&high&&inMountain()&&activeProject){
    chooseOrigin(null)
    walk.source=path0
    walk.frame=-1e4
  }
  if(!project&&high!==inMountain())seekMountain(high?bankDepth:0,false)
  if(first==='idle')rest(true)
  if(item){
    let paper=''
    if(location.hash.startsWith('#paper-'))try{paper=decodeURIComponent(location.hash.slice(7))}catch{}
    readInPlace(item,paper,history.state?.offset)
  }
}
function hideInterface(){
  clearTimeout(idleTimer)
  el.setAttribute('data-silent','')
  run()
}
function wakeInterface(e){
  // The centre stays quiet when the visitor plays with the water.
  const pointer=e?.type?.startsWith('pointer')
  const touch=pointer&&e.pointerType!=='mouse'
  if(pointer&&(drift||drag||walk.hand))return
  const bottom=pointer&&e.clientY>=H-max(112,H*.19)
  if(free&&pointer&&!touch&&!bottom&&e.clientY>max(104,H*.18))return
  el.toggleAttribute('data-away',!touch&&!bottom&&e?.type!=='keydown')
  el.removeAttribute('data-silent')
  clearTimeout(idleTimer)
  idleTimer=setTimeout(hideInterface,free?2600:4400)
}

function rest(on){
  if(on===free)return
  if(on){
    savedFocus=document.activeElement
    savedFocus?.blur()
    drag=null
    resetApproach()
  }
  lastHover=drift=walk.hand=null
  walk.hover=false
  ripples.length=0
  for(const attr of ['data-trace','data-sky','data-return'])glass.removeAttribute(attr)
  nearShore=0
  free=on
  el.toggleAttribute('data-rest',on)
  ridgeStatus()
  $('#exitRest').hidden=!on
  $('#reading').hidden=on||!pane
  el.toggleAttribute('data-pane',!!pane&&!on)
  $('#lake').inert=modal()&&!on
  wakeInterface()
  if(!on){
    if(savedFocus?.isConnected)savedFocus.focus({preventScroll:true})
    if(location.hash==='#/idle'){
      try{history.replaceState(null,'',location.pathname+location.search)}
      catch{location.hash=''}
    }
  }
  lastTime=0
  run()
}
$('#backWater').onclick=()=>modal()?closeNotes():openPage('')
$('#rest').onclick=()=>rest(true)
$('#exitRest').onclick=()=>rest(false)
// A reflection can be tapped, or it can be the origin of a stroke.
// Transfer capture to the lake on motion and ignore the synthetic click.
function waterTarget(btn,activate){
  let start=null,moved=false
  btn.onpointerdown=e=>{
    if(e.button!==0||!e.isPrimary||free||modal())return
    // Give a raised trace priority even where it crosses the shore.
    if(btn.dataset.page&&!inMountain()&&onWake(e)){
      moved=true;start=null
      beginSurface(e)
      return
    }
    start=e;moved=false
    btn.setPointerCapture(e.pointerId)
  }
  btn.onpointermove=e=>{
    if(!start||start.pointerId!==e.pointerId||Math.hypot(e.clientX-start.clientX,e.clientY-start.clientY)<7)return
    moved=true
    beginSurface(start,true)
    start=null
    glass.onpointermove(e)
  }
  btn.onpointerup=e=>{
    if(start&&Math.hypot(e.clientX-start.clientX,e.clientY-start.clientY)>=7)moved=true
    start=null
  }
  btn.onlostpointercapture=()=>{start=null}
  btn.onpointercancel=()=>{start=null;moved=true}
  btn.onclick=e=>{
    if((e?.detail&&moved)||drag||walk.hand||drift||free||modal())return
    activate(e)
  }
}
for(const btn of $$('[data-page]')){
  const place=btn.dataset.page
  const side=place==='life'?-1:1
  btn.onpointerenter=btn.onfocus=()=>{nearShore=side;run()}
  btn.onpointerleave=btn.onblur=()=>{if(nearShore===side)nearShore=0;run()}
  waterTarget(btn,e=>{
    if(e?.detail)dropScreen([e.clientX,max(surfaceY()+6,e.clientY)],.72)
    openPage(place)
  })
}
addEventListener('popstate',restoreRoute)
addEventListener('hashchange',restoreRoute)
for(const key of ['keydown','pointermove','pointerdown'])addEventListener(key,wakeInterface,{passive:true})
