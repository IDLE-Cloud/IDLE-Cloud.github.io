// Same name on a personal page and in a shared byline. The reading follows
// the existing camera. It doesn't own the terrain, the history, or a timer.
const imprint=$('#imprint'), ink=$('#imprintContent'), vellum=$('#vellum')
const caption=$('#caption'), authorName=$('#authorName'), detailsBox=$('#particulars')
const sourcePage=byPath('/about/')
const portrait=sourcePage?.portrait
const bibliography=portrait?.works||[]
let skyPress=null, entryProject=null, angleSlot=0, currentSlot=-1
let readingAlpha=1,lastDepth=-1,lastKey=''
function toggleStillness(){
  rest(!free)
  if(free)hideInterface()
}
let sideViews=[]
function chooseOrigin(project=pane==='research'?(entryProject||work[selectedProject]||null):null){
  activeProject=project
  entryProject=null
  sideViews=projectViews(project)
  angleSlot=0
  currentSlot=-1;readingAlpha=1;lastDepth=-1
  anchorName=null
}
function changeFace(slot){
  const {paper,article}=sideViews[slot-1]||{}
  const project=!paper&&activeProject
  const wasDate=imprint.dataset.type==='project'
  const oldSpot=currentSlot>=0&&!wasDate&&!project&&!authorName.hidden?authorName.getBoundingClientRect():null
  const hadFocus=imprint.contains(document.activeElement)
  imprint.dataset.type=paper?'paper':project?'project':'person'
  caption.textContent=paper?.name||project?.name||sourcePage.title
  $('#venue').textContent=paper?.venue||project?.tag||''
  $('#leadNames').textContent=paper?.before||''
  $('#tailNames').textContent=paper?.after||''
  caption.setAttribute('aria-label',caption.textContent)
  if(project){
    authorName.textContent=(article?.date||project.updated).replaceAll('-','.')
    authorName.setAttribute('aria-label',authorName.textContent+' · 项目目录')
    projectText(project,article)
  }else{
    authorName.textContent=paper?paper.author:portrait.author
    authorName.setAttribute('aria-label',authorName.textContent+(paper?' · 个人介绍':''))
    detailsBox.innerHTML=(paper||portrait).lines.join('')
  }
  authorName.hidden=!authorName.textContent
  if(hadFocus&&!imprint.contains(document.activeElement))caption.focus({preventScroll:true})
  currentSlot=slot
  lastDepth=-1;lastKey=''
  anchorName=oldSpot
}
function pushIn(){
  if(free||modal())return
  walk.angular=0
  seekMountain(walk.end>.83?bankDepth:1)
}
function toAuthor(){
  if(imprint.dataset.type==='project')return openReading(byPath('/projects/'))
  if(!currentSlot)return pushIn()
  if(activeProject){
    // The name leads to the person, without replacing the ridge under them.
    activeProject=null
    sideViews=projectViews(null)
    setReadingTitle(null)
    if(location.protocol!=='file:')history.pushState(null,'','/'+viewHash())
  }
  const delta=walk.turn
  orbitBy(-delta+tau*round(delta/tau))
  if(walk.end<.84)seekMountain(1)
}
waterTarget(caption,pushIn)
waterTarget(authorName,toAuthor)
let anchorName=null
function placeByline(dt){
  const d=walk.depth
  if((!portrait&&!activeProject)||d<.265||free||modal()){
    if(!imprint.hidden){imprint.hidden=vellum.hidden=true;lastDepth=-1}
    return
  }
  // The angle belongs to the hand. The small view shift on hover never turns a page.
  const side=sin(walk.turn)
  // Only related views exist. An unlinked project stays readable at any angle.
  const next=side<0&&sideViews.length>1?2:1
  angleSlot=sideViews.length&&abs(side)>(angleSlot ? .487 : .61)?next:0
  if(currentSlot===-1)changeFace(angleSlot)
  if(angleSlot!==currentSlot){
    readingAlpha=max(0,readingAlpha-5.9*dt)
    if(readingAlpha<=.001)changeFace(angleSlot)
  }else if(readingAlpha<1)readingAlpha=min(1,readingAlpha+dt*4.3)
  const cross=1-ease(readingAlpha)
  const fade=smooth(.267,.308,d)
  const key=[W,H,currentSlot,cross,document.fonts.status].join('/')
  if(lastDepth===d&&lastKey===key)return
  lastDepth=d;lastKey=key
  imprint.hidden=vellum.hidden=false
  // At each resting distance an entire thought fits inside the fog.
  // The author remains visible while the neighbouring names change.
  const glimpse=smooth(.455,.595,d),open=smooth(.63,.843,d)
  const text=smooth(.505,.583,d),more=smooth(.705,.8,d)
  const pearl=smooth(.37,.598,d)
  const showNames=smooth(.39,.51,d)
  imprint.toggleAttribute('data-compact',d<.395)
  const fullHeight=ink.offsetHeight
  const first=detailsBox.firstElementChild
  const aboveFold=first?detailsBox.offsetTop+first.offsetTop+first.offsetHeight:fullHeight
  const tall=W/H<.86
  const foot=min(.686,walk.waterline*(tall ? .8 : .822))*H-(W<=600?23:24)
  const margin=max(28,H*.079)
  const mid=min(H*.642,H-aboveFold-margin)
  const top=min(H*(tall ? .495 : .536),max(17,H*.715-fullHeight*.52),max(9,H-fullHeight-margin))
  const start=lerp(lerp(foot,mid,glimpse),top,open)
  const edge=max(8,start-34)
  vellum.style.opacity=String(pearl)
  vellum.style.setProperty('--baseline',round(edge)+'px')
  imprint.style.transform='translate3d(-50%,'+round(start)+'px,0)'
  imprint.style.opacity=String(fade)
  ink.style.setProperty('--ink-in',String(1-cross))
  ink.style.setProperty('--rest-of-names',String(showNames*(1-cross)))
  if(anchorName&&!authorName.hidden){
    authorName.getAnimations?.().forEach(a=>a.cancel())
    const r=authorName.getBoundingClientRect()
    const dx=anchorName.left-r.left,dy=anchorName.top-r.top
    anchorName=null
    authorName.animate?.([{transform:'translate('+dx+'px,'+dy+'px)'},{transform:'none'}],
      {duration:360,easing:'cubic-bezier(.17,.71,.24,1)'})
  }
  imprint.inert=fade<.42
  caption.setAttribute('aria-expanded',String(text>.65))
  detailsBox.style.opacity=String(text*(1-cross))
  detailsBox.inert=text<.65
  for(const p of detailsBox.children){
    if(p===first)continue
    p.style.opacity=String(more)
    p.inert=more<.65
  }
  imprint.toggleAttribute('data-open',text>.53)
}
