// Coordinates of real text nodes are the final state of the drawing.
// Measure after shaping and line wrapping; the DOM takes over at rest.
const scripture=(()=>{
 const sheet=$('#letters'),ctx=sheet.getContext('2d')
 const notes=$('#notes'),leaf=$('#leaf'),veil=$('#paperFog'),boat=$('#riverReading')
 const metrics=new WeakMap()
 let current=null,span=null,epoch=0,was=false
 let heights=[],ridgeWidth=0,begin=0,end=0
 const strokes=Array.from("丶丿丶丨刂亅彡丷ノ丿丨丶")
 const half=Array.from("·'.,:・  ‒﹏~﹑﹐")
 const sequence=Intl.Segmenter?new Intl.Segmenter('zh-CN',{granularity:'grapheme'}):
  {segment:value=>Array.from(value.matchAll(/./gu),m=>({segment:m[0],index:m.index}))}
 function prepare(){
  sheet.width=round(W*px);sheet.height=round(H*px);epoch++
 }
 document.fonts?.addEventListener('loadingdone',()=>{epoch++;run()})
 function measure(root){
  const saved=metrics.get(root)
  if(saved&&saved.epoch===epoch&&saved.text===root.textContent&&saved.compact===imprint.hasAttribute('data-compact'))return saved
  const r=root.getBoundingClientRect(),glyphs=[],rows=[]
  const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT)
  let node,range=document.createRange()
  while((node=walker.nextNode())){
    if(!node.textContent.trim()||!node.parentElement.getClientRects().length||node.parentElement.closest('details:not([open])')&&!node.parentElement.closest('summary'))continue
    const style=getComputedStyle(node.parentElement)
    if(style.visibility==='hidden')continue
    const size=parseFloat(style.fontSize)
    const font=style.fontStyle+' '+style.fontWeight+' '+size+'px '+style.fontFamily
    ctx.font=font
    const bounds=ctx.measureText('山Qg')
    const dy=((bounds.fontBoundingBoxAscent||size*.84)-(bounds.fontBoundingBoxDescent||size*.22))*.5
    for(const {segment:letter,index} of sequence.segment(node.data)){
      if(/^\s+$/.test(letter))continue
      range.setStart(node,index);range.setEnd(node,index+letter.length)
      const box=range.getBoundingClientRect()
      if(box.width<.1||box.height<.1||box.top>H+50||box.bottom< -50)continue
      const x=box.left+box.width/2-r.left,y=box.top+box.height/2-r.top
      let row=rows.at(-1)
      if(!row||abs(y-row.mid)>max(7,size*.54)){
        row={index:rows.length,count:0,mid:y}
        rows.push(row)
      }
      glyphs.push({letter,x,y,font,dy,size,color:style.color,i:row.count++,row,phase:samples[(glyphs.length*6277)&65535]})
      if(glyphs.length>=620)break
    }
    if(glyphs.length>=620)break
  }
  const data={glyphs,rows,epoch,text:root.textContent,compact:imprint.hasAttribute('data-compact')}
  metrics.set(root,data)
  return data
 }
 // Use the very same projected spine that lifts the visitor's stroke.
 // At the lake, read the existing silhouette; at the bridge, the deck.
 function lineOfSight(kind){
  ridgeWidth=clamp(round(W/4),110,490)
  const n=ridgeWidth,top=new Float32Array(n).fill(Infinity)
  begin=.025;end=.975
  if(kind==='bridge'){
   const [left]=river.archPoint(0),[right]=river.archPoint(1)
   begin=max(.025,left/W);end=min(.975,right/W)
   for(let i=0;i<n;i++){
     const [x,y]=river.archPoint(clamp((W*i/n-left)/(right-left)))
     top[i]=2*surfaceY()-y
   }
  }else if(walk.cam&&walk.track&&walk.depth>.26){
   let lx=n-1,hx=0,prev
   for(const p of projectTrack(walk.track,walk.cam)){
    const [x,y]=landscapePoint(p)
    if(!Number.isFinite(x+y))continue
    const u=clamp(round(x*n/W),0,n-1),v=clamp(y,H*.065,H*.49)
    top[u]=min(top[u],v)
    lx=min(lx,u);hx=max(hx,u)
    if(prev&&u!==prev.u)for(let j=min(u,prev.u)+1;j<max(u,prev.u);j++)
      top[j]=min(top[j],lerp(prev.v,v,(j-prev.u)/(u-prev.u)))
    prev={u,v}
   }
   if(hx-lx<n*.27){
    const mid=(lx+hx)/2
    lx=clamp(floor(mid-.36*n),0,n-1);hx=clamp(ceil(mid+.36*n),0,n-1)
   }
   begin=max(.025,lx/n-.037);end=min(.975,hx/n+.037)
  }else{
   for(let i=0;i<n;i++)top[i]=landscapePoint([i*W/n,river.ridgeY(i*W/n)])[1]
  }
  heights=[]
  for(let i=0;i<n;i++){
   let y=0,div=0
   for(let j=-3;j<=3;j++){
    const v=top[clamp(i+j,0,n-1)],weight=4-abs(j)
    if(isFinite(v)){y+=v*weight;div+=weight}
   }
   heights.push(div?y/div:clamp((heights[i-1]||H*.43)+2,H*.12,H*.48))
  }
 }
 function crestAt(x){
   const u=clamp(x*ridgeWidth/W,0,ridgeWidth-1.01)
   return lerp(heights[floor(u)],heights[floor(u)+1],u%1)
 }
 function light(x,y,r,alpha){
   ctx.save()
   ctx.translate(x,y);ctx.scale(r,r*.29)
   const h=ctx.createRadialGradient(0,0,0,0,0,1)
   h.addColorStop(0,'rgba(235,240,229,'+alpha+')');h.addColorStop(.75,'rgba(231,238,228,'+alpha*.58+')');h.addColorStop(1,'rgba(228,237,233,0)')
   ctx.fillStyle=h
   ctx.fillRect(-1,-1,2,2);ctx.restore()
 }
 // A band of local slope marks condenses where the sentence is born.
 // The rest of the landscape remains in its original material.
 function texture(p,kind,opacity){
  const gain=smooth(.006,.218,p)*(1-smooth(.35,.688,p))*opacity
  if(gain<.01)return
  const edge=kind==='bridge',shoreline=kind==='lake'
  const scale=clamp(W/1090,.74,1.22)
  const step=scale*7.45
  const h=clamp(H*.142,57,124)
  const range=(end-begin)*W
  const n=round(range/step)
  const radius=clamp(range*.27,118,363)
  ctx.save()
  ctx.globalAlpha=gain
  for(let i=0;i<8;i++){
   const x=W*begin+range*(i+.5)/8
   light(x,crestAt(x)+h*.45,radius,.34)
  }
  ctx.textBaseline='middle';ctx.textAlign='center'
  ctx.font='400 '+(10.4*scale)+'px Menlo,"Songti SC",serif'
  for(let i=0;i<n;i++){
    const x=begin*W+(i+.5)*range/n
    const d=crestAt(x+5)-crestAt(x-5)
    const origin=crestAt(x)
    const limit=h*(.79+.14*cos(i*.29)+.11*sin(i*.08))
    for(let j=-1;j<=limit/step;j++){
      const random=samples[(i*2767+j*919)&65535]+.5
      const yy=max(0,j*step/limit)
      const taper=smooth(0,.16,i/n)*smooth(0,.18,1-i/n)
      const lane=clamp((p-.018)*7.1-i/n*.49)
      const density=(1-yy**1.55)*taper*lane
      if(random>.31+density*.83||density<.03)continue
      const fall=(j+.4)*step
      const px=x+sin(.46*i+.37*j)*yy*5
      const y=origin+fall+(sin(i*.42+yy*3)+cos(.206*i+.84))*min(14,fall*.31)
      const sh=abs(d)>2
      const char=(j<0||random>.73||edge||shoreline&&origin>H*.3)?half[(13*i+19*j+10000)%half.length]:
        sh?(d>0?'丶':'丿'):strokes[(i+21*j)%strokes.length]
      ctx.globalAlpha=gain*density*(.67+.33*random)*(j<0?.18:1)
      ctx.fillStyle=random<.3?'#284b55':'#35575a'
      ctx.fillText(char,px,y)
    }
  }
  ctx.restore()
 }
 function words(root,p,kind,strength=1,etch=true){
  if(!root||strength<.008||p<=0||p>=1)return
  const {glyphs,rows}=measure(root)
  if(!glyphs.length)return
  const r=root.getBoundingClientRect()
  const ratio=clamp(W/1000,.83,1.24)
  const extent=(end-begin)*W
  const gh=clamp(extent/39,9,14)*ratio
  if(etch)texture(p,kind,strength)
  const n=rows.length
  const fly=smooth(.237,.899,p),unbend=1-smooth(.165,.83,p)
  const wave=sin(PI*fly)
  const rowStep=clamp(H*.216/max(1,n),10,20)
  const envelope=heights.slice(round(begin*ridgeWidth),max(2,round(end*ridgeWidth)))
  const mean=envelope.reduce((sum,y)=>sum+y,0)/(envelope.length||1)
  const top=clamp(mean+10,12,H*.81-rowStep*n)
  const glow=smooth(.23,.46,p)*(1-smooth(.56,.93,p))
  if(glow>.01&&kind==='hill'){
    ctx.save()
    ctx.globalAlpha=glow*.94
    for(let i=0;i<6;i++){
      const x=W*(.19+.12*i)
      const y=lerp(top+(n-1)*rowStep*.5,r.top+.5*r.height,fly)+(crestAt(x)-mean)*unbend
      light(x,y,min(W*.51,405),.5)
    }
    ctx.restore()
  }
  ctx.save()
  ctx.textAlign='center';ctx.textBaseline='alphabetic'
  for(let j=0;j<glyphs.length;j++){
   const g=glyphs[j],destX=r.left+g.x,destY=r.top+g.y
   const rank=g.row.index,side=(g.i+.5)/g.row.count
   const rel=rank/max(1,n-1),local=side*.46+rel*.54
   const fraction=clamp((p-.14*local)/.86)
   const appear=smooth(.052,.28,fraction)
   const settle=smooth(.58,.93,p)
   const fade=1-smooth(.941,1,p)
   if(fade*appear<.002)continue
   const width=min(extent*.915,max(g.row.count*gh*1.32,min(W*.49,(3+g.row.count)*gh*1.31)))
   const rootX=W*(begin+end)*.5+(side-.5)*width
   const x=lerp(rootX,destX,fly)-wave*W*.025
   // One continuous deformation field for the entire block. Neighbouring
   // lines cannot cross when the lengths of their texts differ.
   const contour=(crestAt(x)-mean)*unbend
   const bend=wave*sin(5.43*x/W+.42)*(H*.043)
   const y=lerp(top+rowStep*rank+g.phase*1.6,destY,fly)+contour+bend
   const theta=clamp(Math.atan2(crestAt(x+8)-crestAt(x-8),16),-.43,.43)
   const heading=theta*unbend*.72+wave*cos(5.43*x/W+.42)*.159
   const write=smooth(.165,.43,fraction)
   const sourceSize=min(rowStep*.76,gh,12*ratio,width/g.row.count*1.32)
   const size=lerp(sourceSize,g.size,smooth(.24,.92,p))
   ctx.save()
   ctx.translate(x,y);ctx.rotate(heading)
   const weight=strength*appear*fade
   if(write<.99){
    ctx.globalAlpha=weight*(1-write)*.87
    ctx.font='normal '+round(gh)+'px "Songti SC",serif'
    ctx.fillStyle='#31545a'
    ctx.fillText(strokes[(j+rank*2)%strokes.length],0,gh*.28)
   }
   if(write>.01){
    ctx.globalAlpha=weight*write
    ctx.fillStyle=settle>.58?g.color:'#193d44'
    if(settle<.55){ctx.shadowColor='#f6f9eb';ctx.shadowBlur=px*5}
    ctx.font=g.font
    ctx.scale(size/g.size,size/g.size)
    ctx.fillText(g.letter,0,g.dy)
   }
   ctx.restore()
  }
  ctx.restore()
 }
 function open(){
  current={p:0,dir:1}
  epoch++
  $('#reading').removeAttribute('data-rolled')
  notes.setAttribute('data-sheet','')
  leaf.style.opacity=0
  veil.hidden=false;veil.style.opacity=0
  run()
 }
 function scroll(){
  if(!current)return
  if(current.dir>0&&notes.scrollTop>3){
    current.p=1
    leaf.style.opacity=veil.style.opacity=1
  }
  epoch++
 }
 function reverse(){
  if(!current)return false
  epoch++
  current.dir=-1
  run()
  return true
 }
 function reset(){
  current=null
  leaf.style.removeProperty('opacity')
  notes.removeAttribute('data-sheet')
  veil.hidden=true
 }
 function bank(face){
  if(!face||face==='dates'){span=null;boat.style.removeProperty('--typed');return}
  span={p:0,face}
  epoch++
  boat.style.setProperty('--typed',0)
 }
 function render(dt){
  const deep=!free&&!modal()&&walk.depth>.309&&walk.depth<.603&&!imprint.hidden
  const busy=deep||current&&(current.p<1||current.dir<0)||span
  if(!busy){
    if(was){sheet.hidden=true;was=false}
    return
  }
  sheet.hidden=false;was=true
  ctx.setTransform(px,0,0,px,0,0)
  ctx.clearRect(0,0,W,H)
  if(current){
    const a=current
    a.p=clamp(a.p+dt*a.dir/(a.dir<0?1.26:2.33))
    const p=a.p
    const kind=walk.depth>.26?'hill':'lake'
    const alpha=smooth(.94,1,p)
    leaf.style.opacity=alpha
    veil.style.opacity=smooth(.106,.739,p)
    if(p>0&&p<1){
      lineOfSight(kind)
      words(leaf,p,kind)
    }
    if(p===0&&a.dir<0){reset();closeNotes(false,true)}
  }else if(deep){
    const p=clamp((walk.depth-.314)/.288)
    if(p>0&&p<1){
      lineOfSight('hill')
      words(ink,p,'hill',ease(readingAlpha))
    }
  }else if(span&&!free&&!inMountain()&&!modal()){
    span.p=clamp(span.p+dt/(span.face==='arch'?1.37:1.84))
    boat.style.setProperty('--typed',smooth(.94,1,span.p))
    lineOfSight('bridge')
    words(boat,span.p,'bridge')
    if(span.p===1)span=null
  }
 }
 return {prepare,open,reverse,reset,bank,render,scroll}
})()
