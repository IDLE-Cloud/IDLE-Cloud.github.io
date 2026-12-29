// An environment map shared by the air and the reflecting surface.
const mapSeed=randomSource(67393)
const samples=Float32Array.from({length:65536},()=>mapSeed()-.5)
function noise(x,y){
  const a=floor(x),b=floor(y),i=(a+b*3491)&65535
  const u=ease(x-a),v=ease(y-b)
  return lerp(lerp(samples[i],samples[(i+1)&65535],u),lerp(samples[(i+3491)&65535],samples[(i+3492)&65535],u),v)
}
function turbulence(x,y,n){
  let a=.61,v=0
  while(n--){
    v+=noise(x,y)*a
    const p=1.83*x+.98*y
    y=1.83*y-.98*x
    x=p
    a*=.544
  }
  return v
}
function bezied(points,x){
  let i=1
  while(i<points.length-1&&x>points[i][0])i++
  const l=points[i-1],r=points[i]
  const t=clamp((x-l[0])/(r[0]-l[0]))
  return lerp(l[1],r[1],.64*t+.36*ease(t))
}
// Profiles in elevation above the shore. The valley stays open as the aspect changes.
const passes=[
 [[0,.73],[.12,.67],[.213,.78],[.244,.746],[.32,.565],[.375,.594],[.45,.445],[.54,.352],[.66,.239],[.76,.42],[.82,.53],[.94,.645],[1,.67]],
 [[0,.78],[.18,.56],[.258,.46],[.333,.483],[.42,.34],[.514,.248],[.61,.132],[.663,.173],[.71,.286],[.78,.307],[.86,.5],[.92,.45],[1,.56]],
 [[0,.724],[.087,.57],[.15,.64],[.189,.558],[.268,.394],[.32,.404],[.39,.287],[.44,.199],[.49,.184],[.55,.07],[.62,-.03],[1,-.3]],
 [[0,-.25],[.39,-.07],[.476,.033],[.59,.087],[.628,.12],[.7,.185],[.74,.173],[.795,.255],[.858,.286],[.89,.34],[1,.47]],
 [[0,.52],[.045,.433],[.085,.418],[.17,.312],[.26,.239],[.315,.15],[.339,.16],[.405,.094],[.464,.055],[.522,-.008],[1,-.5]],
 [[0,-.35],[.50,-.09],[.6,-.014],[.67,.035],[.738,.062],[.83,.099],[.854,.089],[.89,.121],[.953,.195],[1,.237]],
 [[0,.357],[.034,.29],[.097,.211],[.145,.19],[.191,.102],[.263,.083],[.33,.044],[.368,.012],[.419,-.013],[1,-1]]
]
let valleyMask,lowCloud,mistField
let skyline
function makeMap(){
  const w=clamp(round(W*min(px,1.65)),790,2456)
  const h=clamp(round(H*shore*min(px,1.65)),245,668)
  const cols=layer(w,h),g=cols.getContext('2d',{alpha:false})
  const sweep=g.createImageData(w,h),img=sweep.data
  valleyMask=layer(w,h);lowCloud=layer(w,h)
  const cover=valleyMask.getContext('2d'),veil=cover.createImageData(w,h)
  const mistCover=[1,.94,.81,.68,.36,.24,.065]
  const s=clamp(W/H,.77,2.2)
  const tint=[
    [126,151,165],[100,130,146],[65,96,115],[54,88,107],
    [33,65,84],[20,48,67],[13,37,52]
  ]
  const elev=passes.map((p,k)=>{
    const r=Float32Array.from({length:w},(_,i)=>{
      const x=i/w,side=bezied(p,x)*lerp(.81,1,smooth(.38,1.31,W/H))
      const n=turbulence(x*10*s+57*k,253.7+34*k,7)
      const edge=turbulence(x*154*s,41*k,4)
      const tree=k<4?0:Math.pow(abs(noise(i*.276,26*k))*2,3)*.028
      return side+(n*(.235-k*.019)+edge*(.012+k*.0025)+tree)*smooth(-.125,.22,side)
    })
    return r
  })
  skyline=Float32Array.from({length:w},(_,i)=>1-max(0,...elev.map(row=>row[i])))
  const sky=layer(490,151),sc=sky.getContext('2d')
  const skyData=sc.createImageData(490,151)
  for(let j=0;j<151;j++)for(let i=0;i<490;i++){
    const x=i/490,y=j/151
    const mist=turbulence(x*3.2*s,y*2.7,5)
    const cl=turbulence(x*s*3.73+2.4,y*4+5+mist,6)*.139
    const glow=exp(-((x-.579)**2)*18)
    const t=clamp(.095+.755*smooth(.02,.945,y)+glow*.11+cl)
    const warm=glow*exp(-((y-.716)**2)*7)*1.06
    const n=(i+j*490)*4
    skyData.data[n]=lerp(88,183,t)+warm*71
    skyData.data[n+1]=lerp(123,207,t)+warm*37
    skyData.data[n+2]=lerp(145,216,t)+warm*16
    skyData.data[n+3]=255
  }
  sc.putImageData(skyData,0,0)
  g.drawImage(sky,0,0,w,h)
  const bg=g.getImageData(0,0,w,h).data
  const rng=randomSource(365)
  // Mist gathers against broad slopes. Filtering out the tree crowns here
  // keeps their fine texture at the skyline without vertical streaks below.
  const lowH=168,lowW=530
  const slopes=elev.map(r=>{
    const sum=new Float64Array(w+1)
    const k=round(w*.012)
    for(let i=0;i<w;i++)sum[i+1]=sum[i]+r[i]
    return r.map((_,i)=>{
      const start=max(0,i-k),end=min(w,i+k+1)
      return (sum[end]-sum[start])/(end-start)
    })
  })
  const veils=tint.map((_,k)=>Float32Array.from({length:lowH*lowW},(_,n)=>
    turbulence(n%lowW/lowW*s*5+22*k,Math.floor(n/lowW)/lowH*9+k*17,4)))
  for(let i=0;i<w;i++){
    const x=i/w
    const lamp=exp(-((x-.579)**2)*17)
    const sides=.7*abs(x-.5)
    const shine=lamp*lamp
    const ridges=elev.map(r=>r[i]),broad=slopes.map(r=>r[i])
    for(let j=0;j<h;j++){
      const v=j/h,u=1-v,n=4*(j*w+i)
      let r=bg[n],a=bg[n+1],b=bg[n+2]
      let k=ridges.length-1
      while(k>=0&&u>ridges[k])k--
      if(k>=0){
        const d=max(0,broad[k]-u)
        const cloud=veils[k][floor(x*lowW)+floor(v*lowH)*lowW]
        const roughness=noise(i*.14,j*.11)*1.5+noise(i*.043-j*.058,j*.027)+rng()-.5
        const fog=clamp((.52-d*.83)*(.8-k*.103)+.07+.62*lamp*lamp+.08*cloud)
        const m=d*3.35+cloud*.22
        const bed=(.79-.41*k/6)*smooth(.02,.52,m)*(.65+cloud*.89)
        const sun=lamp*(1-.11*k)
        const hue=tint[k]
        const lit=clamp(.43*fog+bed+.21*sun,0,.92)
        const detail=(4+k*.49)*roughness*smooth(.16,.58,sides)+2.8*cloud
        r=lerp(hue[0],186+48*sun,lit)+detail
        a=lerp(hue[1],207+24*sun,lit)+detail
        b=lerp(hue[2],217+8*sun,lit)+detail
        if(k<3){
          const rim=exp(-d*9)*lamp*.22
          r=lerp(r,235,rim);a=lerp(a,224,rim);b=lerp(b,207,rim)
        }
      }
      const near=smooth(.127,0,u)
      const thin=smooth(.004,.075,u)*near
      const cloud=veils[1][floor(x*lowW)+floor(v*lowH)*lowW]
      const soft=clamp((near*.18+thin*.38)*(.93+cloud*1.1)*(.37+.62*lamp))
      // The last visible ridge gives the depth at which vapour is cut off.
      const depth=k<0?.65:mistCover[k]
      veil.data[n+3]=255*depth
      const grain=(rng()-.5)*4.8
      img[n]=lerp(r,190+62*shine,soft)+grain
      img[n+1]=lerp(a,199+40*shine,soft)+grain
      img[n+2]=lerp(b,203+22*shine,soft)+grain
      img[n+3]=255
    }
  }
  cover.putImageData(veil,0,0)
  g.putImageData(sweep,0,0)
  return cols
}
// The air layers render at different speeds, without changing the ridge profiles.
function makeMist(){
  const p=layer(610,110),g=p.getContext('2d'),im=g.createImageData(p.width,p.height)
  for(let j=0;j<p.height;j++)for(let i=0;i<p.width;i++){
    const u=i/p.width,v=j/p.height
    const t=turbulence(u*5.8,v*3.5,6)
    const n=4*(j*p.width+i)
    im.data[n]=204;im.data[n+1]=218;im.data[n+2]=222
    im.data[n+3]=clamp((.42+1.8*t)*sin(PI*v)**2)*150
  }
  g.putImageData(im,0,0)
  return p
}

// Two moving layers, occluded by the same ridgelines as the mountain map.
// Warp broad fog banks before adding fine wisps and a thin rain curtain.
function makeVapour(){
  const w=970,h=262
  const sheet=layer(w,h),c=sheet.getContext('2d'),im=c.createImageData(w,h)
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const x=i/w,y=j/h,n=(i+j*w)*4
    const curl=turbulence(x*7.7+4.9,y*3.12,4)
    const u=x+.043*curl,v=y+curl*.24+.088*sin(17*x+1)
    const folds=turbulence(u*6.6+17,v*3.8,6)
    const threads=turbulence(x*12+curl,v*13+folds*2,4)
    const shape=sin(PI*y)**1.38
    const a=clamp((.57+1.45*folds+.85*threads+.36*curl)*shape)
    im.data[n]=209+folds*26
    im.data[n+1]=224+folds*20
    im.data[n+2]=225+folds*14
    im.data[n+3]=a*250
  }
  c.putImageData(im,0,0)
  return sheet
}
function paintSky(c,w,h){
  const t=weatherClock
  const damp=1-flow
  c.globalAlpha=1
  c.drawImage(skybox,0,0,w,h)
  const film=lowCloud.getContext('2d')
  if(damp>.01){
    film.clearRect(0,0,w,h)
    film.globalAlpha=.42
    film.fillStyle='#d6e5e2'
    film.fillRect(0,0,w,h)
    film.globalAlpha=.91
    film.drawImage(mistField,w*(-.27+.224*sin(t*.029+.74)),h*.012,w*1.57,h*.91)
    film.globalAlpha=.91
    film.drawImage(mistField,w*(-.25-.195*sin(t*.044)),h*.358,w*1.46,h*.635)
    film.globalAlpha=.89
    film.drawImage(mist,w*(-.3+.26*cos(t*.034+1.9)),h*.618,w*1.65,h*.372)
    film.globalAlpha=1
    film.globalCompositeOperation='destination-in'
    film.drawImage(valleyMask,0,0)
    film.globalCompositeOperation='source-over'
    c.globalAlpha=damp
    c.drawImage(lowCloud,0,0)
  }
  for(let i=0;i<3;i++){
    c.globalAlpha=(.28+.34*damp)*[.77,.89,.53][i]
    c.drawImage(mist,w*(-.26+.18*sin(t*.045+i*2.97)),h*(.36+i*.174),w*1.52,h*(.43-i*.07))
  }
  if(damp>.01){
    c.globalAlpha=damp*.62
    c.drawImage(mistField,w*(-.34+.26*sin(t*.055+.2)),h*.823,w*1.81,h*.319)
  }
  c.globalAlpha=1
}
