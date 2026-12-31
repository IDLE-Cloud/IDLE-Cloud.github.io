// A single reading surface shares the active canvas and the current viewpoint.
const readings=/*READINGS*/[]
const moments=readings.filter(item=>item.slug).slice(0,4)
const readingMap=new Map(readings.map(r=>[r.url,r]))
const byPath=url=>readingMap.get(url)
let chosen=-1,sourceFocus=null,currentReading=null
const modal=()=>!$('#notes').hidden
function enterLife(){
  chosen=-1
  const bank=$('#moments')
  bank.replaceChildren()
  bank.hidden=!moments.length
  for(const [i,entry] of moments.entries()){
    const b=document.createElement('button')
    b.dataset.n=i
    b.setAttribute('aria-label',entry.title)
    waterTarget(b,()=>showNote(i))
    bank.append(b)
  }
  placeBank()
}
function setReadingTitle(item){
  $('title').textContent=item?(item.title||item.name)+' · Idle':'Idle'
  $('link[rel="canonical"]').setAttribute('href','https://idlecloud.me'+(item?.url||'/'))
}
let readingRequest=null
const readingCache=new Map()
async function loadBody(item,request,show){
  try{
    const response=await fetch(item.asset,{signal:request.signal,mode:'same-origin',redirect:'error'})
    if(!response.ok)throw Error('Missing reading')
    const {body}=await response.json()
    if(typeof body!=='string')throw Error('Invalid reading')
    if(request!==readingRequest||request.signal.aborted)return
    if(readingCache.size>=6)readingCache.delete(readingCache.keys().next().value)
    readingCache.set(item.asset,body)
    show(body)
  }catch{
    if(request!==readingRequest||request.signal.aborted)return
    $('#notes').removeAttribute('aria-busy')
    const retry=document.createElement('a')
    retry.href=item.url
    retry.textContent='重新载入'
    retry.onclick=e=>{e.preventDefault();readInPlace(item)}
    $('#leaf').append(retry)
  }
}
function readInPlace(item,paper='',scroll=0){
  if(!modal())sourceFocus=document.activeElement
  resetApproach()
  $('#lake').inert=true
  $('#reading').hidden=false
  el.removeAttribute('data-deep')
  const box=$('#notes'),leaf=$('#leaf')
  readingRequest?.abort()
  readingRequest=null
  currentReading=item
  box.dataset.side=item.side
  box.toggleAttribute('data-directory',item.url==='/projects/'||item.url==='/blog/')
  box.hidden=false
  box.focus({preventScroll:true})
  setReadingTitle(item)
  function show(body){
    // Only markup rendered by our Markdown build, never visitor input.
    leaf.innerHTML=body
    if(!box.hasAttribute('data-directory'))scripture.open()
    else scripture.reset()
    box.removeAttribute('aria-busy')
    box.scrollTop=scroll
    if(item.url==='/projects/'&&activeProject&&!scroll){
      const here=$$('#leaf .archive a').find(a=>a.getAttribute('href')===activeProject.url)
      if(here){
        here.setAttribute('aria-current','true')
        here.scrollIntoView({block:'nearest'})
      }
    }
    if(paper){
      const row=$$('#leaf details').find(d=>d.dataset.paper===paper)
      if(row){row.open=true;row.scrollIntoView({block:'nearest'})}
    }
    run()
  }
  const cached=item.body??readingCache.get(item.asset)
  if(cached!=null)show(cached)
  else{
    const title=document.createElement('h1')
    title.id='readingTitle';title.textContent=item.title
    leaf.replaceChildren(title)
    box.setAttribute('aria-busy','true')
    readingRequest=new AbortController()
    loadBody(item,readingRequest,show)
  }
  run()
}
function rememberScroll(){
  if(modal()&&location.protocol!=='file:')history.replaceState({...history.state,offset:$('#notes').scrollTop},'')
}
function openReading(item,paper=''){
  if(!item||free)return
  const wasOpen=modal()
  if(location.protocol!=='file:'){
    const state=history.state
    const from=state?.from??viewHash()
    // Keep the scroll position for Back, and one way out of a long reading session.
    rememberScroll()
    const depth=wasOpen?(state?.depth?state.depth+1:0):1
    history.pushState({from,depth,projectUrl:inMountain()?activeProject?.url:null},'',item.url+(paper?'#paper-'+encodeURIComponent(paper):''))
  }
  readInPlace(item,paper)
}
function showNote(i){
  chosen=i
  openReading(moments[i])
}
function closeNotes(fromHistory=false,immediate=false){
  if(!modal())return
  if(!fromHistory&&!immediate&&scripture.reverse())return
  scripture.reset()
  $('#reading').removeAttribute('data-rolled')
  if(!fromHistory&&history.state?.depth){history.go(-history.state.depth);return}
  if(!fromHistory&&location.protocol!=='file:'){
    history.replaceState(null,'',(inMountain()&&activeProject?.url)||'/'+viewHash())
  }
  readingRequest?.abort()
  readingRequest=null
  $('#notes').removeAttribute('aria-busy')
  $('#lake').inert=false
  $('#notes').hidden=true
  $('#reading').hidden=!pane
  $('#leaf').replaceChildren()
  currentReading=null
  setReadingTitle(inMountain()&&activeProject?activeProject:null)
  const target=sourceFocus?.isConnected&&sourceFocus!==document.body?sourceFocus:
    pane==='life'?$('#moments').children[chosen]:null
  sourceFocus=null
  wakeInterface()
  const focus=target||$('#pool')
  focus.focus({preventScroll:true})
  ridgeStatus()
  run()
}
$('#notes').onclick=e=>{
  if(e.target===$('#notes')&&!window.getSelection()?.toString())closeNotes()
}
document.addEventListener('click',e=>{
  if(e.defaultPrevented||e.button!==0||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return
  const link=e.target.closest('a[href]')
  if(!link||link.target||link.hasAttribute('download'))return
  const href=link.getAttribute('href')
  const [path,fragment='']=href.split('#')
  const normalized=path.endsWith('/')?path:path+'/'
  const project=projectByPath.get(normalized)
  if(project){
    e.preventDefault()
    showProject(project)
    return
  }
  const item=byPath(normalized)
  if(!item)return
  e.preventDefault()
  let paper=''
  if(fragment.startsWith('paper-'))try{paper=decodeURIComponent(fragment.slice(6))}catch{}
  openReading(item,paper)
})
$('#notes').addEventListener('scroll',()=>{
 scripture.scroll()
 $('#reading').toggleAttribute('data-rolled',$('#notes').scrollTop>25)
},{passive:true})
