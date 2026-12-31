const river=(()=>{
// Three places in one circuit. The end of the third arc is exactly
// the lake at the beginning, including the original water simulation.
const places=['rain','spring','dusk']
const wrap=n=>((n%3)+3)%3
const first=max(0,places.indexOf(new URLSearchParams(location.search).get('bank')))
const s={phase:first,to:first,grab:null,flight:null,solar:0,evening:0,temporal:0,
 view:'',subject:null,hover:'',lastWheel:-1000,gate:0,dawn:0,heat:0,lightX:.589,lightY:.58,rain:1}
const room=$('#weather'),b=room.getContext('2d',{alpha:false})
const vergeCanvas=$('#nearBank'),fg=vergeCanvas.getContext('2d')
let base=.32,bh,bridge,here,phase=first,hour=0,green=0,clear=0,sun=0,wet=0,gleam=0,fog=0
let reflectionSheet,approach=0,bend=0,wetGrass=0,across=0,returning=0,meadow,dropSpot=null
const offset=id=>wrap(id-phase+1.5)-1.5
const rgb=(a,k=1)=>'rgba('+round(a[0])+','+round(a[1])+','+round(a[2])+','+k+')'
const mix=(a,b,k)=>a.map((v,i)=>lerp(v,b[i],k))
const grad=(ctx,y,h,...colors)=>{
 const g=ctx.createLinearGradient(0,y,0,h)
 colors.forEach((col,i)=>g.addColorStop(i/(colors.length-1),col))
 return g
}
// East landing, in bridge coordinates. The arch has levelled out by x = 226.
const eastX=232,ground=-21.65
function narrow(){return 1-smooth(.52,1.31,W/H)}
function closeScale(){return min(H*.0038,W*.0028)}
function prepare(){
 base=shore
 bridge={x:0,w:1,k:1}
 const d=min(px*1.2,2,Math.sqrt(1770000/W/(H*.52)))
 room.width=round(W*d);room.height=round(H*.52*d)
 const f=min(px*1.14,1.75,Math.sqrt(2290000/W/H))
 vergeCanvas.width=round(W*f);vergeCanvas.height=round(H*f)
 reflectionSheet=layer(vergeCanvas.width,vergeCanvas.height)
 bankArt=meadow=clouds=dropSpot=null
 orient()
}
function orient(){
 phase=s.phase
 const to=wrap(round(phase))
 if(to!==here){
   here=to;el.dataset.bank=places[here]
   if(!free&&!inMountain())ridgeStatus()
 }
 hour=wrap(phase)
 const band=(a,m,n,d)=>smooth(a,m,hour)*(1-smooth(n,d,hour))
 const small=narrow()
 approach=smooth(.01,1.05,hour)
 across=smooth(1.003,1.996,hour)
 returning=smooth(2.035,2.985,hour)
 green=band(.098,.97,1.091,1.83)
 wet=band(.16,.77,1.13,1.58)
 s.gate=band(.002,.86,2.13,2.995)
 s.rain=1-smooth(.12,1.65,hour)+smooth(2.37,3,hour)
 clear=band(1.23,1.96,2.08,2.885)
 fog=band(.003,.34,.377,.87)*.79+band(1.005,1.45,1.54,1.84)*.612+band(2.23,2.56,2.6,2.997)*.42
 sun=band(1.429,1.97,2.10,2.633)
 gleam=band(1.49,1.978,2.079,2.645)
 s.heat=clear
 s.dawn=.46*sun
 s.glint=1-band(.91,1.79,2.35,2.978)
 // The setting sun and the opening in the cloud converge onto the
 // same path of light that is already in the rain.
 const release=smooth(2.02,2.823,hour)
 s.lightX=lerp(.578,lerp(.426-.051*s.solar,.588,release),across)
 s.lightY=lerp(.569+s.solar*.095,.884,release)
 s.silver=band(1.28,1.92,2.41,2.94)*.61
 s.temporal=smooth(2.08,2.534,hour)
 const horizon=base+(.444-base)*approach*(1-returning)+.064*across*(1-returning)
 if(abs(shore-horizon)>.000001){
   shore=horizon
   el.style.setProperty('--horizon',100*shore+'%')
   skyAt=-1e4
 }
 bh=shore*H
 // Pass the end of the causeway. The pier stays to the left of our
 // course. Its apparent width is greatest when we are alongside.
 const distance=min(W*(.001225+.000501*small),H*.00189)
 const at=band(.071,1.037,1.15,1.94)
 const k=distance*(.361+.639*at)
 const yaw=smooth(.967,2.075,hour)
 bridge.k=k
 const landing=lerp(.623,.642,small)
 bridge.x=lerp(W*.478,W*landing-distance*eastX,approach)-W*(.563+.094*small)*yaw
 bridge.w=k*400
 bend=band(.649,2.01,2.09,2.766)
 wetGrass=band(1.385,1.975,2.33,2.94)
 room.hidden=s.gate<.00001
 vergeCanvas.hidden=bend<.0001||walk.shown>.28
}
function breeze(t){
 return (.31+green*.57-.08*clear)*(.78+.36*sin(1.32*t-.37)+.17*sin(2.87*t+.84)+.104*sin(4.62*t))
}
function advance(dt){
 const h=s.grab
 if(h&&h.goal!=null){
   const diff=h.goal-s.phase
   const rate=clamp(diff*12.5,-.544,.544)
   s.phase+=rate*min(.078,dt)
   h.velocity=rate
 }else if(s.flight){
   const f=s.flight
   f.age+=dt
   const p=clamp(f.age/f.duration)
   const u=p*p*(3-2*p)+f.slope*p*(1-p)**2
   s.phase=lerp(f.start,s.to,u)
   if(p===1){s.phase=s.to;s.flight=null}
 }
 if(s.grab?.axis!=='sun')s.solar=towards(s.solar,s.evening,4,dt)
 orient()
 followWind(dt)
 inkUI()
}
function settle(to,initial=0){
 if(s.flight&&to===s.to)return
 const delta=to-s.phase,d=abs(delta)
 s.to=to
 if(d<.00035){s.phase=to;s.flight=null}
 else{
   const duration=.17+3.94*d**.84
   s.flight={start:s.phase,age:0,duration,slope:clamp(initial*duration/delta,0,2.22)}
 }
 run()
}
function sunPos(){return [W*s.lightX,bh*s.lightY,min(W*.04,bh*.068)]}
function line(ctx,a,x,y,r){ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(x,y);ctx.lineWidth=r;ctx.stroke()}
function leaf(ctx,x,y,angle,length,width){
 const dx=cos(angle)*length,dy=sin(angle)*length
 ctx.beginPath();ctx.moveTo(x,y)
 ctx.quadraticCurveTo(x+dx*.4-dy*width,y+dy*.4+dx*width,x+dx,y+dy)
 ctx.quadraticCurveTo(x+dx*.5+dy*width*.45,y+dy*.5-dx*width*.45,x,y)
 ctx.fill()
}
// All shore measurements are in the same coordinates, from the middle of
// the span at water level. The arch, its hit region, its reflected type
// and the two abutments share this profile through every change in weather.
let bankArt=null
function top(x){
 const u=clamp(abs(x)/226)
 return -16-67*(.5+.5*cos(PI*u))**.83
}
function archPoint(u){
 const x=(u-.5)*400
 return [bridge.x+x*bridge.k,bh+top(x)*bridge.k]
}
function stone(g,rng){
 const pencil=(points,col,w)=>{
  g.beginPath()
  for(const [x,y] of points)g.lineTo(x,y)
  g.strokeStyle=col;g.lineWidth=w;g.stroke()
 }
 const path=(shift=0)=>Array.from({length:233},(_,i)=>{
  const x=-232+i*2
  return [x,top(x)+shift+noise(x*.223,4)*1.1+noise(x*.06,8)*1.3]
 })
 const arch=(a,inset=0)=>[-3+(108+inset)*cos(a),1+(63+inset)*sin(a)]
 // The soffit sits behind the stone rim. Its right edge is visible at this angle.
 g.beginPath();g.moveTo(-137,3);g.lineTo(-122,-44);g.lineTo(-3,-73);g.lineTo(126,-42);g.lineTo(134,3)
 g.ellipse(-12,3,103,61,0,2*PI,PI,true)
 g.closePath();g.fillStyle=grad(g,-67,0,'#17292a','#253c3d','#596460');g.fill()
 g.save()
 g.beginPath();g.moveTo(-232,3)
 for(const [x,y] of path(0))g.lineTo(x,y)
 g.lineTo(232,3);g.lineTo(105,3);g.ellipse(-3,1,108,63,0,tau,PI,true)
 g.closePath();g.clip()
 g.fillStyle=grad(g,-86,1,'#707b73','#495953','#273d3e','#243638')
 g.fillRect(-232,-94,464,99)
 for(let j=0;j<14;j++){
  for(let x=-240-rng()*18;x<233;){
   const y=-7*j,dx=10+20*rng()
   g.fillStyle=rgb(rng()<.43?[6,24,26]:[174,166,130],.04+rng()*.14)
   g.fillRect(x,y,dx-.6,6.3)
   if(rng()<.61)pencil([[x,y],[x+dx*.71,y-.69*rng()]],'#141e215b',.7)
   x+=dx
  }
 }
 for(let i=0;i<5200;i++){
  const x=rng()*468-234,y=-88*rng()
  g.fillStyle=rng()>.55?'#152c3177':'#b9b7983f'
  g.fillRect(x,y,.28+rng()*1.6,rng()**8*9+.94)
 }
 for(let i=0;i<37;i++){
  const a=PI+i*PI/37,d=(PI-.068)/37
  const points=[arch(a),arch(a,9),arch(a+d,9),arch(a+d)]
  g.beginPath();for(const [x,y] of points)g.lineTo(x,y)
  g.fillStyle=['#68746b','#7e8276','#656d61','#747e6e','#8f8f7b'][floor(rng()*5)]
  g.fill()
 }
 for(const shift of [1,9,11]){
  const pts=Array.from({length:105},(_,i)=>arch(PI+i*PI/104,shift))
  pencil(pts,shift===11?'#b8ac8d87':'#213234',shift===1?2:1.1)
 }
 pencil(path(6),'#1e302fbb',4.1)
 pencil(path(3),'#9b9c83',1.34)
 g.restore()
 // A low coping with worn, discontinuous edges. No repeated iron bars.
 for(let x=-222;x<222;){
  const dx=11+21*rng(),h=3.5+1.8*rng()
  const a=top(x),b=top(x+dx)
  pencil([[x,a-h/2],[x+dx,b-h/2]],rng()<.6?'#46544e':'#364642',h+1.4)
  pencil([[x,a-h],[x+dx-.31,b-h]],rng()<.48?'#b5ad92':'#d2c4a0',1.12)
  x+=dx
 }
 for(let i=0;i<230;i++){
  const x=474*(rng()-.5),y=top(x)-4
  if(x<201&&(abs(x)>110||rng()<.07)){
   g.fillStyle=rng()<.6?'#253c32':'#536047'
   leaf(g,x,y,-1.2-rng()*.4,1.1+rng()*4,.22+rng()*.07)
  }
 }
}
function verge(g,rng){
 const edge=x=>x<0?
   -(19+15*smooth(182,312,-x)+2.7*sin(x*.041)+3.5*sin(x*.092))*smooth(95,199,-x)*(1-.8*smooth(347,452,-x)):
   -(12+3.2*sin(x*.074)+19*smooth(270,350,x)+5*sin(.13*x)*smooth(256,320,x))*smooth(120,188,x)*(1-smooth(372,517,x))
 for(const sign of [-1,1]){
  const len=sign<0?460:520
  const yAt=i=>min(0,edge(i*sign)+5*noise(i*.017,8)+3.8*noise(i*.22,8))*(1-smooth(len-47,len,i))
  g.beginPath();g.moveTo(sign*106,3)
  for(let i=106;i<=len;i++)g.lineTo(sign*i,yAt(i))
  g.lineTo(sign*len,3)
  g.fillStyle=grad(g,-60,0,'#2a4238','#1f3532','#132a2e')
  g.fill()
  for(let i=0;i<440;i++){
    const d=110+(len-112)*rng(),x=d*sign
    const f=yAt(d)
    if(f>-1.1)continue
    const y=rng()*f
    const sz=(.4+rng()**2*1.3)*min(1,-f/18)
    g.save();g.translate(x,y);g.scale(sz,sz)
    g.beginPath();g.moveTo(-8,1);g.lineTo(-6,-2);g.lineTo(-1,-3.8);g.lineTo(6,-3.3);g.lineTo(10,1);g.closePath()
    g.fillStyle=rng()>.35?'#1d3333':'#122a2e'
    g.fill()
    g.strokeStyle=rng()>.5?'#7c806783':'#53605297'
    g.lineWidth=.6+rng()*.5
    g.beginPath();g.moveTo(-3,-3.2);g.lineTo(5,-3.5);g.stroke()
    g.restore()
  }
  for(let i=0;i<1550;i++){
    const t=116+(len-117)*rng(),x=t*sign,y=yAt(t)
    if(y>-2)continue
    const f=.56+.44*sin(1.7*t)*sin(.097*t)
    const r=f*(.27+rng()**2*3)*(1-.61*smooth(191,221,x)*(1-smooth(251,286,x)))
    g.fillStyle=['#324535','#46533e','#52604b','#192f2b','#667052'][floor(5*rng())]
    leaf(g,x,y+rng()*2,-2.7+rng()*2.5,r*3.1,.41)
  }
 }
}
// Low paving at the foot of the bridge. The old path levels here before
// running into grass. Its uppermost plane carries the weight of the skirt.
function landingStones(g,rng){
 const slab=(x,y,w,rise)=>{
   g.beginPath()
   g.moveTo(x-2,y+3);g.lineTo(x+2,y);g.lineTo(x+w-4,y+rise-.1)
   g.lineTo(x+w+.4,y+rise+2);g.lineTo(x+w-1,y+rise+8)
   g.lineTo(x+2,y+9);g.closePath()
   g.fillStyle=grad(g,y,y+10,'#657168','#3b4947','#1c3133');g.fill()
   g.strokeStyle='#253535';g.lineWidth=.66;g.stroke()
   g.beginPath();g.moveTo(x,y+2);g.lineTo(x+3,y-.43)
   g.lineTo(x+w-3,y+rise-.57);g.lineTo(x+w,y+rise+.7)
   g.lineTo(x+w-5,y+rise+1.21);g.lineTo(x+3,y+2.1)
   g.fillStyle='#999986';g.fill()
   g.strokeStyle='#d9c6a5a6'
   line(g,[x+4,y+.21],x+w-3,y+rise+.19,.79)
   for(let n=0;n<w*1.11;n++){
     const u=rng(),a=x+2+u*(w-5),b=y+rise*u+rng()*6+1
     g.fillStyle=rng()<.6?'#1e272a69':'#baba9b69'
     g.fillRect(a,b,rng()*3.83+.28,.17+rng()*.83)
   }
 }
 g.fillStyle=grad(g,-22,1,'#475352','#172e30')
 g.beginPath();g.moveTo(194,1);g.lineTo(211,-20);g.lineTo(251,-20)
 g.lineTo(285,-18);g.lineTo(306,1);g.fill()
 slab(209,ground+6,30,.21);slab(240,ground+6,34,.46)
 slab(201,-24.33,14,2.22);slab(216,ground,31,.04);slab(248,ground+.2,18,.6)
 slab(266,ground+1.3,22,1.48)
}

// Bark and stones are stationary. Only the shoots flex. Shorter shoots
// near a fork respond to wind sooner than the long wet tips.
function oldWillow(g){
 const stems=[],boughs=new Map()
 // A child limb starts on its parent's finished contour. Starting at
 // ideal control points would leave gaps where the trunk bends.
 function limb(P,r0,r1,children,l,maxY,seed,parent){
  const pts=[],grain=randomSource(277*seed+675)
  if(parent!=null){
    const distance=([x,y])=>(x-P[0])**2+(y-P[1])**2
    const base=boughs.get(parent).reduce((a,b)=>distance(a)<distance(b)?a:b)
    P[0]=base[0];P[1]=base[1]
    r0=min(r0,max(base[2]*1.07,1))
  }
  boughs.set(seed,pts)
  for(let i=0;i<=58;i++){
    const t=i/58,u=1-t
    const at=j=>P[j]*u**3+3*P[2+j]*t*u*u+3*P[4+j]*t*t*u+P[6+j]*t**3
    const width=lerp(r0,r1,t)*(.935+.066*sin(t*19+seed)+.127*noise(t*9,seed)+.086*noise(t*19,seed+7))
    const drift=smooth(0,.15,t)*min(1,r0*.146)
    pts.push([at(0)+drift*3.5*noise(t*6.14,9+seed),at(1)+drift*3.25*noise(t*8,seed),width])
  }
  g.lineCap='round'
  for(let i=1;i<pts.length;i++){
    const p=pts[i-1],[x,y,d]=pts[i]
    g.strokeStyle='#213536'
    line(g,p,x,y,d)
  }
  // Interrupted, tapering striations follow the branch tangent.
  const atSide=(i,z)=>{
    const [x,y,w]=pts[i],b=pts[min(i+1,58)],a=pts[max(i-1,0)]
    const dx=b[0]-a[0],dy=b[1]-a[1],k=w*z/(Math.hypot(dx,dy)||1)
    return [x+dy*k,y-dx*k]
  }
  for(let n=0;n<r0*3.3;n++){
    const z=grain()-.5,begin=floor(grain()*54),length=4+floor(21*grain()**2)
    g.strokeStyle=n%4===0?'#9f986338':n%3?'#0c1b21a8':'#7387812e'
    g.beginPath();g.lineWidth=.23+grain()**2*min(1.5,.062*r0)
    for(let i=begin;i<=min(58,begin+length);i++){
      const [x,y]=atSide(i,z+.042*sin(i*.34+n))
      g.lineTo(x,y)
    }
    g.stroke()
  }
  if(r0>6)for(let n=0;n<23*r0;n++){
    const z=grain()-.5,i=floor(57*grain())
    const [x,y]=atSide(i,z)
    g.fillStyle=n%4?'#0a171859':'#afb17d50'
    g.fillRect(x,y,.24+grain()*.89,.29+2.1*grain()**3)
  }
  // A few thin, longer curtains among the shorter shoots.
  for(let i=0;i<children;i++){
    const t=(i+grain()*.9)/children
    const [x,y]=pts[floor(58*t)]
    const len=min(maxY-y,l*(.2+.89*grain()**1.12)*(.58+.42*t))
    if(len<9)continue
    stems.push({x,y,len,lag:grain()*1.9+x*.008,lean:.262*grain()-.15,
      thick:.52+.48*grain(),tint:floor(grain()*5),count:ceil(len/6.9)})
  }

  return pts[pts.length-1].slice(0,2)
 }
 // Trunk, exposed roots and the two crowns. The low elbow at its left
 // carries a single long switch. Return the actual noisy bark endpoint.
 limb([350,-14,382,-71,329,-102,337,-148],38,22,0,0,0,4)
 limb([353,-44,339,-23,325,-28,294,-14],14,1,0,0,0,5,4)
 limb([357,-41,374,-39,398,-27,419,-17],17,1.3,0,0,0,6,4)
 limb([345,-94,352,-139,435,-138,442,-231],18,3,15,107,-59,14,4)
 limb([336,-143,310,-191,400,-257,337,-327],21,9,8,124,-124,7,4)
 limb([347,-315,305,-348,355,-373,287,-406],9,.8,8,99,-201,83,7)
 limb([349,-230,399,-300,466,-285,491,-345],14,3,16,128,-125,15,7)
 limb([346,-221,291,-275,235,-298,146,-276],14,4,21,133,-148,19,7)
 limb([267,-267,206,-309,211,-343,146,-326],8,1,16,104,-200,16,19)
 limb([357,-173,431,-204,470,-175,497,-237],8,3,15,159,-26,21,7)
 limb([439,-192,467,-175,521,-187,550,-167],5,1,14,143,-21,8,21)
 limb([391,-148,423,-139,463,-122,495,-154],7,1,13,142,-18,49,14)
 limb([336,-150,297,-206,267,-229,189,-215],17,5.1,12,96,-137,9,4)
 limb([263,-212,205,-170,169,-207,100,-171],6,.7,18,102,-92,38,9)
 limb([218,-216,179,-199,141,-205,102,-239],6,1.1,10,113,-119,12,9)
 limb([121,-226,96,-243,37,-202,17,-230],4,.6,10,99,-100,61,12)
 limb([184,-214,143,-229,141,-263,91,-256],4.2,1,6,105,-127,11,9)
 limb([342,-123,322,-154,291,-127,298,-112],7,.7,9,57,-51,27,4)
 limb([352,-126,397,-219,417,-176,456,-209],11,1.9,14,147,-14,56,4)
 limb([346,-177,326,-171,308,-164,266,-160],8,2.7,4,54,-99,63,7)
 const fork=limb([267,-160,259,-158,263,-142,267,-136],2.6,.84,0,0,0,71,63)
 limb([281,-162,248,-158,218,-135,177,-163],3.4,.85,10,63,-111,50,63)
 limb([322,-202,288,-202,246,-159,200,-189],6.5,.6,7,55,-124,43,9)
 limb([404,-201,498,-240,465,-216,530,-245],5,.7,10,169,-44,96,21)
 limb([352,-275,281,-296,336,-345,241,-327],7,1,12,140,-178,98,7)
 limb([329,-368,258,-380,237,-355,198,-365],7,.7,15,123,-229,78,83)
 limb([199,-362,167,-369,129,-399,93,-368],3.3,.7,11,116,-222,73,78)
 limb([153,-279,93,-258,72,-295,37,-282],4,1,12,95,-187,86,19)
 limb([433,-165,504,-142,488,-81,533,-100],4,1.2,9,96,-5,13,14)
 limb([344,-172,392,-237,464,-202,459,-147],8,1.1,13,105,-34,157,7)
 limb([395,-184,413,-190,446,-208,497,-158],4,.7,12,125,-44,184,21)
 limb([380,-146,387,-125,425,-116,456,-91],4,.7,6,84,-19,58,14)
 limb([118,-180,107,-159,76,-197,46,-173],2.6,.3,7,84,-89,122,38)
 limb([334,-124,320,-88,302,-107,298,-84],4,.4,8,53,-39,68,4)
 limb([450,-294,379,-264,420,-340,473,-389],7,.7,18,157,-155,84,15)
 limb([310,-319,245,-310,211,-234,168,-258],5,.9,14,118,-133,158,98)
 limb([330,-369,388,-370,388,-396,439,-413],4.6,.6,15,140,-274,182,83)
 limb([218,-216,145,-213,127,-181,145,-152],3.7,.6,8,83,-106,192,9)
 limb([321,-361,326,-422,227,-404,145,-425],6,1.2,19,164,-282,224,83)
 limb([274,-407,244,-419,228,-376,86,-386],3.8,.4,12,109,-292,225,224)
 limb([313,-396,381,-450,329,-453,395,-478],4.2,.7,12,129,-298,230,224)
 limb([346,-406,423,-405,465,-341,516,-390],4.6,.7,15,131,-280,235,182)
 limb([283,-304,247,-299,219,-341,160,-287],3.6,.6,16,103,-202,237,98)
 limb([113,-274,84,-265,70,-235,27,-246],2.6,.6,7,109,-134,167,86)
 limb([309,-376,251,-444,211,-358,161,-339],3.4,.32,14,105,-225,364,78)
 limb([263,-310,222,-321,207,-290,129,-308],3,.3,15,101,-209,365,98)
 limb([349,-392,381,-337,432,-329,480,-263],4,.65,15,147,-224,369,182)
 limb([313,-391,246,-457,215,-414,173,-449],5,1.2,12,134,-260,370,83)
 limb([298,-417,355,-443,379,-401,409,-419],4,.6,11,124,-292,374,230)
 // A quiet interval around the nape, even as a gust bows the canopy.
 for(const shoot of stems){
   if(shoot.x>193&&shoot.x<285){
     shoot.len=min(shoot.len,max(12,-110-shoot.y))
     shoot.count=ceil(shoot.len/7)
   }
   if(shoot.x>=285&&shoot.x<330)shoot.lean+=.072
 }
 const lowest=stems.filter(p=>p.x>91&&p.x<169).sort((a,b)=>(b.y+b.len)-(a.y+a.len))[0]
 if(lowest)lowest.tip=true
 return {stems,fork}
}

function makeBank(){
 const rng=randomSource(1965)
 const scale=min(3.45,max(1.8,closeScale()*room.width/W))
 const left=460,h=492
 const fixed=layer(ceil((left+566)*scale),ceil(h*scale))
 const g=fixed.getContext('2d')
 g.setTransform(scale,0,0,scale,left*scale,h*scale)
 stone(g,rng)
 const {stems,fork}=oldWillow(g)
 landingStones(g,rng)
 verge(g,rng)
 return {stems,fork,fixed,left,h,scale}
}
function foliage(g,t,stems){
 const breath=-breeze(t)*.227
 const leaves=['#526b4b','#3a5340','#606b3f','#233f37','#354837']
 g.lineCap='round'
 for(const p of stems){
  const n=p.count
  const z=.68+.26*sin(t*.93-p.lag)+.38*sin(t*1.47-p.lag*.54)
  const touch=hold.amount*exp(-((p.x-hold.x)**2)/2200)
  const wave=hold.release>0?sin(hold.release*9.2)*exp(-hold.release*2.55)*.23*exp(-((p.x-hold.x)**2)/3500):0
  const dx=lerp(p.lean+breath*z,hold.angle,touch)+wave
  const tone=leaves[p.tint]
  g.fillStyle=g.strokeStyle=tone
  g.lineWidth=.77*p.thick
  g.beginPath()
  g.moveTo(p.x,p.y)
  const len=p.len*(1-.47*dx*dx)
  g.bezierCurveTo(p.x+p.lean*len*.46,p.y+len*.29,p.x+dx*len*.48,p.y+len*.68,p.x+dx*len,p.y+len)
  g.stroke()
  for(let i=1;i<=n;i++){
   const u=i/n
   const way=i%2===0?-1:1
   const x=p.x+len*(1.38*p.lean*u*(1-u)**2+dx*u*u*(1.44-.44*u))
   const y=p.y+len*(.87*u+.30*u*u-.17*u**3)
   const flick=.16*sin(19*u+p.lag+t*1.6)
   leaf(g,x,y,1.56+way*(.47+flick)-dx-.07,7.1+p.thick*5.4+2.5*sin(i*7+p.x),.109)
  }
  p.curve=dx;p.height=len;p.low=p.y+len
  if(p.tip)tip=[p.x+dx*len,p.low]
 }
}
// A held spray is still for an instant. The wind continues in the rest
// of the tree. Wind, not a new destination, takes over on release.
let tip=null
const hold={amount:0,x:0,angle:0,release:0,gather:0,tipLift:0,velocity:0,letGo:-20,open:0}
let drop=null,priorHour=first,lastDrop=-10
function twigAt(X,Y){
 if(!bankArt)return
 const x=(X-bridge.x)/bridge.k,y=Y/bridge.k
 if(x<6||y>-32)return
 let found,dist=12
 for(const shoot of bankArt.stems){
   if(y<shoot.y-3||y>shoot.low+11||!shoot.low)continue
   const u=clamp((y-shoot.y)/(shoot.low-shoot.y))
   const at=shoot.x+shoot.height*(1.38*shoot.lean*u*(1-u)**2+shoot.curve*u*u*(1.44-.44*u))
   const d=abs(x-at)
   if(d<dist){dist=d;found=shoot}
 }
 return found
}
function followWind(dt){
 const gathered=s.grab?.hit==='sprig'&&!s.grab.axis
 hold.gather=towards(hold.gather,gathered?1:0,gathered?5.2:2.8,dt)
 // A damped return. Keep its period stable across frame rates.
 if(hold.tipLift||hold.gather||hold.velocity){
   for(let remaining=dt;remaining>0;remaining-=.014){
     const d=min(.014,remaining)
     hold.velocity+=((hold.gather-hold.tipLift)*72-9.1*hold.velocity)*d
     hold.tipLift+=hold.velocity*d
   }
   if(hold.gather<.0001&&abs(hold.tipLift)+abs(hold.velocity)<.0001)hold.gather=hold.tipLift=hold.velocity=0
 }
 const age=weatherClock-hold.letGo
 const freed=smooth(0,.36,age)*(1-smooth(2.39,3.69,age))
 hold.open=towards(hold.open,gathered?0:freed,gathered?11:12,dt)
 const held=s.grab?.hit==='shoot'&&!s.grab.axis
 hold.amount=towards(hold.amount,held?1:0,14,dt)
 if(hold.release>0)hold.release=hold.release>2.3?0:hold.release+dt
 if(walk.depth||hour<.45||hour>1.37){drop=null;tip=null;hold.letGo=-20;hold.open=0}
 if(wet>.94&&!held&&weatherClock-lastDrop>5.9)fallAway()
 if(priorHour<2.35&&hour>=2.35&&hour<2.6&&!walk.depth)impact=weatherClock
 priorHour=hour
}
function fallAway(shoot){
 if(!tip||weatherClock-lastDrop<.85||walk.depth||pane||modal())return
 const [x,y]=shoot?[shoot.x+shoot.curve*shoot.height,shoot.low]:tip
 drop={start:weatherClock,x,y,hit:false}
 lastDrop=weatherClock
}
function drizzle(){
 lastRain()
 lastBlossom()
 if(!drop||walk.depth||pane||modal())return
 const age=weatherClock-drop.start
 if(age>2.13){drop=null;return}
 const k=bridge.k
 const from=landscapePoint([bridge.x+k*drop.x,bh+k*drop.y])
 const water=landscapePoint([bridge.x+k*(drop.x+3),bh+k*38])
 const duration=clamp(.23+sqrt(abs(drop.y))*.018,.28,.62)
 const d=clamp(age/duration)
 paint.save()
 paint.globalAlpha=1
 if(d<1){
  paint.fillStyle='rgba(244,251,241,.81)'
  paint.beginPath();paint.ellipse(lerp(from[0],water[0],d),lerp(from[1],water[1],d*d),1,1.2+1.7*d,0,0,tau);paint.fill()
 }else{
  const [x,y]=water
  if(!drop.hit){dropScreen(water,.52);drop.hit=true}
  for(let i=0;i<2;i++){
   const t=clamp((age-duration-i*.14)/1.31)
   if(t<=0||t>=1)continue
   const r=2+(1-(1-t)**2)*clamp(54*k,28,74)
   paint.globalAlpha=(1-t)**1.48*.68
   paint.lineWidth=.78;paint.strokeStyle='#d1e3dc'
   paint.beginPath();paint.ellipse(x,y,r,.19*r,0,0,tau);paint.stroke()
  }
 }
 paint.restore()
}

const glow=(g,x,y,w,h,color,opacity)=>{
 if(opacity<.002)return
 g.save();g.translate(x,y);g.scale(w,h)
 const light=g.createRadialGradient(0,0,0,0,0,1)
 light.addColorStop(0,rgb(color,opacity))
 light.addColorStop(.45,rgb(color,opacity*.46))
 light.addColorStop(1,rgb(color,0))
 g.fillStyle=light;g.fillRect(-1,-1,2,2)
 g.restore()
}
// Keep a single silhouette. As the eye turns towards the bend, reframe the
// same ridge in the sky, the solar occlusion mask and the reflection.
function valley(){
 // A distant headland moves only a fraction of the distance of the
 // bridge. The notch behind the figure becomes the gap for the sun.
 const towardsBank=approach*(1-returning)
 const width=W*(1+(.185+.488*across)*towardsBank)
 const aim=lerp(.617,lerp(.606,.461,across),towardsBank)
 const x=clamp(W*aim-width*.617,W-width,0)
 const h=lerp(bh,lerp(H*(base+.015),H*.321,across),towardsBank)
 return [x,bh-h,width,h]
}
// Interaction and type follow the visible silhouette, including on return.
function ridgeY(x){
 if(s.gate<.00001)return bh*skyline[round(clamp(x/W)*(skyline.length-1))]
 const [left,y,width,height]=valley()
 const u=clamp((x-left)/width)
 return y+height*skyline[round(u*(skyline.length-1))]
}
function rangeView(g){
 const [x,y,w,h]=valley()
 if(y>.001)g.drawImage(air,0,0,air.width,1,x,0,w,y+1)
 g.drawImage(air,x,y,w,h)
}
function atmosphere(g){
 const blueHour=smooth(2.12,2.51,hour)*(1-smooth(2.51,2.952,hour))
 const dusk=clamp(clear+.28*blueHour)
 const cl=clamp(green+.19*blueHour)
 const colors=[[86,127,139],[189,209,202],[236,224,182]].map((c,i)=>{
   const warm=[[65,90,110],[184,164,134],[243,211,150]][i]
   const late=[[78,101,132],[195,164,162],[255,197,141]][i]
   return rgb(mix(mix(c,warm,dusk),late,.695*blueHour))
 })
 g.save()
 g.globalAlpha=clamp(.41*cl+.51*dusk+.79*blueHour)*s.gate
 g.fillStyle=grad(g,0,bh,...colors);g.fillRect(0,0,W,bh)
 g.globalAlpha=s.gate*.21
 g.globalCompositeOperation='multiply'
 g.fillStyle=grad(g,0,bh,'#617785','#f5e4ce','#64746e');g.fillRect(0,0,W,bh)
 g.restore()
 const disc=(x,y,R,strength)=>{
  if(strength<.002)return
  const ry=R*shore/max(.01,walk.waterline||shore)
  const haze=[255,231,161]
  glow(g,x,y,R*12,ry*9,haze,strength*.73)
  glow(g,x,y,R*2.3,ry*2.45,haze,strength*.76)
  g.save()
  g.globalAlpha=strength
  g.beginPath();g.ellipse(x,y,R,ry,0,0,tau)
  g.fillStyle=grad(g,y-ry,y+ry,'#fffde7','#ffe7a3')
  g.fill()
  g.globalAlpha=strength*.3
  g.drawImage(mistField,-W*(.24+.14*sin(weatherClock*.05)),y-2.6*ry,W*1.46,ry*5.2)
  g.restore()
 }

 const radius=sunPos()[2]
 disc(W*s.lightX,bh*s.lightY,radius,sun*.85)
 // Place the actual ridges of the base landscape in front of the disc.
 g.save()
 g.beginPath();g.moveTo(0,bh)
 const [sx,sy,sw,sh]=valley()
 for(let i=0;i<skyline.length;i++)g.lineTo(sx+i*sw/(skyline.length-1),sy+sh*skyline[i])
 g.lineTo(sx+sw,bh);g.closePath();g.clip()
 g.globalAlpha=clamp(.77*cl+.62*dusk+.28*blueHour)*s.gate
 rangeView(g)
 g.globalCompositeOperation='multiply'
 g.fillStyle=rgb(mix([163,193,177],[198,163,120],dusk))
 g.globalAlpha=s.gate*clamp(.49*green+.68*dusk+.61*blueHour)
 g.fillRect(0,0,W,bh)
 g.globalCompositeOperation='source-over'
 g.globalAlpha=s.gate*(.18*green+.10*dusk)
 g.fillStyle=grad(g,0,bh,...colors)
 g.fillRect(0,0,W,bh)
 g.restore()
 glow(g,W*s.lightX,bh*.59,W*.421,bh*.67,[255,226,170],(.36*clear+.16*blueHour))
 glow(g,W*s.lightX,bh*.76,W*.52,bh*.24,[252,174,127],blueHour*.42)
 g.save()
 g.globalAlpha=s.gate*(.29*green+.18*clear+.13*blueHour)
 g.drawImage(mist,W*(-.17+.11*sin(weatherClock*.067)),bh*.56,W*1.38,bh*.52)
 g.restore()
}
// The arm, live willow, pointer and reflection use the same shore coordinates.
const figureSize=()=>.334+.129*narrow()
let grip=null
const shootLine=[]
function overSprig(u,v){
 if(!grip)return false
 if(Math.hypot(u-grip[0],v-grip[1])<max(12,20/bridge.k))return true
 const r=max(6.1,9.6/bridge.k)
 return shootLine.some(([x,y])=>abs(u-x)<r&&abs(v-y)<r)
}
// The willow remains rooted at the lowest visible fork. Only the short
// bit in her grasp is still. When it slips free, tension in the bent shoot
// carries it out and the breeze gradually brings it within reach again.
function longSwitch(g,t,hand){
 const [x,y]=bankArt.fork
 const age=max(0,t-hold.letGo),wind=breeze(t-.17)
 const easeOut=hold.open,lag=hold.gather-hold.tipLift
 const flex=exp(-1.54*age)*sin(5.91*age)
 const pull=hold.gather,scale=figureSize()
 const u=lerp(hand[0],x+6.5-9*wind+2.1*sin(2*t)+flex*21,easeOut)
 const v=lerp(hand[1],ground-104*scale,easeOut)
 const L=v-y,dx=u-x
 const bow=8.2-5.2*wind+2.72*sin(2.1*t)+4.45*pull
 const lean=.15*dx/L-.051-.12*wind+.044*sin(2.73*t)+.195*lag
 const tail=2.87+4.65*sin(2.18*t-.55)-3.66*breeze(t-.47)+8*lag-12*flex*easeOut
 // Walk both curves in order, keeping the distances to the leaves fixed
 // as the fingers slide a little higher along the stem.
 shootLine.length=0
 let length=0
 function arc(ax,ay,bx,by,cx,cy,ex,ey,n){
   for(let i=1;i<=n;i++){
     const p=i/n,q=1-p
     const X=ax*q**3+3*bx*p*q*q+3*cx*q*p*p+ex*p**3
     const Y=ay*q**3+3*by*p*q*q+3*cy*q*p*p+ey*p**3
     const prev=shootLine[shootLine.length-1]
     length+=Math.hypot(X-prev[0],Y-prev[1])
     shootLine.push([X,Y,length])
   }
 }
 shootLine.push([x,y,0])
 arc(x,y,x+bow,y+L*.31,u-lean*L*.24,v-L*.24,u,v,36)
 const remaining=clamp(103-length,14,32)
 const span=sqrt(max(4,remaining**2-.71*tail**2))
 arc(u,v,u+lean*span*.38,v+span*.38,u+tail*.4,v+span*.87,u+tail,v+span,13)
 g.save()
 g.lineCap='round';g.lineJoin='round'
 g.strokeStyle='#364e36'
 for(let i=1;i<shootLine.length;i++){
   const [a,b,d]=shootLine[i]
   line(g,shootLine[i-1],a,b,.83-.48*smooth(58,104,d))
 }
 let j=1
 for(let i=0;i<21;i++){
   const d=3+i*5.37+1.25*sin(i*4.53)
   while(j<shootLine.length&&shootLine[j][2]<d)j++
   if(j===shootLine.length)break
   const [a,b,l]=shootLine[j-1],[c,e,k]=shootLine[j]
   const f=clamp((d-l)/max(.0001,k-l))
   const X=lerp(a,c,f),Y=lerp(b,e,f)
   const side=i%2===0?-1:1
   const local=smooth(.7,9,Math.hypot(X-hand[0],Y-hand[1]))
   const tilt=.23*sin(2.73*t-d*.045)+.16*sin(i*3.35)+wind*.17
   const angle=Math.atan2(e-b,c-a)+side*(.49+.147*sin(i*1.31))+tilt*local
   const size=(10.2+1.86*sin(i*1.91))*(1-.21*smooth(81,103,d))*(.48+.52*local)
     *(1-.31*(1-smooth(0,25,abs(Y-hand[1]+14)))*(side>0?1:0))
   const offset=size*(.095*side+.11*sin(i*2.63))
   g.save();g.translate(X,Y);g.rotate(angle)
   g.beginPath();g.moveTo(0,0)
   g.quadraticCurveTo(.39*size,offset-size*.122,size,offset*1.05)
   g.quadraticCurveTo(.4*size,offset+size*.095,0,0)
   g.fillStyle=['#53683e','#748047','#424e2d','#698045','#324d37'][i%5]
   g.fill();g.restore()
 }
 g.restore()
}

// Seen from behind her right shoulder. The skirt is at rest all along
// the landing. Only the split overlayer, light sleeve and loose hair lift.
function atTheBridge(g,t){
 const wind=breeze(t),f=figureSize(),take=hold.gather,open=hold.open
 const flutter=sin(1.85*t-.8)+.46*sin(3.8*t)
 const glance=(.71*smooth(.3,1.03,sin(t*.587-.8))+.1)*(1-take)
 const look=clamp(glance+.8*open)
 const hem=-30-4.6*wind+.6*flutter,train=hem+3-10*wind+2.1*flutter
 const x=43.4+1.56*sin(t*.83)*(1-take)-7.8*take-8.6*open
 const y=-102-10.2*take+.74*sin(t*2.09)*(1-take)+8*open
 grip=[eastX+x*f,ground+y*f]
 const silk='#f8eaca',hair='#17282c'
 const shape=(d,color,w=0)=>{
   const path=new Path2D(d)
   if(w){g.strokeStyle=color;g.lineWidth=w;g.stroke(path)}
   else{g.fillStyle=color;g.fill(path)}
 }
 const wash=(x1,y1,x2,y2,...colors)=>{
   const fill=g.createLinearGradient(x1,y1,x2,y2)
   colors.forEach((c,i)=>fill.addColorStop(i/(colors.length-1),c))
   return fill
 }
 g.save()
 g.translate(eastX,ground);g.scale(f,f)
 g.lineCap='round';g.lineJoin='round'
 shape('M-42 0 Q-18 -4 19 -1 Q24 1 18 2 Q-20 4 -42 0','#12272bb5')
 shape('M1 -7 Q10 -5 15 -3 Q19 -2 17 .3 L3 .6Z','#273036')
 const skirt='M-13 -100 C-15 -78 -13 -40 '+hem+' -4 Q-20 0 -13 -1 Q-5 2 1 -.4 Q7 1 17 -2 C13 -23 19 -70 11 -103Z'
 shape(skirt,'#553e37',1.6)
 shape(skirt,wash(-26,-42,16,-35,'#965753','#754344','#ad5f51','#6c4241','#ad6253','#cf8067'))
 shape('M-10 -81 Q-13 -29 -26 -4 L-23 -4 Q-10 -21 -10 -81 M-6 -52 Q-7 -18 -14 -2 L-7 -2 Q-4 -33 -6 -52 M8 -51 L6 -2 L10 -4Z','#643b42bf')
 shape('M-9 -72 Q-12 -20 -20 -5 M-6 -54 L-10 -3 M3 -57 Q4 -25 1 -3 M13 -36 L15 -5','#f4bf988b',1.11)
 shape('M'+(hem+1.8)+' -6 Q-20 -2 -13 -3 Q-6 -1 1 -3 Q7 -1 16 -4','#f3c688ae',1.04)
 // Far shoulder and the far sleeve folding away from the viewer.
 shape('M-10 -127 Q-18 -125 -17 -111 Q-17 -97 -22 -74 Q-21 -67 -13 -65 L-3 -76 L0 -114Z','#536e6c')
 shape('M-12 -125 C-20 -121 -13 -94 -21 -74 L-14 -70 L-9 -87 L-2 -117Z',wash(-19,-112,-9,-108,'#cad1ba','#809e93','#586e71'))
 shape('M-16 -113 Q-17 -97 -16 -85 M-20 -74 L-14 -72','#eedeb88f',1.09)
 // The wide, almost unbroken back panel and visible nape establish her
 // bearing. The near sleeve crosses their edge from shoulder to wrist.
 const rear='M-4 -132 Q-11 -131 -15 -125 C-17 -117 -11 -103 -12 -93 C-13 -73 '+(train+11)+' -37 '+train+' '+(-27-3*wind)+' Q-19 -26 -9 -23 Q-4 -24 2 -20 Q9 -45 10 -78 Q12 -47 9 -24 L16 -22 Q12 -55 15 -75 Q14 -93 17 -113 Q18 -122 7 -130Z'
 shape(rear,'#435858',1.67)
 shape(rear,wash(-25,-86,15,-77,'#ebdfc2','#b3c7b7','#819f9b','#63838a','#96b1a8','#d4d8c1'))
 shape('M-11 -115 Q-8 -103 4 -96 Q-6 -101 -11 -115 M-14 -118 Q-10 -98 -9 -78 Q-6 -93 -14 -118 M-9 -88 Q-12 -55 '+(train+5)+' -29 Q-12 -37 -9 -88 M-4 -73 Q-3 -50 -9 -25 Q-1 -33 -4 -73','#d4ddc597')
 shape('M-9 -115 Q-6 -100 11 -92 M-11 -90 C-16 -62 '+(train+17)+' -41 '+(train+7)+' -32 M-1 -85 Q1 -58 -4 -32 M8 -92 L4 -35','#3b626453',1.12)
 shape('M-7 -112 C1 -104 3 -112 7 -106 M-13 -123 Q-13 -107 -2 -99 M'+(train+2)+' '+(-29-3*wind)+' Q-18 -26 -10 -25 Q-5 -26 1 -22','#efe2c781',1.1)
 shape('M-4 -141 L-5 -129 Q3 -123 8 -129 L9 -140Z',wash(-3,-136,9,-130,'#916951','#cca07e','#f2ccaa'))
 shape('M-10 -130 L-5 -134 Q1 -129 8 -132 L12 -127 Q3 -123 -10 -130',silk)
 shape('M-15 -124 Q-13 -129 -8 -131 Q2 -126 10 -130 L14 -124 Q5 -119 -15 -124','#8da59d')
 shape('M-10 -130 Q1 -125 9 -129','#ece9d3',1.45)
 g.save()
 // Only a sliver of cheek shows beyond the temple, even as she lifts her eyes.
 g.translate(1.34+1.51*take-.74*look,-137+.77*take-.6*look)
 g.rotate(.15+.027*wind+.108*take-.19*look+.014*sin(t*1.813))
 shape('M-1 -8 Q0 -19 9 -16 Q13 -12 12 -7 L13.2 -4.2 L12 -3 L11.9 -.5 Q11 3 9.6 3 Q5 3 1 0Z','#8e6d56',.91)
 shape('M-1 -8 Q0 -19 9 -16 Q13 -12 12 -7 L13.2 -4.2 L12 -3 L11.9 -.5 Q11 3 9.6 3 Q5 3 1 0Z',wash(3,-6,12,-4,'#a77a62','#d3a27e','#f3cdac'))
 shape('M10 -1 L11.7 -.8','#a25245',.82)
 shape('M8.4 -7.5 Q10 -6 11 -7','#644137',.76)
 // The loop of the high chignon is broadest from this angle.
 shape('M-9 -15 C-20 -24 -16 -34 -9 -35 C0 -37 7 -31 4 -19 L-1 -21 C-3 -29 -12 -30 -9 -26 Q-8 -23 -4 -20Z',hair)
 shape('M-13 -24 C-18 -33 -4 -39 2 -29 C-5 -35 -14 -34 -13 -24 M-10 -27 Q-6 -24 -5 -19','#506160')
 shape('M5 -1 C2 2 -12 2 -14 -8 C-20 -11 -19 -17 -15 -19 Q-9 -24 3 -21 Q12 -19 12 -12 Q10 -15 9 -13 Q8 -9 9 -5 Q5 -9 5 -1Z',hair)
 shape('M-13 -6 C-12 -16 -5 -21 5 -20 C-3 -18 -10 -14 -13 -6 M-8 -2 Q-9 -12 6 -18 Q-6 -10 -8 -2 M-16 -13 Q-13 -19 -7 -19 Q-11 -17 -16 -13 M-6 -1 Q-3 -9 5 -11 Q0 -9 -6 -1','#3c5053')
 shape('M-21 -20 L7 -15','#c9a16c',1.42)
 shape('M-16 -19 Q-23 -21 -21 -18 Q-21 -16 -17 -17 Q-17 -12 -14 -15 Q-10 -16 -13 -18 Q-9 -23 -14 -21 Q-16 -25 -17 -22Z','#e4c598')
 shape('M-17 -18 Q-17 -22 -14 -19 Q-12 -16 -17 -18','#ab5841')
 shape('M5 -7 Q7 -8 7 -4 Q5 -2 5 -7','#e0ad88')
 shape('M6 -4 L6.6 .8','#d7af68',.86)
 shape('M6 -.3 Q9 1 7 3 Q4 2 6 -.3',silk)
 shape('M-12 -5 Q-9 4 '+(-15-5*wind)+' 6 M-8 -3 Q-9 4 -13 5 M7 -13 Q10 -6 8 -2',hair,.83)
 g.restore()
 // Right elbow, sleeve and palm. Keep the thumb in front of the shoot.
 const cx=x-8,cy=y+4
 const sleeve='M9 -125 C17 -124 17 -102 21 -94 Q21 -94 '+(cx-1)+' '+(cy-4)+' l4 16 Q21 -77 15 -73 C6 -68 5 -82 5 -94 Q3 -114 9 -125'
 shape(sleeve,'#476363',1.51)
 shape(sleeve,wash(6,-107,24,-112,'#517479','#809d9b','#b9c7b6','#e5dec4'))
 shape('M7 -107 Q5 -100 10 -87 Q10 -93 7 -107 M9 -83 Q21 -87 '+(cx-1)+' '+(cy+6)+' L'+(cx+1)+' '+(cy+9)+' Q21 -82 9 -77 M9 -122 Q6 -113 14 -108Z','#4b686459')
 shape('M8 -120 Q10 -106 18 -98 M9 -94 Q11 -87 17 -89 M9 -80 Q20 -83 '+(cx+1)+' '+(cy+5),'#eee7ca91',1.41)
 shape('M'+(cx-3)+' '+cy+' l4 -3 l3 14 l-4 2Z','#4e726a')
 shape('M'+(cx-.8)+' '+(cy-2)+' l2 -.6 l3.2 13.1 l-2.1 1.2Z',silk)
 g.save();g.translate(x,y)
 shape('M-9 2 Q-5 1 -2 -3 L3 -5 L3 -2 Q4 2 -5 5 L-8 6Z','#8f644b',1.11)
 shape('M-9 2 Q-5 1 -2 -3 L3 -5 L3 -2 Q4 2 -5 5 L-8 6Z','#e6b190')
 g.restore();g.restore()
 longSwitch(g,t,grip)
 g.save();g.translate(...grip);g.scale(f,f)
 shape('M-6 3 Q-3 1 -2 -1 L3 -2 L3 .2 L-2 2 L-6 5Z','#fed3ac')
 shape('M-2 2 L2 1','#b98865',.78)
 shape('M-3 1 L-.5 -2 L'+(3+open*2)+' '+(-3-open*2.3),'#f4c39b',1.48)
 g.restore()
}

// A remnant of red is already on the stream. Its drift continues while
// the visitor holds the branch. Nothing is generated by the gesture.
function lastBlossom(){
 if(!wet||walk.depth||pane||modal())return
 const cycle=weatherClock*.071+.061
 const u=cycle%1
 const opacity=wet*smooth(0,.2,u)*(1-smooth(.81,1,u))
 const k=bridge.k
 const x=eastX+76-158*u+2.7*sin(14*u)
 const y=34+15*u+sin(9*u)+.62*sin(u*46)
 const [sx,sy]=landscapePoint([bridge.x+k*x,bh+k*y])
 const tip=.16+.14*cos(31*u)
 paint.save()
 paint.translate(sx,sy);paint.scale(k,k)
 paint.globalAlpha=opacity*.56
 paint.strokeStyle='#333834'
 line(paint,[-3.2,1.4],3.4,1.28,1.26)
 paint.globalAlpha=opacity*.97
 paint.fillStyle='#a24c43'
 leaf(paint,-2,0,-tip,6.7,.38)
 paint.fillStyle='#e69d80'
 leaf(paint,-2.6,.5,tip-2.8,4.1,.42)
 paint.strokeStyle='#fad6ac'
 line(paint,[-.7,-.36],2,-.92,.81)
 paint.restore()
}

// A small ledge jutting out over the water, beyond the far mouth of the arch.
// Anchor the blades to the same irregular edge used for the damp stone.
function seedMeadow(){
 const rng=randomSource(29381)
 const plants=[],seeds=[],stones=[]
 const edge=x=>.007+x*.23+.048*sin(4.12*x)+.168*exp(-((x-.78)**2)*21)+.024*sin(x*18-1)+.019*turbulence(44*x,39,4)
 for(let i=0;i<341;i++){
   const x=i/304,y=edge(x)
   for(let j=0;j<4;j++){
     const depth=rng()
     const size=.002+.015*rng()**3
     stones.push({x,y:y*(1-depth),size,angle:2*rng()-1,c:floor(4*rng()),moss:depth<.1})
   }
 }
 const clumps=[[.092,.105,12],[.173,.156,14],[.23,.117,11],[.312,.262,18],[.41,.285,17],[.52,.409,25],[.69,.255,23],[.75,.348,19],[.865,.39,15],[1.02,.29,33]]
 for(const [at,h,n] of clumps){
   for(let j=0;j<n;j++){
     const base=at+.078*(rng()-.5)
     const depth=rng(),a=rng()
     const spread=(a-.59)*(1-depth*.19)
     const len=h*(.33+.76*rng())
     const tilt=len*spread*1.51
     const lift=len*(1-1.92*spread**2)
     const droop=len*(.024+.38*rng()*(.38+abs(spread)))
     plants.push({x:base,y:max(.013,edge(base)-.018-.068*depth),width:(.4+rng()**2*3.7)*(.7+.59*depth),tilt,lift,droop,lag:rng()*3.8,tone:rng(),dew:rng()<.076})
   }
 }
 for(const [x,lean,elevation] of [[.373,-.131,.33],[.365,-.074,.382],[.578,-.054,.528],[.645,.04,.423],[.78,.178,.49],[.731,-.075,.506],[.929,-.031,.48]]){
    const flowers=[]
    for(let j=0;j<34;j++){
     const w=rng()
     flowers.push([w,.004+rng()*.023,rng(),rng()])
    }
    seeds.push({x,lean,elevation,y:edge(x)-.022,flowers})
 }
 return {edge,plants,seeds,stones}
}
function bead(g,x,y,r,alpha){
 if(alpha<.015)return
 g.save()
 g.translate(x,y);g.scale(r,r*1.29)
 g.globalAlpha=clamp(alpha)
 const color=g.createLinearGradient(-.6,-.72,.44,.98)
 color.addColorStop(0,'#fffcce');color.addColorStop(.22,'#cbc981');color.addColorStop(.52,'#5f735d');color.addColorStop(.91,'#fff8bb')
 g.beginPath();g.moveTo(.08,-1.5);g.bezierCurveTo(-.56,-.74,-.96,-.33,-.86,.35)
 g.bezierCurveTo(-.59,1.31,.74,1.13,.86,.31);g.quadraticCurveTo(.95,-.27,.08,-1.5)
 g.fillStyle=color;g.fill()
 g.fillStyle='#fffee5';g.beginPath();g.arc(-.31,-.2,.29,0,tau);g.fill()
 g.restore()
}
// The wet ledge is much closer than the bridge. Its feet lie well below
// the far shore, so it has its own waterline, foreshortening and reflection.
// It never replaces the sky or the lake texture.
function foreground(t){
 if(vergeCanvas.hidden)return
 const d=vergeCanvas.width/W,e=vergeCanvas.height/H
 fg.setTransform(d,0,0,e,0,0)
 fg.clearRect(0,0,W,H)
 const approach=smooth(.645,2.001,hour)
 const past=smooth(2.271,2.919,hour)
 const small=narrow()
 const zoom=lerp(.38,1,approach)*(1+past*.37)
 const w=W*(.582+.146*small)*zoom
 const h=H*(.801-.101*small)*zoom
 const left=W*(1.238-(.732+.098*small)*approach+.384*past**1.86)
 const bank=H*(.661+.106*approach+1.04*past**1.243)
 if(left>W+w*.18||bank-h>H)return
 fg.save()
 const front=reflectionSheet.getContext("2d")
 front.setTransform(d,0,0,e,0,0)
 front.clearRect(0,0,W,H)
 const edge=round(bank*e)/e
 fg.beginPath();fg.rect(0,0,W,edge);fg.clip()
 drawMeadow(front,t,left,edge,w,h)
 fg.drawImage(reflectionSheet,0,0,W,H)
 fg.restore()
 if(edge<H){
   const clip=clamp(left-w*.29,0,W)
   fg.save()
   // Read only rows above the wet edge. Stretch the reflected colour
   // along the moving surface instead of duplicating a rigid silhouette.
   const strip=2/e
   for(let j=0;j+edge<H;j+=strip){
     const u=j/H
     const flick=.59*sin(j*.76+t*2.04)+.55*sin(j*.187+t*1.55)+1.65*noise(j*.178-.36*t,t*.37)
     const shift=flick*(1.5+u*25)
     const sy=clamp(edge-j*1.18+(2+89*u)*noise(t*.37,18+j*.147),1,edge-1)
     fg.globalAlpha=clamp(.71*(1-u*2)+.086*flick)
     fg.drawImage(reflectionSheet,clip*d,(sy-1)*e,(W-clip)*d,e,clip+shift,edge+j,W-clip,strip+.31)
   }
   fg.restore()
 }
 const shade=(1-smooth(.008,.26,walk.shown))*(1-.68*abs(facing))
 vergeCanvas.style.opacity=shade
}
function drawMeadow(g,t,left,bank,w,h){
 if(!meadow)meadow=seedMeadow()
 const {edge,plants,seeds,stones}=meadow
 const u=clamp(w/553,.65,1.8)
 const sunbeam=.402+.033*sin(t*.71)+.084*s.solar
 const beam=(x,y)=>exp(-(((x-sunbeam+.47*y)/.269)**2))
 const light=gleam
 const breath=(.017+.005*sin(t*.71))*wetGrass
 const flicker=(x,z)=>sin(t*1.88-3.3*x-.35*z)*.53+sin(t*.85-4.65*x-.20*z)*.79
 const shadow=['#20362f','#1d302c','#192f30','#213b30']
 g.save()
 g.translate(left,bank+1)
 // Seed heads, individually bowed by the rain and then lifted into the light.
 for(const {x,lean,elevation,y,flowers} of seeds){
  const dx=lean-.09*(1-wetGrass)+breath*flicker(x,6)
  const dy=elevation*(.58+.42*wetGrass)
  const pos=r=>[(x+dx*r**1.85)*w,-(y+dy*r-.075*r**6)*h]
  g.strokeStyle=rgb(mix([60,75,52],[142,121,55],light));g.lineWidth=.96*u
  g.beginPath()
  for(let j=0;j<=20;j++)g.lineTo(...pos(j/20))
  g.stroke()
  for(const [a,l,d,z] of flowers){
   const r=.71+a*.29
   const [sx,sy]=pos(r)
   const len=l*h*(1.15-.46*a),sgn=d<.5?-1:1
   const to=Math.atan2(.45*r**5-dy,dx*1.9*w/h)+sgn*(1-a*.38)*(.17+.66*z)
   const cx=sx+cos(to)*len,cy=sy+sin(to)*len
   const lit=light*(.53+.45*z)
   g.strokeStyle=rgb(mix([47,62,36],[250,194,87],lit),.84)
   line(g,[sx,sy],cx,cy,.46*u)
   g.fillStyle=rgb(mix([35,58,36],[255,216,116],lit),.89)
   leaf(g,cx,cy,to,(1.5+z*4.3)*u,.23)
  }
 }
 g.beginPath();g.moveTo(0,4)
 const end=max(1.18,(W-left)/w+.05)
 for(let j=0;j<=end*300;j++){
    const x=j/300
    const y=lerp(edge(x),.194+.035*sin(x*4.25)+.075*noise(x*4,61)+.035*turbulence(50*x,14,5),smooth(.94,1.61,x))
    g.lineTo(x*w,-y*h)
 }
 g.lineTo(w*end,4);g.closePath()
 g.fillStyle=grad(g,-h*.33,0,'#334533','#253529','#172e2b','#102628')
 g.fill()
 for(const {x,y,size,angle,c,moss} of stones){
    const sx=x*w,sy=-h*y,l=size*min(w,h*1.5)
    g.fillStyle=shadow[c]
    g.beginPath();g.moveTo(sx-l,sy);g.lineTo(sx-l*.34,sy-.57*l)
    g.lineTo(sx+.91*l,sy-l*.69);g.lineTo(sx+l,sy);g.lineTo(sx-l*.07,sy+.25*l);g.fill()
    if(moss){
     g.fillStyle=light>.25?['#5d632f','#464f2e','#49502c','#706733'][c]:'#25372b'
     leaf(g,sx,sy,angle-1.9,l*1.65,.31)
    }
 }
 const blade=({x,y,width,tilt,lift,droop,lag,tone,dew},leading=false)=>{
   const raise=smooth(.004,.684,wetGrass-.193*x)
   const dx=tilt-.127*(1-raise)+breath*flicker(x,lag)
   const dy=lift*(.47+.53*raise)
   const drooped=droop+.042*(1-raise)
   const sx=x*w,sy=-y*h
   const bx=(x+.12*dx+.024*sin(lag))*w,by=-(y+.55*dy)*h
   const cx=(x+.58*dx)*w,cy=-(y+1.18*dy)*h
   const ex=(x+dx)*w,ey=-(y+dy-drooped)*h
   const v=width*u
   const lit=light*clamp(.21+beam(x+dx,y+dy)*.67+tone*.25)
   const body=mix([14,37,33],[135,137,41],lit*(.21+.86*tone))
   const rim=mix([36,65,42],[255,222,105],lit)
   g.beginPath();g.moveTo(sx,sy)
   g.bezierCurveTo(bx-v,by,cx-v*.29,cy,ex,ey)
   g.bezierCurveTo(cx+v*.43,cy+v*.76,bx+v*.72,by,sx+v*.69,sy)
   g.closePath()
   g.fillStyle=grad(g,sy,cy,'#172f28',rgb(body),rgb(mix(body,rim,.27)))
   g.fill()
   g.beginPath();g.moveTo(sx,sy)
   g.bezierCurveTo(bx-v,by,cx-v*.29,cy,ex,ey)
   g.strokeStyle=rgb(rim,leading?.97:.38+.51*tone);g.lineWidth=(leading?1.28:.42+tone*.49)*u;g.stroke()
   if(leading){
     if(hour<=2.085||!dropSpot||hour>2.325)dropSpot={x:(left+ex)/W,y:(bank+ey+1)/H,r:3.23*u}
   }else if(dew){
     const k=light*(.72+.28*sin(t*2.51+lag*13))
     bead(g,ex,ey+1.5*u,(1.38+tone)*u,k)
   }
 }
 for(const p of plants)blade(p)
 blade({x:.332,y:.099,width:3.1,tilt:-.31,lift:.354,droop:.135,lag:2.26,tone:.77})
 blade({x:.281,y:.084,width:1.8,tilt:-.244,lift:.305,droop:.192,lag:2.84,tone:.63})
 blade({x:.38,y:.099,width:2.2,tilt:-.24,lift:.449,droop:.132,lag:2.77,tone:.74})
 blade({x:.305,y:.103,width:3.34,tilt:-.402,lift:.449,droop:.168,lag:3.06,tone:.89},true)
 glow(g,sunbeam*w,-h*.28,w*.43,h*.36,[255,199,71],.105*light)
 g.restore()
}
let impact=-10,splashed=false,origin=null
function lastRain(){
 if(walk.depth||pane||modal()||hour<1.68||hour>2.982){impact=-10;splashed=false;dropSpot=null;return}
 const fall=clamp((hour-2.085)/.265)
 const water=landscapePoint([W*(.45-.111*narrow()),H*.761])
 if(dropSpot&&fall<1){
   const {x,y,r}=dropSpot
   const start=landscapePoint([x*W,y*H+1.24*r])
   const px=lerp(start[0],water[0],fall)
   const py=lerp(start[1],water[1],fall*fall)
   paint.save()
   glow(paint,px,py,5*r,5*r,[255,225,123],.46*gleam)
   bead(paint,px,py,r*(1-.35*fall),smooth(1.74,1.97,hour))
   paint.restore()
 }
 if(hour<2.35){impact=-10;splashed=false;return}
 if(impact<0)return
 const age=weatherClock-impact
 if(!splashed){origin=toWater(water);pool.drop(origin.x,origin.y,1.47,1.96);splashed=true}
 if(age>1.48)return
 const [x,y]=onSurface(origin)
 paint.save()
 for(let i=0;i<2;i++){
  const d=clamp((age-.144*i)/1.28)
  if(d<=0||d>=1)continue
  const r=2+1.84*59*d*W/pool.w*.48
  const ry=r*.28
  for(let j=0;j<92;j++){
   const a=tau*j/92,lux=clamp(.13+.71*noise(j*.096,i)+.41*abs(sin(a))-.13*i)
   const slope=1+.022*noise(a*3,age*1.42)
   const xx=x+cos(a)*r*slope,yy=y+sin(a)*ry*slope
   const dx=-sin(a)*r*.083,dy=cos(a)*ry*.083
   paint.lineWidth=.69+1.14*lux
   paint.strokeStyle='#061e2f'
   paint.globalAlpha=(1-d)**1.42*lux*.45
   line(paint,[xx,yy+1.2],xx+dx,yy+dy+1.2,paint.lineWidth+.72)
   paint.strokeStyle='#f9f7d6'
   paint.globalAlpha=(1-d)**1.69*lux*.64
   line(paint,[xx,yy],xx+dx,yy+dy,paint.lineWidth*.6)
  }
 }
 paint.restore()
}

let clouds=null
function cloudMap(){
 const w=812,h=202
 const c=layer(w,h),g=c.getContext('2d'),im=g.createImageData(w,h)
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  const x=i/w,y=j/h
  const billow=turbulence(x*4.03-4.31,y*5,5)
  const fold=turbulence(x*6+y*.76+billow*.2+9,y*11+3.7*billow,5)
  const ahead=turbulence(x*28,y*62+fold*2,4)
  const cut=y-.34-.31*(.69-x)**2+.3*billow+.182*fold+.045*ahead
  const rim=exp(-((cut/.068)**2))*exp(-((x-.352)**2)*14)
  const cool=clamp(.28-.33*billow-.52*fold+.15*ahead+y*.29)
  const n=(i+j*w)*4
  im.data[n]=29+87*cool+126*rim
  im.data[n+1]=53+89*cool+76*rim
  im.data[n+2]=71+84*cool+16*rim
  im.data[n+3]=255*(1-smooth(-.12,.095,cut))*smooth(1,.6,y)
 }
 g.putImageData(im,0,0)
 return c
}
function lightThroughCloud(g,t){
 const stage=smooth(1.02,1.83,hour)*(1-smooth(2.06,2.828,hour))
 if(stage<.001)return
 if(!clouds)clouds=cloudMap()
 const f=gleam
 const x=W*s.lightX,y=bh*(s.lightY-.084)
 const ground=W*(.744+.012*sin(t*.73)+.025*s.solar)
 const x0=x-W*.062,y0=y-.076*bh
 const dx=ground-x0,dy=bh-y0
 const length=Math.hypot(dx,dy)
 const w=min(.123*W,bh*.41)
 // Remnants of the passing cloud above the dark side of the valley.
 g.save()
 g.globalAlpha=stage*.67
 g.drawImage(clouds,W*(-.16+.044*sin(t*.105)+.072*smooth(1.15,2,hour)),bh*(-.047-.066*f),W*1.28,bh*1.11)
 g.restore()
 if(f<.002)return
 // The opening in the cloud and the illuminated patch share an axis.
 glow(g,x,y+.155*bh,.242*W,.153*bh,[255,212,127],f*.53)
 const slip=sin(t*.53)*.035
 g.save();g.translate(x0,y0);g.rotate(Math.atan2(-dx,dy))
 for(const [u,r,a] of [[.0,1.9,.13],[-.27,.53,.095],[.21,.62,.194],[.31,.25,.12],[.61,.22,.087],[.82,.095,.048],[-.65,.19,.059],[-.87,.085,.046]]){
   const shift=(u+slip)*w
   const stride=.05*w*u,spread=r*w
   const field=g.createLinearGradient(0,-.1*length,0,length*1.1)
   field.addColorStop(0,'#fff1b900')
   field.addColorStop(.31,rgb([255,235,171],f*a*.63))
   field.addColorStop(.76,rgb([255,229,141],f*a))
   field.addColorStop(1,'#fff8b400')
   g.fillStyle=field
   for(let n=1;n<9;n++){
    const width=spread*n/8
    g.globalAlpha=.118
    g.beginPath();g.moveTo(stride-width*.24,0);g.lineTo(stride+width*.24,0)
    g.lineTo(shift+width,length*1.11);g.lineTo(shift-width,length*1.11)
    g.closePath();g.fill()
   }
 }
 g.restore()
 glow(g,ground,bh*.69,W*.27,bh*.463,[255,223,150],f*.59)
}
function crossing(g,t){
 if(hour<=.094||hour>=1.868)return
 if(!bankArt)bankArt=makeBank()
 const {stems,fixed,scale,left,h}=bankArt,k=bridge.k
 g.save()
 // Paint the whole span before the moving vapour obscures the far end.
 g.translate(bridge.x,bh)
 g.scale(k,k*shore/max(shore,walk.waterline))
 g.imageSmoothingQuality='medium'
 // Continue the west abutment into the wooded slope.
 if(bridge.x>287*k){
   g.beginPath();g.moveTo(-240,3)
   for(let d=240;d<=bridge.x/k+12;d+=1.92){
    const low=27+6*sin(.019*d)+21*turbulence(d*.014,23,6)+5*noise(d*.32,39)
    g.lineTo(-d,-low*smooth(240,412,d))
   }
   g.lineTo(-bridge.x/k-29,3);g.closePath()
   g.fillStyle=grad(g,-56,0,'#506553','#394f44','#203530')
   g.fill()
 }
 g.drawImage(fixed,-left,-h,fixed.width/scale,fixed.height/scale)
 foliage(g,t,stems)
 atTheBridge(g,t)
 g.restore()
}
// Visibility is defined in the vapour in front of the shore. The render
// of the distant bank stays opaque. Its edge is gradually uncovered from
// one end, at the densest part of the moving mist.
let coverImage,cover,visible,occluder,heights
function silk(g,t){
 if(hour<.01||hour>1.878)return
 if(hour>.771&&hour<1.17){crossing(g,t);return}
 const w=250,h=101
 if(!coverImage||coverImage.width!==room.width||coverImage.height!==room.height){
   coverImage=layer(room.width,room.height)
   visible=layer(w,h);occluder=layer(w,h)
   cover=visible.getContext('2d').createImageData(w,h)
   heights=Float32Array.from({length:w*h},(_,i)=>{
     const x=(i%w)/w,y=floor(i/w)/h
     const a=turbulence(x*3.81,y*4.6,5)
     const c=turbulence(x*7.8+a*1.18+3,y*13+1.9*a,5)
     return a*.69+c*.31
   })
 }
 const far=hour>1,stage=far?(1.746-hour)/.46:(hour-.129)/.518
 const mask=cover.data,veil=occluder.getContext('2d').createImageData(w,h),v=veil.data
 for(let j=0;j<h;j++){
   const y=j/h
   const red=lerp(130,202,smooth(-.05,.67,y)),blue=lerp(150,209,smooth(-.07,.67,y))
   const crest=.034*sin(8*y+.64*t)
   for(let i=0;i<w;i++){
     const x=i/w,k=(j*w+i)*4,n=heights[j*w+i]
     const q=stage-(far?.365-.555*x:.031+.669*x)-n*.396-.035*y-crest
     mask[k+3]=255*smooth(-.016,.073,q)
     const dense=1-smooth(.028,.406,abs(q-.03))
     const edge=1-smooth(far?.13:.61,far?.62:1,x)
     const a=smooth(-.245,.013,stage)*(1-smooth(.965,1.193,stage))
     v[k]=red+26*n;v[k+1]=blue-2+21*n;v[k+2]=blue+16*n
     v[k+3]=255*dense*edge*a
   }
 }
 visible.getContext('2d').putImageData(cover,0,0)
 occluder.getContext('2d').putImageData(veil,0,0)
 const c=coverImage.getContext('2d')
 c.setTransform(room.width/W,0,0,room.height/bh,0,0)
 c.clearRect(0,0,W,bh)
 crossing(c,t)
 c.save()
 c.globalCompositeOperation='destination-in';c.drawImage(visible,0,0,W,bh);c.restore()
 g.drawImage(coverImage,0,0,W,bh)
 g.drawImage(occluder,0,0,W,bh)
}
function breatheMist(g,t){
 const inlet=smooth(.012,.595,hour)*(1-smooth(1.083,1.785,hour))
 if(fog<.0001&&inlet<.0001)return
 const a=clamp(fog+inlet*.13)
 const drift=sin(t*.122)*.084
 g.save()
 // The leading fringe passes across the water first. The steeper end
 // of the arch and the person emerge above it while the feet stay soft.
 const veil=g.createLinearGradient(0,bh*.135,0,bh)
 const hue=mix([179,203,207],[224,215,178],clear)
 veil.addColorStop(0,rgb(hue,0))
 veil.addColorStop(.43,rgb(hue,.39*fog))
 veil.addColorStop(.83,rgb(hue,.78*fog+.073*inlet))
 veil.addColorStop(1,rgb(hue,.29*fog+.06*inlet))
 g.fillStyle=veil;g.fillRect(0,0,W,bh)
 g.globalAlpha=a*.842
 g.drawImage(mistField,(-.212-.417*approach+drift+.441*across)*W,bh*.245,W*1.8,bh*.796)
 g.globalAlpha=a*.827
 g.drawImage(mist,(-.23-.387*across-drift)*W,bh*.628,W*1.73,bh*.49)
 g.restore()
}
function scenery(){
 if(s.gate<.00001)return
 b.setTransform(room.width/W,0,0,room.height/bh,0,0)
 rangeView(b)
 atmosphere(b)
 const t=weatherClock
 lightThroughCloud(b,t)
 silk(b,t)
 breatheMist(b,t)
 foreground(t)
 if(walk.shown>.025){
  b.save();b.globalAlpha=smooth(.025,.235,walk.shown)
  b.drawImage(air,0,0,W,bh)
  b.restore()
 }
 skyContext.drawImage(room,0,0,air.width,air.height)
}
function filament(){
 if(!path0||walk.end||walk.depth||drag||modal()||free||abs(facing)>.01||s.gate<.00001)return false
 const line=walk.source===path0&&walk.sketch?walk.sketch.map(landscapePoint):path0.map(toDeck)
 paint.save()
 drawWake(line,{water:true,weight:1-.44*s.gate-.31*glints(),color:moonlight})
 paint.restore()
 return true
}
const bankNote=$('#riverReading')
const sourceWork=()=>s.subject||work.find(p=>p.papers.length)||work[0]
const refFor=p=>p&&projectViews(p)[0]
function tag(type,value){
 const element=document.createElement(type)
 if(value!=null)element.textContent=value
 return element
}
function link(label,url,out=false){
 const a=tag('a',label)
 a.href=url
 if(out){a.target='_blank';a.rel='noopener noreferrer'}
 return a
}
function projectLink(p){
 const a=link(p.name,p.url)
 a.addEventListener('click',()=>{s.subject=p})
 return a
}
function close(){
 if(s.view)scripture.bank(false)
 s.view=''
 bankNote.style.removeProperty('opacity')
 bankNote.inert=true
 el.removeAttribute('data-river-reading')
}
function handOver(p){
 if(p)s.subject=p
}
let rowsByProject,datesTitle
function chronological(){
 const field=s.evening?'updated':'created'
 const order=work.slice().sort((p,q)=>q[field].localeCompare(p[field])||p.name.localeCompare(q.name))
 if(s.view!=='dates'){
  const rows=tag('ol')
  rows.style.setProperty('--n',work.length)
  rowsByProject=new Map()
  for(const p of order){
   const row=tag('li'),when=tag('time')
   row.append(projectLink(p),when)
   rowsByProject.set(p,{row,when})
   rows.append(row)
  }
  datesTitle=tag('small')
  bankNote.replaceChildren(datesTitle,rows)
 }
 datesTitle.textContent=s.evening?'最近更新':'创建时间'
 for(const [i,p] of order.entries()){
  const {row,when}=rowsByProject.get(p)
  row.style.setProperty('--i',i)
  row.toggleAttribute('data-current',p===s.subject)
  when.dateTime=p[field]
  when.textContent=p[field].replaceAll('-','.')
 }
 show('dates')
}
// A drag begun over a citation can still become a brush stroke.
function submerged(item){
 item.draggable=false
 let start=null
 item.addEventListener('pointerdown',e=>{
  if(!e.isPrimary||e.button!==0)return
  start=e
  item.setPointerCapture(e.pointerId)
 })
 item.addEventListener('pointermove',e=>{
  if(!start||start.pointerId!==e.pointerId)return
  if(Math.hypot(e.clientX-start.clientX,e.clientY-start.clientY)<7)return
  const initial=start
  start=null
  beginSurface(initial,true)
  close()
  glass.onpointermove(e)
 })
 for(const event of ['pointerup','pointercancel','lostpointercapture'])item.addEventListener(event,()=>{start=null})
}
function show(face){
 const prior=s.view
 s.view=face
 s.readingAt=here
 bankNote.inert=false
 el.setAttribute('data-river-reading','')
 bankNote.dataset.face=face
 for(const item of bankNote.querySelectorAll("a,button"))if(item.draggable||item.tagName==="BUTTON")submerged(item)
 if(prior!==face){
  scripture.bank(face)
 }
}
function span(face){
 const p=sourceWork()
 if(!p)return
 const relation=refFor(p)
 const opposite=face==='mirror'
 const head=tag('h2')
 const line=tag('p'),foot=tag('footer')
 head.append(projectLink(p))
 if(opposite&&relation?.paper){
  const paper=relation.paper
  head.append(tag('em',paper.venue))
  const fragment=tag('div')
  fragment.innerHTML=paper.lines.join('')
  const original=fragment.querySelector('a')
  line.lang='en'
  line.append(original?link(fragment.querySelector('p').textContent,original.href,true):tag('span',fragment.querySelector('p').textContent))
  if(paper.before)foot.append(tag('span',paper.before))
  if(paper.author)foot.append(link(paper.author,'/about/'))
  if(paper.after)foot.append(tag('span',paper.after))
 }else if(opposite&&relation?.article){
  const post=relation.article
  head.append(tag('em',post.date.replaceAll('-','.')))
  line.append(link(post.title,post.url))
 }else if(opposite){
  line.textContent='创建于 '+p.created.replaceAll('-','.')+'　更新于 '+p.updated.replaceAll('-','.')
 }else{
  head.append(tag('em',p.tag))
  line.textContent=p.purpose
  foot.append(link('GitHub','https://github.com/IDLE-Cloud/'+encodeURIComponent(p.name),true))
  if(relation?.paper||relation?.article){
   const other=tag('button',relation.paper?.venue||relation.article.title)
   other.onclick=()=>span('mirror')
   foot.append(other)
  }
 }
 bankNote.replaceChildren(head,line,foot)
 show(face)
}
function inkUI(){
 if(s.view&&(free||modal()||inMountain()||pane))close()
 if(s.view){
   const gap=abs(offset(s.readingAt))
   bankNote.style.opacity=1-smooth(.015,.27,gap)
   if(gap>.35)close()
 }
}
// In returning to the lake, sample the visitor’s own stroke first
// at equal distances, then at equal intervals of the recorded gesture.
let instant=null
function glints(){
 return smooth(1.664,2.176,hour)*(1-smooth(2.625,2.998,hour))*(1-smooth(.34,.72,walk.cam?.u||0))
}
function sparks(){
 const weight=glints()
 if(!weight||free||!path0||drag||modal()||inMountain()||pane)return
 if(instant?.path!==path0){
  const reading=readStroke(path0,pathAspect)
  const count=clamp(round(reading.length*wetHeight()/16),15,75)
  const times=Array.from({length:count+1},(_,i)=>[reading.timeAt(i/count)*reading.duration,i/count*reading.duration])
  instant={path:path0,times}
 }
 const pixels=walk.source===path0&&walk.sketch?walk.sketch.map(landscapePoint):path0.map(toDeck)
 const k=clamp(W/1030,.81,1.26)
 paint.save()
 paint.lineCap='round'
 paint.globalCompositeOperation='screen'
 paint.shadowBlur=7*k*px
 paint.shadowColor='#ffe1a0'
 paint.strokeStyle='#ffedbc'
 let group=null
 function pearl(){
  if(!group)return
  const {x,y,n,i}=group
  const sweep=clamp((hour-2.04)/.81)
  const near=clamp(sweep,i/(instant.times.length-1),(i+n-1)/(instant.times.length-1))
  const echo=exp(-(((sweep-near)/.091)**2))
  const glint=(.314+.139*sin(i*2.91+weatherClock*1.28)+.835*echo)
  const r=k*(1.04+min(4,sqrt(n)*.92))
  paint.lineWidth=k*(1.18+min(2.6,n*.44))
  paint.globalAlpha=weight*glint*.91
  paint.beginPath();paint.moveTo(x-r,y);paint.lineTo(x+r,y);paint.stroke()
  if(n>=3){
   paint.lineWidth=.82
   for(const sign of [1,-1]){
    const span=r*(1.9+sign*.7)
    paint.globalAlpha=weight*glint*.72
    paint.beginPath();paint.moveTo(x-span,y+sign*r);paint.lineTo(x+span,y+sign*r);paint.stroke()
   }
  }
 }
 for(const [i,[a,b]] of instant.times.entries()){
   const [x,y]=projectedSample(pixels,lerp(a,b,s.temporal))
   if(group&&Math.hypot(x-group.x,y-group.y)<3.1*k){group.n++;continue}
   pearl()
   group={x,y,i,n:1}
 }
 pearl()
 paint.restore()
}
function hitAt(e){
 const x=((e.clientX/W-.5-pan)/deckScale()+.5)*W
 const y=(e.clientY-surfaceY())/deckScale()
 const near=([a,b,r])=>Math.hypot(x-a,y+bh-b)<max(r*1.27,27)
 if(!free&&abs(offset(here))<.145){
  if(here===1&&overSprig((x-bridge.x)/bridge.k,y/bridge.k))return 'sprig'
  if(here===2&&near(sunPos())&&work.length)return 'sun'
  if(here===1&&sourceWork()){
   const u=(x-bridge.x)/bridge.w
   const high=-top(u*400)*bridge.k
   if(abs(u)<.50&&abs(y)<high+max(14,bridge.k*14))return y>0?'mirror':'arch'
  }
 }
 if(here===1&&!free&&!s.view&&y<0&&wet>.54&&twigAt(x,y))return 'shoot'
 // A touch on the ridge in idle mode keeps the visitor in idle.
 // Only the open sky toggles it.
 if(y<=0)return onRange(e)?(free?'':'ridge'):'sky'
 return ''
}
function activate(hit){
 if(hit==='shoot'||hit==='sprig'){run();return}
 if(hit==='sun'){
  if(pane)openPage('')
  if(s.view==='dates')s.evening=1-s.evening
  chronological()
 }else if(hit==='arch'||hit==='mirror'){
  if(pane)openPage('')
  if(s.view===hit)close()
  else span(hit)
 }else if(s.view){close()}
 else if(hit==='sky')toggleStillness()
 else if(hit==='ridge'){
  if(pane==='research'&&selectedProject>=0){const chosen=work[selectedProject];focusProject(-1);entryProject=chosen}
  seekMountain(bankDepth)
 }
 run()
}
function down(e){
 if(inMountain()||walk.hand||drag||drift)return false
 let hit=hitAt(e)
 if(!free&&path0&&!(hit==="arch"||hit==="mirror")&&onWake(e)&&hit!=='sun'){close();return false}
 if(!hit){
  if(!s.view)return false
  hit='dismiss'
 }
 if(hit==='sprig')hold.letGo=-20
 if(hit==='shoot'){
  const x=((e.clientX/W-.5-pan)/deckScale()+.5)*W
  const y=(e.clientY-surfaceY())/deckScale()
  const p=twigAt(x,y)
  hold.x=p.x;hold.angle=p.curve||0;hold.release=0;hold.twig=p
 }
 glass.setPointerCapture(e.pointerId)
 s.grab={id:e.pointerId,hit,first:e,base:s.phase,axis:'',sun:s.solar}
 return true
}
function move(e){
 const h=s.grab
 if(!h){
  const hit=!inMountain()&&!drag&&!drift&&!walk.hand?hitAt(e):''
  if(s.hover!==hit){
   s.hover=hit
   if(hit==='arch'&&e.pointerType==='mouse'){
    const rx=clamp(e.clientX,bridge.x-bridge.w*.4,bridge.x+bridge.w*.4)
    dropScreen([rx,min(H-6,2*surfaceY()-e.clientY)],.64)
   }
   if(hit)glass.dataset.object=hit
   else delete glass.dataset.object
  }
  return false
 }
 if(h.id!==e.pointerId)return true
 const dx=e.clientX-h.first.clientX,dy=e.clientY-h.first.clientY
 if(!h.axis){
  if(Math.hypot(dx,dy)<7)return true
  if(h.hit==='mirror'||h.hit==='dismiss'){
   s.grab=null
   close()
   beginSurface(h.first,true)
   glass.onpointermove(e)
   return true
  }
  // A tap can still enter the ridge. Outside the original lake,
  // dragging the far bank and dragging the sky scrub the same time.
  if(h.hit==='ridge'&&s.gate<.15&&abs(dy)>abs(dx)*1.2&&!s.view){
    s.grab=null
    hillPointerDown(h.first)
    hillPointerMove(e)
    return true
  }
  h.axis=h.hit==='sun'&&abs(dy)>.62*abs(dx)?'sun':
    h.hit==='arch'&&abs(dy)>abs(dx)?'bridge':(h.hit==='sky'||h.hit==='ridge'||h.hit==='shoot'||h.hit==='sprig')&&abs(dy)>abs(dx)?'skyTime':'x'
  if(h.axis==='skyTime'||h.axis==='x'){s.flight=null}
 }
 if(h.axis==='bridge'){
  if(pane)openPage('')
  const side=e.clientY>surfaceY()?'mirror':'arch'
  if(side!==s.view)span(side)
 }else if(h.axis==='sun'){
  s.solar=clamp(h.sun+dy/(bh*.275))
  const epoch=+(s.solar>.5)
  if(s.view!=='dates'||epoch!==s.evening){
   if(pane)openPage('')
   s.evening=epoch
   chronological()
  }
 }else{
  const motion=h.axis==='skyTime'?dy/(H*.48):-dx/(W*.75)
  h.goal=h.base+clamp(motion,-1,1)
  skyAt=-1e4
 }
 run()
 return true
}
function up(e,cancel=false){
 const h=s.grab
 if(!h||h.id!==e.pointerId)return false
 s.grab=null
 if(h.hit==='sprig'&&!cancel&&!h.axis)hold.letGo=weatherClock
 if(h.hit==='shoot'&&!cancel){hold.release=.01;fallAway(hold.twig);hold.twig=null}
 if(h.axis==='x'||h.axis==='skyTime'){
   const distance=(h.goal??s.phase)-h.base
   const flip=!cancel&&abs(distance)>.088
   const dest=flip?(distance>0?floor(h.base+.035)+1:ceil(h.base-.035)-1):round(h.base)
   settle(dest,h.velocity||0)
   if(flip&&pane&&!free)openPage('')
   if(flip&&s.view)close()
 }else if(!h.axis&&!cancel)activate(h.hit)
 run()
 return true
}
function step(direction){
 if(s.grab||drag||drift||walk.hand||inMountain()||modal())return false
 if(pane&&!free)openPage('')
 if(s.view)close()
 settle(direction>0?floor(s.phase+.025)+1:ceil(s.phase-.025)-1)
 run()
 return true
}
function wheel(e){
 if(e.metaKey||e.ctrlKey||inMountain()||modal()||s.grab||drag||drift||walk.hand||e.target.closest('a,button'))return false
 const across=abs(e.deltaX)>max(1,abs(e.deltaY)*1.12)
 if(!across&&((e.clientY>=surfaceY())||(s.gate<.15&&onRange(e))||abs(e.deltaY)<1))return false
 const now=performance.now()
 if(now-s.lastWheel>208){s.wheelSum=0;s.lock=false}
 s.lastWheel=now
 s.wheelSum=(s.wheelSum||0)+(across?e.deltaX:e.deltaY)*(e.deltaMode===1?18:e.deltaMode===2?W:1)
 if(abs(s.wheelSum)>21&&!s.lock){s.lock=step(Math.sign(s.wheelSum))}
 if(e.cancelable)e.preventDefault()
 return true
}
function description(){
 const action=['点水痕或山脊进入山景','点桥面读项目，点倒影读关联资料，回车切换','点落日或按回车查看项目，再点调整日期顺序']
 return '在天空滚动或拖动改变天光，左右键也可以，拖动水面画线，轻点天空发呆。'+action[here??first]
}
function key(e){
 if(inMountain()||modal())return false
 if(e.key==='Escape'&&s.view){close();return true}
 if((!pane||e.shiftKey)&&(e.key==='ArrowRight'||e.key==='ArrowLeft')){
  if(!e.repeat)step(e.key==='ArrowRight'?1:-1)
  return true
 }
 if((e.target===glass||e.target===document.body)&&!free&&e.key==='Enter'&&here!==0&&!e.repeat){
  const action=here===1?(s.view==='arch'?'mirror':'arch'):'sun'
  activate(action)
  return true
 }
 return false
}
return {drizzle,state:s,prepare,advance,scenery,sparks,filament,description,handOver,down,move,up,step,wheel,key,archPoint,ridgeY}
})()
