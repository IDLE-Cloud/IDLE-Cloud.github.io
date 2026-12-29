// Draw in screen space only. Neither the displacement nor this distance
// sampling feeds back into the gesture or the ridge.
const moonlight='#f2f4e9',reflection='#d4e6e8',sunlight='#f7e8c8'
function drawWake(points,{color=moonlight,water=false,ghost=false,weight=1,live=false,life=0}={}){
  if(points.length<2)return
  const total=new Float32Array(points.length)
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i]
    total[i]=total[i-1]+Math.hypot(a[0]-b[0],a[1]-b[1])
  }
  const len=total.at(-1)
  if(len<.25)return
  const n=clamp(ceil(len/(ghost?2.2:1.29)),2,ghost?480:1152),step=len/n
  const size=clamp(W/1080,.74,1.13),time=weatherClock
  const amp=(water?1+.51*flow:.38)*size
  const tint=ghost?'#d1e7ed':color
  const edge=min(len*.19,water?36:16)
  const opacity=paint.globalAlpha??1,light=(live?1:.89)*weight
  const dark=[],haze=[],trace=[],brim=[],light1=[],light2=[],foam=[]
  let j=1,prev=null
  for(let i=0;i<=n;i++){
    const d=step*i
    while(j<total.length-1&&d>total[j])j++
    const a=points[j-1],b=points[j],l=total[j]-total[j-1]||1
    const u=clamp((d-total[j-1])/l)
    const x=lerp(a[0],b[0],u),y=lerp(a[1],b[1],u)
    const alt=life?clamp((y-surfaceY())/(deckScale()*max(1,H*(1-walk.waterline)))):clamp((y-H*shore)/wetHeight())
    const nx=-(b[1]-a[1])/l,ny=(b[0]-a[0])/l
    const t=clamp(min(len-d,d)/edge)
    const spread=life?smooth(.11,1,(T-lerp(a[2],b[2],u))/life):0
    const edgeWidth=.08+.92*sqrt(t),taper=edgeWidth*(1-spread)
    const w=pool.w,h=pool.h
    const wx=life?(x/W-.5-pan)/deckScale()+.5:x/W
    const k=clamp(round(wx*w),1,w-2)+w*clamp(round(alt*h),1,h-2)
    const wave=clamp(pool.a[k],-1,1),slope=clamp(pool.a[k+w]-pool.a[k-w],-1,1)
    const swell=noise(x*.026-time*.35,y*.145-time*.84)
    const small=noise(x*.149-time*.47,y*.62+time*.92)
    const grain=noise(x*.29+time*.43,y*.27+4)
    const shine=clamp(.5+swell*.59+small*.47+slope*.23+grain*.4)
    const wide=(.72+.76*alt)*amp*edgeWidth*(1+spread*2)
    const dx=(1.24*swell+2.8*small+.79*wave)*wide
    const dy=(2.39*swell+.77*small+1.56*slope)*wide
    const cx=x+dx,cy=y+dy
    const off=(2.6+1.05*sin(.068*d+time*.48)+1.85*grain)*wide
    const bx=cx+nx*off+dx*.7,by=cy+ny*off*.61
    const ex=cx-nx*off-dx*.32,ey=cy-ny*off*.56
    if(prev){
      const [px,py,pb,pv,pe,pf]=prev
      const gleam=shine*taper
      if(!ghost){
        if(t>.2&&spread<.66)haze.push(px,py,cx,cy)
        if(gleam>.195)dark.push(px,py+.9,cx,cy+.9)
        if(gleam>(water?.18:.045))trace.push(px,py,cx,cy)
        if(gleam>(water?.43:.37))light1.push(px,py,cx,cy)
        if(water&&gleam>.39)brim.push(pb,pv,bx,by)
        if(water&&gleam<.52&&t>.14&&spread<.55)brim.push(pe,pf,ex,ey)
      }else if((d+grain*1.5)%7<2.36&&t>.035){
        light1.push(px,py,cx,cy)
      }
      if(!ghost&&gleam>.535){
        const rx=(.28+2.55*shine+abs(small))*wide
        const tx=cx+dx*.44,ty=cy+dy*.56
        light2.push(tx-rx,ty,tx+rx*.78,ty)
      }
      if(water&&!ghost&&t>.13&&i%2===0&&spread<.82){
        const r=noise(i*2.3,8.7)
        const fy=y+(r*17+small*8+slope)*wide,fx=x+(grain*25+swell*9)*wide
        const s=(1.77+small*2.3)*wide
        foam.push(fx-s,fy,fx+s,fy)
      }
    }
    prev=[cx,cy,bx,by,ex,ey]
  }
  paint.save()
  paint.lineCap='round';paint.lineJoin='round'
  function lay(list,hue,width,f){
    if(!list.length)return
    paint.globalAlpha=clamp(f*opacity*light)
    paint.strokeStyle=hue;paint.lineWidth=width
    paint.beginPath()
    for(let i=0;i<list.length;i+=4){
      if(!i||list[i-2]!==list[i]||list[i-1]!==list[i+1])paint.moveTo(list[i],list[i+1])
      paint.lineTo(list[i+2],list[i+3])
    }
    paint.stroke()
  }
  lay(haze,reflection,(water?11:4)*size,water?.062:.084)
  lay(dark,'#0c3042',water?2.85:2.2,water?.17:.14)
  lay(trace,tint,water?2.2:1.44,water?.22:.37)
  lay(brim,reflection,.82,.32)
  lay(light1,tint,ghost?1.05:water?.91:1.06,ghost?.68:water?.45:.60)
  lay(light2,tint,.81,water?.42:.34)
  lay(foam,reflection,.85,.34)
  paint.restore()
  paint.globalAlpha=opacity
}
function wakeTip([x,y],r=1,alpha=1){
  paint.save()
  paint.globalAlpha=(paint.globalAlpha??1)*alpha
  paint.fillStyle=moonlight
  paint.beginPath();paint.ellipse(x,y,r*2.85,r*1.32,0,0,tau);paint.fill()
  paint.strokeStyle=reflection;paint.lineWidth=.85
  paint.beginPath();paint.ellipse(x,y+.9,r*8,r*2.6,0,.17,PI*.87);paint.stroke()
  paint.restore()
}
