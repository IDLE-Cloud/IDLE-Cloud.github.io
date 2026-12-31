// Offline checks. Exercise the bundled UI and water model with in-memory
// storage and a small canvas stand-in; the browser remains untouched.
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import vm from 'node:vm'
const read = file => readFileSync(new URL(file,import.meta.url),'utf8')
import {readContent,scriptData,readingPages} from './content.mjs'
import {indexPages} from './build.mjs'
import {fileURLToPath} from 'node:url'
const page=read('dist/index.html')
const content=readContent(fileURLToPath(new URL('content/',import.meta.url)))
const {posts:articles}=content
const projects=content.projects.filter(p=>p.featured)
const pages=indexPages(content)
const full=readingPages(content)
for(const row of pages.filter(r=>r.asset)){
  assert.match(row.asset,/^\/read\/[a-f0-9]{24}\.json$/)
  assert.equal(JSON.parse(read('dist'+row.asset)).body,full.find(p=>p.url===row.url).body)
  assert(!row.body)
}
const newest=pages.filter(p=>p.slug).slice(0,4)
const code=page.match(/<script>([\s\S]*?)<\/script>/)[1]
for(const module of ['core','mist','surface','current','audio','ui','life','reading','wake','terrain','fold','mountain','projects','byline','river','scripture','main']){
  const source=read('src/'+module+'.js').replace('/*READINGS*/[]',()=>scriptData(pages))
  assert(code.includes(source),'Rebuild '+module)
}
for(const part of read('src/along.js').split('/*WORK*/[]'))assert(code.includes(part),'Rebuild along')
assert(page.includes(read('src/style.css')) && !/<(img|iframe|video)\b/.test(page.split('<script>')[0]))
assert(projects.length<=4)
const markup=page.split('<script>')[0]
assert.equal(new Set([...markup.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1])).size,[...markup.matchAll(/\bid="([^"]+)"/g)].length)
for(const p of projects)assert(code.includes(p.name))
const runtime=code.replace('const readings='+scriptData(pages),'const readings=[]')
assert.equal(runtime.match(/\bfetch\(/g)?.length,1)
assert(runtime.includes("fetch(item.asset,{signal:request.signal,mode:'same-origin',redirect:'error'})"))
assert(!/idle-cloud\.github\.io|学术主页|location\.(assign|replace)\(/i.test(page))
// UI labels belong in the accessibility tree only. Include hidden panes and
// hover titles: they cannot be checked just by inspecting the first frame.
const body=page.split('<body>')[1].split('<script>')[0]
for(const [,tag,attrs,html] of body.matchAll(/<(button|a)\b([^>]*)>([\s\S]*?)<\/\1>/g)){
  assert.match(attrs,/aria-label="[^"]+"/)
  assert.equal(html.replace(/<[^>]+>/g,'').trim(),'', `Text entry in ${tag} ${attrs}`)
}
assert(!/\btitle=|placeholder=/.test(body))
assert(!/#(moon|atom|book)"|id="(moon|atom|book)"/.test(body))
assert(!/\.title\s*=|drawPortals|#passage|#researchTip|#lifeTip/.test(runtime))
// Only the reading transition can paint type. Keep fixed labels and
// text prompts off the landscape, including the bridge and its reflection.
const lettering=read('src/scripture.js')
assert(!/\.fillText\s*\(/.test(runtime.replace(lettering,'')))
assert.deepEqual([...lettering.matchAll(/\.fillText\s*\(([^,]+)/g)].map(m=>m[1]),
  ['char','strokes[(j+rank*2)%strokes.length]','g.letter'])
assert(!/入山|回看|细看|在水面划一笔/.test(body+read('src/mountain.js')+read('src/ui.js')))
assert.equal(body.match(/<main[\s\S]*?<\/main>/)[0].replace(/<[^>]+>/g,'').trim(),'')
assert.equal(body.match(/<header[\s\S]*?<\/header>/)[0].replace(/<[^>]+>/g,'').trim(),'')

// No visitor-side editor, transport UI or access to the author's drafts.
assert(!/<(input|output|form|textarea|audio|video)\b|role="slider"/.test(body))
assert(!/\b(memoryBar|lifeListen|timeBar|elapsed|saveStroke|replay|readEntry|newEntry|revisit|runTrial|trial|compare|views|scrub|export)\b/.test(body))
assert(!/localStorage|sessionStorage|\.download\s*=|createElement\(['"](?:input|form|textarea|output)['"]\)/.test(runtime))
// Let the text return to the landscape before testing the previous route.
function finishReading(run){
  run('for(let i=0;i<20;i++)scripture.render(.07)')
}
let clock=0
function visit(search='',matches=false,hiddenStart=false,bundle=code){
  const attrs = new Map()
  const context2d={
    save(){},restore(){},fillRect(){},fillText(){},drawImage(){},putImageData(){},clearRect(){},setTransform(){},moveTo(){},lineTo(){},
    beginPath(){},arc(){},stroke(){},setLineDash(){},fill(){},ellipse(){},
    createImageData(w,h){return {data:new Uint8ClampedArray(4*w*h)}},
    getImageData(x,y,w,h){return this.createImageData(w,h)},
    translate(){},rotate(){},scale(){},quadraticCurveTo(){},bezierCurveTo(){},closePath(){},clip(){},
    createLinearGradient:()=>({addColorStop(){}}),createRadialGradient:()=>({addColorStop(){}})
  }
  function element(){
    return {
      dataset:{},attrs:{},style:{setProperty(k,v){this[k]=String(v)},removeProperty(k){delete this[k]}},children:[],textContent:'',value:'',scrollTop:0,
      offsetTop:0,offsetHeight:18,contains(){return false},
      getAttribute(k){return this.attrs[k]},hasAttribute(k){return k in this.attrs},
      setAttribute(k,v){this.attrs[k]=String(v)},
      removeAttribute(k){delete this.attrs[k]},
      toggleAttribute(k,v){if(v)this.attrs[k]='';else delete this.attrs[k]},
      getContext:k=>k==='2d'?context2d:null,
      addEventListener(){},getAnimations:()=>[],getBoundingClientRect:()=>({top:0,width:80}),
      append(...children){for(const child of children)this.children.push(child)},
      replaceChildren(...children){this.children=[...children]},
      blur(){},focus(){},setPointerCapture(){},matches:()=>false
    }
  }
  const get=k=>{
    if(!attrs.has(k))attrs.set(k,element())
    return attrs.get(k)
  }
  get('#notes').hidden=true
  const menu=['life','research'].map(page=>Object.assign(get('nav-'+page),{dataset:{page}}))
  const doc={createTreeWalker:()=>({nextNode:()=>null}),createRange:()=>({}),fonts:{status:'loaded',addEventListener(){}},activeElement:element(),documentElement:element(),createElement:element,createElementNS:element,
    addEventListener(){},querySelector:k=>k==='#bank .detail'?get('#bank').children.at(-1):get(k),querySelectorAll:k=>k==='[data-page]'?menu:k==='#bank button'?get('#bank').children.slice(0,-1):k==='#moments button'?get('#moments').children:[]}
  let frame
  const nextFrame=stamp=>{
    const cb=frame
    frame=null
    cb?.(stamp)
    return !!frame
  }
  const location={search,pathname:'/',hash:'',protocol:'https:'}
  const stack=[{url:'/'+search,state:null}]
  let position=0
  function applyLocation(){
    const url=new URL(stack[position].url,'https://idlecloud.me')
    Object.assign(location,{search:url.search,pathname:url.pathname,hash:url.hash})
  }
  const history={
    get state(){return stack[position].state},
    pushState(state,_,url){stack.splice(++position,Infinity,{state,url});applyLocation()},
    replaceState(state,_,url=stack[position].url){stack[position]={state,url};applyLocation()},
    go(n){
      assert(stack[position+n],'History navigation outside the site')
      position+=n
      applyLocation()
      evaluate('restoreRoute()')
    }
  }
  const sandbox=vm.createContext({
    document:doc,NodeFilter:{SHOW_TEXT:4},Path2D:class {},window:element(),performance:{now:()=>clock},matchMedia:()=>({matches,addEventListener(){}}),
    location,history,AbortController,fetch:async asset=>{
      assert(pages.some(p=>p.asset===asset))
      return {ok:true,json:async()=>JSON.parse(read('dist'+asset))}
    },
    innerWidth:hiddenStart?0:140,innerHeight:hiddenStart?0:112,devicePixelRatio:1,URLSearchParams,
    requestAnimationFrame:cb=>{frame=cb;return 1},addEventListener(){},clearTimeout(){},setTimeout(){},
    get localStorage(){throw Error('Visitor UI touched local storage')}
  })
  const evaluate=s=>vm.runInContext(s,sandbox)
  evaluate(bundle)
  return {attrs,context2d,get,doc,evaluate,nextFrame}
}

{
  // Start at the east bank and make sure a willow press leaves
  // the reading panes closed and the same pool survives the round trip.
  const {evaluate:run,nextFrame}=visit('?bank=spring')
  assert(nextFrame(100))
  assert.equal(run("el.dataset.bank"),'spring')
  const hit=run(`(()=>{
    const [x,y]=river.archPoint(1.08)
    const k=(river.archPoint(1)[0]-river.archPoint(0)[0])/400
    const hand={pointerId:7,clientX:x+18*k,clientY:y-48*k}
    river.down(hand)
    const hit=river.state.grab?.hit
    river.advance(.06)
    river.up(hand)
    return hit
  })()`)
  assert.equal(hit,'sprig')
  assert(nextFrame(170))
  assert(run('!river.state.grab&&!river.state.view&&!free&&!inMountain()'))
  const originalPool=run('pool')
  for(const bank of ['dusk','rain']){
    run('river.step(1);for(let i=0;i<59;i++)river.advance(.075)')
    assert.equal(run('el.dataset.bank'),bank)
    assert.equal(run('pool'),originalPool)
  }
  assert(run('river.state.gate===0&&river.state.rain===1'))
}
{
  // Exercise the reading history even when the owner hasn't published any articles.
  // These placeholders exist only in this in-memory test.
  const fixtures=readingPages({...content,posts:Array.from({length:6},(_,i)=>({
    title:'T'+i,slug:'p'+i,date:'2026-01-01',url:'/blog/p'+i+'/',html:'<p>'+i+'</p>'
  }))})
  const {evaluate:run,get}=visit('',false,false,code.replace('const readings='+scriptData(pages),()=> 'const readings='+scriptData(fixtures)))
  const pool=run('pool')
  run("openPage('life');showNote(0)")
  assert.equal(run('location.pathname'),'/blog/p0/')
  assert.equal(get('#notes').hidden,false)
  run("openReading(byPath('/blog/'))")
  get('#notes').scrollTop=96
  run("openReading(byPath('/blog/p5/'))")
  assert.equal(get('title').textContent,'T5 · Idle')
  assert.equal(run('location.pathname'),'/blog/p5/')
  run('history.go(-1)')
  assert.equal(get('#notes').scrollTop,96)
  assert.equal(run('location.pathname'),'/blog/')
  run('history.go(1);closeNotes()')
  finishReading(run)
  assert.equal(run('location.hash'),'#/life')
  assert.equal(run('pool'),pool)
  assert.equal(get('#notes').hidden,true)
  run("history.replaceState(null,'','/blog/p5/');restoreRoute()")
  assert.equal(get('title').textContent,'T5 · Idle')
  run('closeNotes()')
  finishReading(run)
  assert.equal(run('location.hash'),'#/life')
  assert.equal(run('pool'),pool)
}
{
  const v=visit('',false,true)
  assert(v.evaluate('!pool'))
  assert.equal(v.nextFrame(5),false)
  v.evaluate('innerWidth=140;innerHeight=112;measure()')
  assert(v.evaluate('pool && Number.isFinite(shore)'))
  assert(v.nextFrame(100))
}
// Enter a real project directly and via a stroke. Scene changes must never
// replace a user's ridge, or attach the profile's paper to an unrelated work.
if(content.projects.length){
  const {evaluate:run,get}=visit()
  run("history.replaceState(null,'',catalog[0].url);restoreRoute();placeByline(.07)")
  assert(run("walk.depth===1&&walk.source===catalog[0]&&activeProject===catalog[0]"))
  assert.equal(get('#caption').textContent,content.projects[0].name)
  run("seekMountain(0);walk.depth=0;walk.flight=null;finishGesture(makeExample())")
  const stroke=run('path0')
  for(const p of content.projects.slice(0,6)){
    run('showProject(projectByPath.get('+JSON.stringify(p.url)+'));walk.depth=1;placeByline(.07)')
    assert.equal(run('location.pathname'),p.url)
    assert.equal(get('#caption').textContent,p.name)
    assert.equal(run('walk.source'),stroke)
    assert.equal(run('path0'),stroke)
    if(!p.posts.length&&!p.papers.length){
      run('orbitBy(1.3);for(let i=0;i<15;i++)placeByline(.08)')
      assert.equal(run('currentSlot'),0)
      assert.equal(get('#caption').textContent,p.name)
    }
  }
  run('seekMountain(0)')
  assert.equal(run('location.pathname'),'/')
  assert.equal(run('path0'),stroke)
}
// Start at the published address as well as the original preview. Advance
// only the frames the page actually requested. Calling tick() unconditionally
// would miss a landscape that stopped updating after the first paint.
for(const [query,reduce] of [['',true],['',false],['?motion=1&v=banks',true],['?motion=0',false]]){
  const {evaluate:readScene,nextFrame,get,context2d}=visit(query,reduce)
  const label=JSON.stringify({query,reduce})
  let pixels,drop
  context2d.putImageData=image=>{pixels=image.data.slice()}
  context2d.moveTo=(x,y)=>{drop=[x,y]}
  const scheduled=nextFrame(100)
  assert.equal(scheduled,true,'First frame scheduling '+label)
  const initial=pixels,streak=drop
  for(let t=150;t<=400;t+=50)nextFrame(t)
  assert.notDeepEqual(drop,streak,'Rain must move '+label)
  assert(pixels.some((x,i)=>x!==initial[i]),'Water must move '+label)
  assert(readScene('weatherClock===T&&T>0'),'Full speed '+label)
  const water=get('#pool')
  const field=readScene('pool.b.slice()')
  water.onpointermove({...event(29,71),pointerType:'mouse'})
  water.onpointermove({...event(53,77),pointerType:'mouse'})
  assert(readScene('pool.b').some((x,i)=>x!==field[i]),'Mouse moves the water '+label)
  get('#wave').onclick()
  for(let t=450;t<=900;t+=50)nextFrame(t)
  const crest=readScene('crest')
  nextFrame(950)
  assert(readScene('travel>0')&&readScene('crest')!==crest,'Tide must advance '+label)
  water.onpointerdown(event(20,71))
  water.onpointermove(event(51,61))
  water.onpointerup(event(110,90))
  for(let t=1000;t<=1550;t+=50)nextFrame(t)
  const start=readScene('walk.shown')
  for(let t=1600;t<=3050;t+=50)nextFrame(t)
  assert(start>0&&readScene('walk.shown')>start&&readScene('!walk.end&&!walk.depth'),'Ridge must grow in place '+label)
  readScene('seekMountain(bankDepth)')
  assert(readScene('walk.flight&&walk.depth<bankDepth'),'Camera glide '+label)
  const depth=readScene('walk.depth')
  assert(nextFrame(3100)&&readScene('walk.depth')>depth&&readScene('walk.depth<bankDepth'),'Progressive travel '+label)
}
assert(!/prefers-reduced-motion|stillScene|reduceCamera|[.]get\(['"]motion['"]\)/.test(markup+runtime))
const {attrs,context2d,get,doc,evaluate}=visit()
const near=(x,y,eps=1e-8)=>assert(Math.abs(x-y)<eps, x+' differs from '+y)
const agree=(p,q)=>{near(p.x,q.x);near(p.y,q.y)}
const {sample,makeExample,Pool,reflectStroke}=evaluate('({sample,makeExample,Pool,reflectStroke})')
const advanceFrames=count=>evaluate(`for(let i=0;i<${count};i++){T+=.076;stepMountain(.076,T*1000);cameraStep(.076)}`)
const curve=makeExample()
for(const p of curve)agree(sample(curve,p.t),p)
const readStroke=evaluate('readStroke')
const paused=[{x:.1,y:.25,t:0},{x:.5,y:.25,t:.1},{x:.5,y:.25,t:.6},{x:.5,y:.65,t:1}]
const a=readStroke(paused,1)
near(a.rest.duration,.5)
near(a.observation(.4).pace,0)
near(a.maxTurn.turn,90)
near(a.observation(.4).s,.5)
near(a.timeAt(.75),.8)
const b=readStroke([paused[0],{...paused[1],t:.5},paused[3]],1)
near(b.maxTurn.turn,90)
assert(b.uniform)
near(a.observation(.1).turn,b.observation(.5).turn)
const noisy=Array.from({length:15},(_,i)=>({x:Math.round(72+214*i/14)/375,y:Math.round(40+131*i/14)/523,t:i*.015}))
assert(readStroke(noisy,375/523).smoothTurn)
const reversed=readStroke([{x:0,y:.3,t:0},{x:.8,y:.3,t:.4},{x:.1,y:.3,t:1}],1)
near(reversed.maxTurn.turn,180)
const sampled=readStroke(curve,2)
const uniformPath=curve.map(p=>({...p,t:sampled.observation(p.t/sampled.duration).s*sampled.duration}))
const recast=readStroke(uniformPath,2)
assert(recast.uniform)
for(let k=0;k<=200;k++){
  const f=k/200,origin=sampled.observation(f),retimed=recast.observation(origin.s)
  near(sampled.timeAt(origin.s),f,1e-6)
  near(origin.turn,retimed.turn,1e-6)
  agree(sample(curve,f*sampled.duration),sample(uniformPath,origin.s*sampled.duration))
}
assert(!page.includes('id="blend"')&&!page.includes('id="currentStrength"'))
const pool=new Pool(63,48)
pool.drop(.5,.5,1.2,1.9);pool.advance(.04,0)
const size=()=>pool.a.reduce((a,b)=>Math.max(a,Math.abs(b)),0)
assert(size()>.3)
for(let i=0;i<240;i++)pool.advance(1/45,1)
assert(size()<.001)
function step(seconds){
  for(let i=0;i<seconds*50;i++)evaluate('T+=.02; updateGesture(.02);cameraStep(.02);if(pane&&!free)drawDeck();else if(!free)marks()')
}
function event(x,y){return {pointerId:8,clientX:x,clientY:y,button:0,isPrimary:true,preventDefault(){}}}
const poolInput=get('#pool')
poolInput.onpointerdown(event(21,80))
clock=90
poolInput.onpointermove(event(63,69))
clock=280
poolInput.onpointerup(event(107,91))
step(2)
const mark=evaluate('path0')
assert(mark.length>2)
assert(!attrs.has('#actions')&&!attrs.has('#scrub')&&!attrs.has('#passage'))
get('nav-life').onclick()
step(2)
assert.equal(evaluate('pane'),'life')
assert.equal(evaluate('path0'),mark)
assert.equal(get('#notes').hidden,true)
if(!articles.length){
  assert.equal(get('#moments').hidden,true)
  assert.equal(get('#moments').children.length,0)
  assert(!attrs.has('#date'))
}else{
  assert.equal(get('#moments').children.length,Math.min(articles.length,4))
  get('#moments').children[0].onclick()
  await new Promise(resolve=>setImmediate(resolve))
  assert.equal(get('#leaf').innerHTML,full.find(p=>p.url===newest[0].url).body)
  assert.equal(get('#notes').hidden,false)
  get('#backWater').onclick()
  finishReading(evaluate)
  assert.equal(get('#notes').hidden,true)
}
assert(!body.includes('surfaceControl')&&!attrs.has('#surfaceControl'))
assert.notEqual(get('#lake').inert,true)
assert.match(read('src/style.css'),/#reading\{[^}]*pointer-events:none/)
assert.equal(evaluate('path0'),mark)
get('nav-research').onclick()
step(2)
assert.equal(evaluate('pane'),'research')
assert.equal(evaluate('path0'),mark)
assert.equal(get('#bank').children.length,projects.length+1)
if(content.about&&projects.length){
  const originalPool=evaluate('pool')
  evaluate("focusProject(0);openReading(byPath('/about/'))")
  assert.equal(get('#notes').hidden,false)
  assert.equal(get('#leaf').innerHTML,pages.find(item=>item.url==='/about/').body)
  assert.equal(get('link[rel="canonical"]').getAttribute('href'),'https://idlecloud.me/about/')
  assert.equal(evaluate('location.pathname'),'/about/')
  get('#backWater').onclick()
  finishReading(evaluate)
  assert.equal(evaluate('pane'),'research')
  assert.equal(evaluate('selectedProject'),0)
  assert.equal(evaluate('pool'),originalPool)
  assert.equal(evaluate('path0'),mark)
  assert.equal(get('#notes').hidden,true)
  evaluate('history.go(1)')
  assert.equal(get('#notes').hidden,false)
  evaluate('history.go(-1);focusProject(-1)')
  assert.equal(get('#notes').hidden,true)
  assert.equal(get('link[rel="canonical"]').getAttribute('href'),'https://idlecloud.me/')
}
for(let i=0;i<projects.length;i++){
  const point=get('#bank').children[i]
  assert.equal(point.textContent,'')
  assert.equal(point.getAttribute('aria-label'),projects[i].name)
  point.onclick()
  const info=get('#bank').children.at(-1)
  assert.equal(info.children[0].textContent,projects[i].name)
  assert.equal(info.children[0].href,projects[i].url)
  assert.equal(info.children.at(-1).href,'https://github.com/IDLE-Cloud/'+projects[i].name)
  assert.equal(info.children.at(-1).innerHTML.replace(/<[^>]+>/g,'').trim(),'')
  point.onclick()
  assert(info.hidden)
}
get('#rest').onclick();step(1)
assert(evaluate('free'))
assert.notEqual(get('#pool').getAttribute('aria-hidden'),'true')
assert.equal(evaluate('path0'),mark)
drawOnWater()
assert(evaluate('!drift&&!drag&&ripples.length===1&&!walk.hand'))
near(evaluate('ripples[0].length*deckScale()'),Math.hypot(35,-15)+Math.hypot(56,27))
evaluate('drawRipples()')
assert.equal(evaluate('path0'),mark)
get('#exitRest').onclick()
assert(evaluate('!free && pane==="research" && !ripples.length'))
get('nav-research').onclick();step(1)
assert.equal(evaluate('path0'),mark)
get('#wave').onclick();step(4)
assert(evaluate('flow>.99 && power===1'))
get('#rain').onclick();step(6)
assert(evaluate('flow<.01 && !power'))
poolInput.onpointerdown(event(9,105))
poolInput.onpointerup(event(9,105))
assert(!evaluate('path0'))
for(const name of ['life','research']){
  get('nav-'+name).onclick();step(1)
  assert(!evaluate('path0 || walk.end'))
  get('nav-'+name).onclick()
}
const lit=reflectStroke(paused,1).samples
assert(lit.filter(s=>s.time.x===.5&&s.time.y===.25).length>=71)
assert(lit.filter(s=>s.turn>.8).length>0)
const glints=reflectStroke(curve,2).samples,recastGlints=reflectStroke(uniformPath,2).samples
glints.forEach((p,i)=>agree(p.geometry,recastGlints[i].geometry))
assert(glints.some((p,i)=>Math.abs(p.time.x-recastGlints[i].time.x)>.01))
const gentlePool=new Pool(40,40)
gentlePool.drop(.4,.3,1.5);gentlePool.advance(.05,0)
assert(gentlePool.a.some(x=>x!==0))
poolInput.onkeydown({key:'Enter',preventDefault(){}})
step(.1)
assert(evaluate('!power&&flow<.01&&path0.length'))
get('#wave').onclick();step(.04)
assert(evaluate('power===1&&flow>0&&flow<1'))
get('#rain').onclick();step(.04)
assert(evaluate('!power&&flow>0'))
step(8)
assert(evaluate('!flow'))
evaluate("layout('research');tick(1100)")
assert(evaluate('facing>0&&facing<1&&pan<0'))
step(4)
assert(evaluate('facing===1&&!walk.end'))
// The mountains carry shape, not speed. Stopovers and retiming cannot
// change the ridge. Turning can change occlusion, never the terrain.
const {mountainSpine,mountainCamera,terrainField}=evaluate('({mountainSpine,mountainCamera,terrainField})')
const defaultRidge=mountainSpine(null,2)
const originalSpine=mountainSpine(curve,2)
assert.deepEqual(mountainSpine(uniformPath,2),originalSpine)
assert.deepEqual(mountainSpine(paused,1),mountainSpine([paused[0],paused[1],paused[3]],1))
const standard=terrainField(defaultRidge,57),drawn=terrainField(originalSpine,57)
assert.notDeepEqual(standard.height,drawn.height)
assert(drawn.height.every(v=>Number.isFinite(v)&&v>=0))
for(const aspect of [.44,1,2.2]){
  for(const dist of [.308,.61,1]){
    const cam=mountainCamera(dist,.51,aspect,-.6)
    const dot=(v,w)=>v.reduce((t,q,i)=>t+q*w[i],0)
    for(const v of [cam.right,cam.up,cam.forward])near(dot(v,v),1)
    near(dot(cam.right,cam.forward),0)
    near(dot(cam.up,cam.forward),0)
    near(dot(cam.up,cam.right),0)
    assert(cam.eye.every(Number.isFinite)&&cam.fx>0&&cam.fy>0)
    if(dist===1)assert(cam.forward[1]<-.97)
  }
}
const widthAt=yaw=>{
  const cam=mountainCamera(.308,yaw,2,defaultRidge.front)
  const pos=defaultRidge.nodes.map(p=>p.x*cam.right[0]+p.z*cam.right[2])
  return Math.max(...pos)-Math.min(...pos)
}
assert(widthAt(0)>widthAt(Math.PI/2)*4)
evaluate("layout('');cameraStep(4);cameraStep(.1);finishGesture(makeExample(),2);marks()")
const strokeBefore=evaluate('JSON.stringify(path0)')
evaluate('prepareMountain()')
assert(!/id="(nearHills|walk|lakeward|foothill|ascent|cloudsea|orbit|steps)"/.test(page))
// Tap the wake itself.
const tap=([x,y])=>{poolInput.onpointerdown(event(x,y));poolInput.onpointerup(event(x,y))}
tap(evaluate('toScreen(path0[10])'))
advanceFrames(51)
assert(evaluate('walk.depth===climbs[0] && !massif.hidden && walk.source===path0'))
const shape=evaluate('relief')
assert(shape.gesture)
const frontPose=evaluate('crestPicture()')
if(content.about){
  evaluate('placeByline(.07)')
  assert.equal(get('#caption').textContent,content.about.title)
  assert(!get('#imprint').hidden)
}
assert(frontPose.fromRidge)
assert.equal(frontPose.main.length,curve.length)
assert(frontPose.main.flat().every(Number.isFinite))
// At zero lift every sample coincides with its original location in
// water coordinates. Verify both the camera transform and the raised mesh.
const {waterTrack,foldCamera,projectTrack,liftAt,levelAt}=evaluate('({waterTrack,foldCamera,projectTrack,liftAt,levelAt})')
const baseline=waterTrack(shape,curve)
const oldWindow=evaluate('[W,H,shore]')
for(const [w,h] of [[1280,720],[390,844],[900,900]]){
  evaluate(`W=${w};H=${h};shore=.33`)
  const flat=projectTrack(baseline,foldCamera(0,0,shape))
  flat.forEach(([x,y],i)=>{near(x,w*curve[i].x);near(y,h*(.33+.67*curve[i].y))})
  let prior=flat
  for(let k=1;k<=65;k++){
    const d=.308*k/65
    const cam=foldCamera(d,0,shape)
    const frame=projectTrack(baseline,cam)
    frame.forEach(([x,y],i)=>{
      assert(Number.isFinite(x+y))
      assert(Math.hypot(x-prior[i][0],y-prior[i][1])<.054*Math.max(w,h))
    })
    // The reverse path uses the same parameters, so it retraces exactly.
    assert.deepEqual(frame,projectTrack(baseline,foldCamera(d,0,shape)))
    prior=frame
  }
  const atBank=foldCamera(.308,0,shape)
  near(atBank.sheet,levelAt(.308));near(atBank.bank,atBank.sheet)
  const dot=(v,p)=>v.reduce((sum,q,i)=>sum+q*p[i],0)
  baseline.forEach((p,i)=>{
    const v=[p.x,p.y,p.z].map((q,j)=>q-atBank.eye[j]),z=dot(atBank.forward,v)
    near(prior[i][0],w*.5*(1+atBank.fx*dot(atBank.right,v)/z))
    near(prior[i][1],h*atBank.bank*.5*(1-atBank.fy*dot(atBank.up,v)/z))
  })
}
assert(liftAt(.23,0,1)>liftAt(.23,1,1))
near(liftAt(0,0,1),0)
near(liftAt(1,1,.15),1)
evaluate(`[W,H,shore]=${JSON.stringify(oldWindow)}`)
evaluate('orbitBy(PI/2)')
advanceFrames(23)
near(evaluate('walk.yaw'),Math.PI/2)
if(content.about&&content.papers.length){
  evaluate('for(let i=0;i<10;i++)placeByline(.07)')
  assert.equal(get('#caption').textContent,content.papers[0].name)
  assert(get('#particulars').innerHTML.includes(content.papers[0].url))
  evaluate('rest(true);placeByline(.07)')
  assert(get('#imprint').hidden)
  evaluate('rest(false);placeByline(.07)')
}
assert.notDeepEqual(frontPose.main,evaluate('crestPicture().main'))
evaluate('orbitBy(-PI/2)')
advanceFrames(23)
near(evaluate('walk.yaw'),0)
evaluate('hillKey({key:"ArrowDown",preventDefault(){}})')
// Include the glyph transition when advancing a flight to a reading depth.
function finishFlight(){
  const remaining=evaluate('walk.flight?walk.flight.duration-walk.flight.age:0')
  assert(remaining>=0&&remaining<6)
  advanceFrames(Math.ceil(remaining/.076)+1)
  assert(!evaluate('walk.flight'))
}
finishFlight()
near(evaluate('walk.depth'),.61)
poolInput.onpointerdown(event(71,55))
poolInput.onpointermove(event(96,33))
poolInput.onpointerup(event(96,33))
advanceFrames(3)
assert(evaluate('walk.yaw<-.2 && walk.depth>.61 && !drag'))
evaluate('hillKey({key:"End",preventDefault(){}})')
finishFlight()
near(evaluate('walk.depth'),1)
assert.equal(shape,evaluate('relief'))
const heldYaw=evaluate('walk.yaw')
evaluate("layout('research')")
assert(evaluate('walk.depth===1&&walk.end===1'))
near(evaluate('walk.yaw'),heldYaw)
evaluate("stepMountain(.04,1580)")
assert.equal(get('nav-research').getAttribute('aria-expanded'),'true')
get('nav-research').onclick()
evaluate('stepMountain(.04,1630)')
near(evaluate('walk.depth'),1)
assert.equal(shape,evaluate('relief'))
evaluate('rest(true);rest(false)')
evaluate('hillKey({key:"Escape",preventDefault(){}})')
finishFlight()
assert(evaluate('!walk.flight&&walk.depth===0&&walk.waterline===shore&&walk.shown<bankDepth*.1'))
assert.equal(evaluate('JSON.stringify(path0)'),strokeBefore)
// A nudge is only a preview, and can be undone without navigating.
const wheel=dy=>evaluate(`travelWheel({clientX:70,clientY:90,deltaY:${dy},deltaX:0,deltaMode:0,target:{closest:()=>false}})`)
wheel(5);wheel(42)
assert(evaluate('!walk.end && walk.approach>0'))
wheel(-100);wheel(-100)
assert(evaluate('!walk.end && walk.approach===0'))
wheel(770)
assert(evaluate('!walk.end'))
wheel(94)
assert(evaluate('walk.end>0 && walk.end<bankDepth'))
evaluate('seekMountain(bankDepth)');advanceFrames(51)
near(evaluate('walk.depth'),.308)
poolInput.onpointerdown(event(67,92))
poolInput.onpointermove(event(70,61))
poolInput.onpointerup(event(70,61))
advanceFrames(10)
near(evaluate('walk.yaw'),0)
assert(evaluate('walk.depth>.5'))
evaluate('seekMountain(bankDepth)');advanceFrames(16)
tap([85,107])
advanceFrames(35)
assert(evaluate('!walk.end&&!walk.depth&&!walk.hand'))
assert.equal(evaluate('JSON.stringify(path0)'),strokeBefore)
evaluate('walk.ready=T-3;stepMountain(.065,1725)')
assert(evaluate('walk.shown>0&&!walk.end'))
const fromWake=evaluate('walk.sketch[20]')
poolInput.onpointerdown(event(...fromWake))
poolInput.onpointermove(event(fromWake[0],fromWake[1]-13))
evaluate('stepMountain(.07,1730)')
assert(evaluate('walk.shown>0&&!walk.end&&walk.hand.moved&&!drag'))
poolInput.onpointerup(event(fromWake[0],fromWake[1]-13))
assert(evaluate('!walk.end&&!walk.approach&&!walk.flight'))
evaluate('stepMountain(.05,1740)')
assert(evaluate('walk.shown>0&&walk.shown<.308&&!walk.depth'))
evaluate('hillKey({key:"Escape",preventDefault(){}})')
poolInput.onpointerdown(event(7,51))
assert(evaluate('walk.depth===0 && drag && !walk.hand'))
poolInput.onpointerup(event(7,51))
// Exercise the actual water handlers with each section's pan and zoom.
function drawOnWater(){
  poolInput.onpointerdown(event(26,80))
  clock+=100
  poolInput.onpointermove(event(61,65))
  clock+=160
  poolInput.onpointerup(event(117,92))
}
// Sweeping from a bank must remain a stroke, including clicks synthesized
// by a touch screen. A separate tap should still open and close that shore.
const cold=get('nav-research')
evaluate('cameraStep(4);cameraStep(.016)')
const [lx,ly]=evaluate('shorePoint(1)')
let ringCount=0
const arc=context2d.stroke
context2d.stroke=()=>ringCount++
assert(!runtime.includes('lightOnWater'))
evaluate('drawShore()')
assert.equal(ringCount,0)
cold.onpointerenter();step(.6)
assert(evaluate('glance>.9&&shoreWind()>0'))
assert(evaluate('!pane && !pan && !facing'))
ringCount=0
evaluate('drawShore()')
assert.equal(ringCount,0)
cold.onpointerleave();step(2)
assert(evaluate('abs(shoreWind())<.001'))
get('nav-life').onpointerenter();step(.6)
assert(evaluate('glance<-.9&&shoreWind()<0'))
get('nav-life').onpointerleave();step(2)
cold.onpointerdown(event(lx,ly))
cold.onpointermove(event(lx-10,ly+9))
poolInput.onpointerup(event(23,83))
cold.onclick({...event(lx,ly),detail:1})
assert(evaluate('!pane&&path0&&walk.bloom&&!walk.end'))
const edgeX=lx+evaluate('shoreWidth(1)*.43')
cold.onpointerdown(event(edgeX,ly))
cold.onpointerup(event(edgeX,ly))
cold.onclick({...event(edgeX,ly),detail:1})
assert.equal(evaluate('pane'),'research')
step(2)
ringCount=0
evaluate('drawShore()')
assert(projects.length?ringCount>0:ringCount===0)
context2d.stroke=arc
cold.onclick()
assert(!evaluate('pane'))
for(const name of ['','research','life']){
  evaluate(`layout('${name}');clearGesture();cameraStep(4)`)
  assert.notEqual(get('#lake').inert,true)
  drawOnWater()
  assert(evaluate('path0&&walk.bloom&&!walk.end'))
  const source=evaluate('path0')
  const [x,y]=evaluate('toDeck(path0[0])')
  near(x,26);near(y,80)
  advanceFrames(32)
  assert(evaluate('walk.source===path0&&walk.shown>.09&&!walk.end&&!walk.depth&&walk.waterline===shore&&walk.cam.sky===0'))
  const view=evaluate('viewHash()')
  evaluate('T+=20;stepMountain(.025,T*1000)')
  assert.equal(evaluate('viewHash()'),view)
  assert.equal(evaluate('pane'),name)
  assert(evaluate('!walk.end&&!walk.flight'))
  const [tx,ty]=evaluate('landscapePoint(walk.sketch[8])')
  poolInput.onpointerdown(event(tx,ty))
  poolInput.onpointermove(event(tx,ty-21))
  advanceFrames(3)
  assert(evaluate('walk.shown>.22&&!walk.end&&walk.hand.moved'))
  poolInput.onpointermove(event(tx,ty))
  poolInput.onpointerup(event(tx,ty))
  advanceFrames(18)
  assert.equal(evaluate('viewHash()'),view)
  assert(evaluate('walk.bloom&&!walk.end&&!walk.depth&&!walk.approach&&walk.waterline===shore'))
  assert.equal(evaluate('path0'),source)
  if(!name){
    wheel(870)
    assert(evaluate('walk.approach>0&&!walk.end&&!walk.flight'))
    wheel(-870);wheel(-870);advanceFrames(15)
    assert(evaluate('!walk.end&&walk.bloom'))
  }
  tap(evaluate('landscapePoint(walk.sketch[8])'))
  assert(evaluate('inMountain()'))
  advanceFrames(11)
  assert(evaluate('walk.depth>0&&walk.depth<bankDepth&&walk.sketch&&relief.gesture'))
  advanceFrames(36)
  assert(evaluate('walk.depth===bankDepth&&!massif.hidden'))
  tap([85,107])
  advanceFrames(45)
  assert.equal(evaluate('pane'),name)
  assert.equal(evaluate('path0'),source)
  assert(evaluate('!walk.end&&!walk.depth'))
  const [a,b]=evaluate('toDeck(path0[8])')
  poolInput.onpointerdown(event(a,b))
  poolInput.onpointermove(event(a,b-29))
  advanceFrames(2)
  assert(evaluate('walk.shown>0&&!walk.end&&walk.hand.moved&&!drag'))
  poolInput.onpointerup(event(a,b-29))
  assert(evaluate('walk.end>0&&walk.end<=bankDepth&&walk.source===path0'))
  evaluate('seekMountain(0);clearGesture()')
  advanceFrames(32)
}
// Both banks move around the same mesh and camera, even at altitude.
evaluate("layout('');seekMountain(bankDepth);orbitBy(.7)")
advanceFrames(54)
const terrainBefore=evaluate('relief')
const poseBefore=evaluate('[walk.depth,walk.yaw]')
get('nav-research').onclick()
assert(evaluate('inMountain()&&viewHash()==="#/mountain/research"'))
advanceFrames(22)
evaluate('focusProject(work.length-1)')
advanceFrames(22)
assert(evaluate('deckScale()<1.1&&deckScale()>=1+2*abs(pan)'))
get('nav-life').onclick()
advanceFrames(22)
assert.equal(evaluate('relief'),terrainBefore)
near(evaluate('walk.depth'),poseBefore[0])
near(evaluate('walk.yaw'),poseBefore[1],.001)
assert(evaluate('inMountain()&&pane==="life"&&facing<-.98'))
get('nav-life').onclick()
assert(evaluate('inMountain()&&viewHash()==="#/mountain"'))
evaluate('seekMountain(0);clearGesture()');advanceFrames(40)
drawOnWater()
advanceFrames(12)
assert(evaluate('path0&&!walk.end'))
tap(evaluate('toDeck(path0[8])'))
advanceFrames(1)
assert(evaluate('walk.flight&&walk.depth<bankDepth'))
advanceFrames(50)
assert(evaluate('walk.end===bankDepth&&walk.depth===bankDepth'))
// On an existing mountain, keep rotation above the shore. The reflected
// water below it can be touched without descending or altering the ridge.
const held=evaluate('path0')
evaluate('rest(true)')
poolInput.onpointerdown(event(46,102))
poolInput.onpointermove(event(93,99))
poolInput.onpointerup(event(93,99))
assert(evaluate('ripples.length===1&&walk.end===bankDepth&&!walk.hand'))
const point=evaluate('onSurface(ripples[0].points[0])')
near(point[0],46);near(point[1],102)
poolInput.onpointerdown(event(28,24))
poolInput.onpointermove(event(84,24))
poolInput.onpointerup(event(84,24))
advanceFrames(1)
assert(evaluate('abs(walk.yaw)>.1&&walk.end===bankDepth'))
evaluate('rest(false);seekMountain(0)');advanceFrames(35)
for(const name of ['','research','life']){
  evaluate(`layout('${name}');cameraStep(4);rest(true)`)
  assert.equal(evaluate('path0'),held)
  tap([51,86])
  drawOnWater()
  drawOnWater()
  assert(evaluate('!walk.hand&&!walk.end&&!drag&&!drift&&ripples.length===3'))
  const tip=evaluate('onSurface(ripples.at(-1).points.at(-1))')
  near(tip[0],117);near(tip[1],92)
  poolInput.onpointerdown(event(59,69))
  poolInput.onpointermove(event(59,4))
  poolInput.onpointerup(event(59,4))
  tap([53,20])
  poolInput.onpointerdown(event(43,82))
  poolInput.onpointercancel(event(43,82))
  poolInput.onlostpointercapture(event(43,82))
  assert(!wheel(90))
  assert(!evaluate('hillKey({key:"ArrowDown"})'))
  poolInput.onkeydown({key:'Enter',preventDefault(){}})
  evaluate('T+=.92;stepMountain(.05,T*1000);drawRipples()')
  assert(evaluate('ripples.length>0&&!walk.end&&!walk.hand&&!drift&&!drag'))
  poolInput.onpointerdown(event(22,90))
  evaluate('T+=2;drawRipples()')
  poolInput.onpointermove(event(30,91))
  poolInput.onpointerup(event(46,92))
  assert(evaluate('ripples.at(-1).length>10'))
  advanceFrames(43)
  evaluate('drawRipples()')
  assert(evaluate('free&&!ripples.length&&!walk.end&&!walk.depth'))
  assert.equal(evaluate('path0'),held)
  evaluate('rest(false)')
  assert.equal(evaluate('pane'),name)
  assert.equal(evaluate('path0'),held)
}
evaluate("layout('');clearGesture();cameraStep(4)")
drawOnWater()
assert(evaluate('walk.bloom'))
evaluate('rest(true)')
advanceFrames(20)
assert(evaluate('free&&!inMountain()'))
evaluate('rest(false);clearGesture()')
drawOnWater()
advanceFrames(10)
assert(evaluate('!inMountain()&&walk.source===path0&&walk.shown>0'))
// Compare visible hit areas at phone, landscape and desktop sizes. Links
// on the mountain must not end up underneath the sound control.
evaluate("layout('research');focusProject(work.length-1)")
for(const [width,height] of [[320,640],[390,844],[680,756],[844,390],[1280,720],[1440,900]]){
  evaluate(`W=${width};H=${height};shore=clamp(.335+(.98-W/H)*.036,.29,.36)`)
  for(const level of ['shore','levelAt(bankDepth)']){
    evaluate(`walk.waterline=${level};cameraStep(4);cameraStep(.1);placeBank()`)
    const links=evaluate('work.map((_,i)=>bankPoint(i))')
    const shores=evaluate('[-1,1].map(side=>[...shorePoint(side),shoreWidth(side)])')
    const hitWidth=Math.min(76,Math.max(48,width*.07))
    for(const [x,y,w] of shores){
      assert(w>=width*.26&&w<=width*.415)
      assert(x-w/2>=-.01&&x+w/2<=width+.01)
    }
    for(const [i,[x,y]] of links.entries()){
      assert(x>=22&&x<=width-22&&y<=height-22)
      for(const [a,b] of links.slice(0,i))assert(Math.abs(x-a)>=hitWidth||Math.abs(y-b)>=44)
      for(const [a,b,w] of shores)assert(Math.abs(x-a)>=(w+hitWidth)/2||y-b>=52)
    }
    if(!projects.length)continue
    const detailTop=parseFloat(doc.querySelector('#bank .detail').style.top)
    assert(detailTop+52<height-68,`${width} x ${height}, ${level}, link top ${detailTop}`)
  }
}
console.log('Passed: no text entries or tools, read-only life, personal links, shore hover and drag, reversible lifts on all three surfaces, 195 reversible projections, transient idle strokes and taps, original stroke preservation, mountain orbit in idle, live rain, tide and gradual ridge on the landing page with full animation on all systems and legacy preview URLs.')
