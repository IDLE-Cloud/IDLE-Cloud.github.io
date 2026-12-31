// Damped wave equation on a perspective grid. Impulses act on the velocity,
// so the fronts continue propagating after the pointer leaves.
class Pool{
  constructor(w,h){
    this.w=w
    this.h=h
    const size=w*h
    this.a=new Float32Array(size)
    this.b=new Float32Array(size)
    this.rgba=new Uint8Array(4*size).fill(128)
    this.lag=0
  }
  drop(x,y,force=.8,width=1.9){
    const w=this.w,h=this.h,field=this.b
    const cx=x*w,cy=y*h,ry=width*(.53+.42*y)
    const r=ceil(width*2.65)
    for(let j=max(2,round(cy)-r);j<min(h-2,round(cy)+r+1);j++){
      const dy=(j-cy)/ry
      for(let i=max(2,round(cx)-r);i<min(w-2,round(cx)+r+1);i++){
        const dx=(i-cx)/width
        field[i+j*w]+=force*exp(-(dx*dx+dy*dy)*1.32)
      }
    }
  }
  advance(dt,speed){
    this.lag+=min(.075,dt)*59
    const w=this.w,h=this.h
    while(this.lag>=1){
      this.lag--
      const a=this.a,b=this.b
      for(let j=1;j<h-1;j++){
        const damp=.982-.034*max(0,1-min(j,h-j)*.14)
        const z=j/h
        const ay=.052+.232*z
        const ax=.368
        for(let i=1,n=j*w+1;i<w-1;i++,n++){
          const p=a[n]
          const dy=(a[n-w]+a[n+w]-2*p)*ay
          const dx=(a[n-1]+a[n+1]-2*p)*ax
          const v=(p-b[n])*.935
          b[n]=(p+v+dy+dx)*damp
        }
      }
      this.a=b;this.b=a
    }
    const x=this.a,out=this.rgba
    for(let j=1;j<h-1;j++){
      for(let n=j*w+1,end=n+w-2;n<end;n++){
        const dx=(x[n+1]-x[n-1]),dz=(x[n+w]-x[n-w])
        out[n*4]=clamp(128+dx*157,0,255)
        out[n*4+1]=clamp(128+dz*146,0,255)
        out[n*4+2]=clamp(128+x[n]*84,0,255)
      }
    }
  }
}
function makeNoise(){
  const s=256,arr=new Uint8Array(s*s*4)
  const r=randomSource(733411)
  for(let i=0;i<arr.length;i++)arr[i]=floor(256*r())
  return arr
}
const vshader=`
attribute vec2 position;
varying vec2 uv;
void main(){
  uv=position*vec2(.5,-.5)+.5;
  gl_Position=vec4(position,0.,1.);
}`
const fshader=`
precision highp float;
varying vec2 uv;
uniform sampler2D sky, waves, grains;
uniform float clock, aspect, level, tide, settled, swell, drift, breeze;
uniform vec4 skyLamp;
uniform vec2 ambient;
uniform vec2 afterglow;
vec2 grad(vec2 p) {
  return texture2D(grains,p*.00390625).rg-.5;
}
float fleck(vec2 p) {return texture2D(grains,p*.00390625).a;}
void main(){
  float x=uv.x;
  float y=uv.y;
  float inv=1./(.12+y);
  vec2 q=vec2((x-.5)*aspect,1.)*inv;
  float t=clock;
  vec2 slide=vec2(t*.18,t*.32);
  float a=drift;
  vec2 p=q+vec2(-a*.46,.2*a);
  vec2 r=grad(p*3.2-slide*.4);
  vec2 s=grad((p+r*.026)*vec2(7.,12.)+slide*.79);
  vec2 g=grad((p+s*.009)*vec2(17.,31.)-slide*1.7);
  vec2 f=grad(p*vec2(37.,68.)+slide*2.7);
  float detail=smoothstep(.0,.32,y);
  vec2 v=r*.55+s*.39+g*(.2+.075*detail)+f*.14*detail;
  v+=vec2(sin(q.y*15.+q.x*1.7-t*.73+v.x),sin(q.y*8.7-q.x*2.6+t*.49+v.y))*.069;
  float front=(y+.043*cos(x*8.7+t*.5)+.022*r.y-swell);
  float peak=exp(-abs(front)*21.);
  vec3 wave=texture2D(waves,uv).rgb-vec3(.501961);
  float surge=tide*(.7+peak*.62);
  float gust=sin(q.y*16.-t*1.7+q.x*3.6+v.x*1.5)*.19+sin(q.y*25.-t*2.33-q.x*1.9)*.08;
  vec2 ripples=grad(p*vec2(15.,113.)+slide*3.2+g*1.3);
  vec2 bump=(v+ripples*.17*detail)*(.42+.8*detail)*(.078-.041*settled+.264*surge)+vec2(.15,1.)*(gust*surge*.26+peak*.17*tide);
  // Wind ruffles the reflected slopes in the same moving wave field.
  float side=breeze>0.?x:1.-x;
  float wind=abs(breeze)*smoothstep(.44,.85,side+.034*r.x)*(1.-smoothstep(.014,.19,y*(1.-level)));
  bump+=(ripples*.67+s*.33)*wind*.124;
  bump+=wave.xy*(.37+.49*detail);
  float plane=smoothstep(.0,.12,y);
  float sy=1.-y*(1.-level)/(level) + bump.y*5.15*plane;
  float sx=x+(.09+1.24*y)*bump.x/aspect;
  // Short capillary crests break the reflection into slivers.
  float silver=0.;
  if(afterglow.y>0.){
    float cap=grad(vec2(x*38.+.37*t+v.x, y*186.-1.27*t+v.y*1.86)).x;
    float fine=grad(vec2(x*65.-t*.53+v.x*2.,y*337.+t+v.y)).y;
    float strip=cap*.82+fine*.45;
    sy+=afterglow.y*strip*(.034+.034*y)*plane;
    float gap=abs((sx-afterglow.x)*aspect+bump.x*.77+fine*.029);
    float path=exp(-gap/(.022+.084*y))*smoothstep(.33,.52,y)*(1.-smoothstep(.55,1.03,y));
    silver=afterglow.y*detail*(path*(.061+.62*smoothstep(.248,.54,strip))+.042*strip);
  }
  vec3 env=texture2D(sky,vec2(sx,clamp(sy,.005,.997))).rgb;
  if(ambient.y>0.)env=mix(env,texture2D(sky,vec2(.57,.078)).rgb,ambient.y*(1.-smoothstep(-.12,.06,sy)));
  vec3 horizon=texture2D(sky,vec2(clamp(x+.3*bump.x,0.,1.),.999)).rgb;
  float shade=pow(clamp(y,0.,1.),.71);
  vec3 water=vec3(.032,.114,.156)+vec3(.033,.09,.092)*(1.-y);
  float lens=clamp(1.-shade*.94+bump.y*1.75+wave.z*.24,.035,.995);
  vec3 col=mix(water,env,lens);
  col=mix(horizon,col,smoothstep(.0,.019,y));
  float beam=exp(-pow(abs(sx-mix(.58,skyLamp.x,skyLamp.y))*4.8,2.));
  float l=clamp(1.-abs(y*.83-.11-bump.y*6.)-abs(x-.589+bump.x*.8)*1.4,.0,1.);
  float sparkle=pow(l,19.)*smoothstep(.11,.24,y);
  col+=vec3(.93,.86,.7)*sparkle*.38*ambient.x;
  if(ambient.y>0.){
    vec3 ray=mix(vec3(1.,.70,.34),vec3(.94,.94,.84),skyLamp.z);
    float eta=abs(x-skyLamp.x+.07*bump.x);
    float lane=exp(-eta/(.009+.077*y));
    float ridge=abs(.5+v.x*.5+ripples.g*.91+wave.x);
    float glade=(.18+.91*smoothstep(.6,.99,ridge))*(.36+.64*smoothstep(.06,.31,y));
    col=col*mix(vec3(1.),vec3(.69,.75,.86),skyLamp.z*detail);
    col+=skyLamp.w*vec3(.196,.092,.022)*(.28+.72*beam)*detail;
    col+=ray*glade*lane*skyLamp.y;
  }
  float glints=pow(clamp(.37+.56*ripples.y+.65*v.y,0.,1.),6.);
  col+=vec3(1.,.91,.81)*glints*detail*(.044+.18*beam)*(.72+.22*tide);
  col+=vec3(.37,.54,.64)*ripples.x*detail*.022;
  col+=vec3(1.,.85,.58)*silver;
  col+=vec3(.93,.81,.64)*beam*smoothstep(.04,.29,y)*.045;
  col+=vec3(.62,.8,.84)*abs(wave.y)*.34;
  col+=vec3(.62,.79,.8)*peak*tide*(.03+.53*smoothstep(.15,.62,.7*v.y+.49*f.y+.27));
  col+=.024*(fleck(gl_FragCoord.xy)-.5);
  gl_FragColor=vec4(col,1.);
}`
function gpuRenderer(gl){
  const program=gl.createProgram()
  for(const [type,src] of [[gl.VERTEX_SHADER,vshader],[gl.FRAGMENT_SHADER,fshader]]){
    const shader=gl.createShader(type)
    gl.shaderSource(shader,src);gl.compileShader(shader)
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader))
    gl.attachShader(program,shader);gl.deleteShader(shader)
  }
  gl.linkProgram(program)
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
  gl.useProgram(program)
  const uniform=k=>gl.getUniformLocation(program,k)
  const u=Object.fromEntries(['clock','aspect','level','tide','settled','swell','drift','breeze','skyLamp','ambient','afterglow'].map(name=>[name,uniform(name)]))
  const buffer=gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer)
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW)
  const pos=gl.getAttribLocation(program,'position')
  gl.enableVertexAttribArray(pos);gl.vertexAttribPointer(pos,2,gl.FLOAT,false,0,0)
  const texTarget=gl.TEXTURE_2D
  const activate=i=>gl.activeTexture(gl.TEXTURE0+i)
  ;['sky','waves','grains'].forEach((name,i)=>{
    activate(i)
    gl.bindTexture(texTarget,gl.createTexture())
    for(const param of [gl.TEXTURE_MAG_FILTER,gl.TEXTURE_MIN_FILTER])gl.texParameteri(texTarget,param,gl.LINEAR)
    for(const param of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(texTarget,param,i===2?gl.REPEAT:gl.CLAMP_TO_EDGE)
    gl.uniform1i(uniform(name),i)
  })
  gl.texImage2D(texTarget,0,gl.RGBA,256,256,0,gl.RGBA,gl.UNSIGNED_BYTE,makeNoise())
  return {
    size(map,pond){
      const d=min(px,1.75,Math.sqrt(2200000/(W*wetHeight())))
      sea.width=round(W*d);sea.height=round(wetHeight()*d)
      gl.viewport(0,0,sea.width,sea.height)
      activate(0)
      gl.texImage2D(texTarget,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,map)
      activate(1)
      gl.texImage2D(texTarget,0,gl.RGBA,pond.w,pond.h,0,gl.RGBA,gl.UNSIGNED_BYTE,null)
      gl.uniform1f(u.aspect,W/wetHeight())
      gl.uniform1f(u.level,shore)
    },
    reflect(map){
      activate(0)
      gl.texSubImage2D(texTarget,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,map)
    },
    draw(pond,sw,travel){
      activate(1)
      gl.texSubImage2D(texTarget,0,0,0,pond.w,pond.h,gl.RGBA,gl.UNSIGNED_BYTE,pond.rgba)
      gl.uniform1f(u.level,walk.waterline||shore)
      gl.uniform1f(u.clock,weatherClock)
      gl.uniform1f(u.tide,flow)
      gl.uniform1f(u.swell,sw)
      gl.uniform1f(u.drift,travel)
      gl.uniform1f(u.settled,quietness)
      gl.uniform1f(u.breeze,shoreWind())
      const a=river.state
      gl.uniform4f(u.skyLamp,a.lightX,a.dawn,0,a.heat)
      gl.uniform2f(u.ambient,a.glint,a.gate)
      gl.uniform2f(u.afterglow,a.lightX,a.silver)
      gl.drawArrays(gl.TRIANGLES,0,3)
    }
  }
}

// A software renderer reuses the same displacement field on browsers without WebGL.
function softwareRenderer(){
  const c=sea.getContext('2d',{alpha:false})
  let mw,mh,env,im,w,h
  const tex=makeNoise()
  function value(x,y,o){
    const a=floor(x),b=floor(y),p=x-a,q=y-b
    const l=4*(a&255)+o,r=4*((a+1)&255)+o,t=(b&255)*1024,d=((b+1)&255)*1024
    return lerp(lerp(tex[t+l],tex[t+r],p),lerp(tex[d+l],tex[d+r],p),q)/255-.5
  }
  return {
    size(map){
      const d=min(px,1.3,sqrt(438000/(W*wetHeight())))
      w=sea.width=round(W*d);h=sea.height=round(wetHeight()*d)
      im=c.createImageData(w,h)
      mw=map.width;mh=map.height
      env=map.getContext('2d').getImageData(0,0,mw,mh).data
    },
    reflect(map){
      env=map.getContext('2d').getImageData(0,0,mw,mh).data
    },
    draw(pond,sw,a){
      const T=weatherClock,bank=walk.waterline||shore,wind=shoreWind()
      const sun=river.state
      const zenith=4*(round(.57*(mw-1))+round(.078*(mh-1))*mw)
      const vars=im.data,gr=pond.rgba,gw=pond.w,gh=pond.h,aspect=W/wetHeight()
      for(let j=0;j<h;j++){
        const v=j/h,z=1/(.12+v),d=smooth(0,.32,v),line=(1-v*(1-bank)/(bank))
        const qy=z+a*.2
        const reflectedPath=sun.silver*d*smooth(.33,.52,v)*(1-smooth(.55,1.03,v))
        const y=v*(gh-1),top=floor(y),offs=y-top
        const shade=1-v**.71*.94
        const fog=sun.gate*(1-smooth(-.15,.05,line))
        const reach=abs(wind)*(1-smooth(.014,.19,v*(1-bank)))
        for(let i=0;i<w;i++){
          const u=i/w,qx=(u-.5)*z*aspect-a*.46
          const ax=u*(gw-1),rx=ax-floor(ax)
          const n=4*(floor(ax)+top*gw),l=n+4*gw
          const dx=lerp(lerp(gr[n],gr[n+4],rx),lerp(gr[l],gr[l+4],rx),offs)/255-.502
          const dy=lerp(lerp(gr[n+1],gr[n+5],rx),lerp(gr[l+1],gr[l+5],rx),offs)/255-.502
          const wave=value(qx*3.2-T*.1,qy*3.2-T*.13,0)*.55+value(qx*7+T*.16,qy*12+T*.28,1)*.44+value(qx*17-T*.28,qy*31-T*.56,2)*.21+value(qx*37+T*.52,qy*68+T*.7,3)*.14*d
          const front=v+.043*cos(u*8.7+T*.5)-sw
          const peak=flow?exp(-abs(front)*21):0
          const breeze=reach?reach*smooth(.44,.85,wind>0?u:1-u)*.14:0
          const rise=wave*((.42+.8*d)*(.072-.046*quietness+.26*flow)+breeze)+flow*(.14*peak+sin(qy*13-T*1.6+qx*3.6+1.5*wave)*.04)+dy*(.37+.49*d)
          const x=clamp(u+(.09+1.24*v)*(.016*wave+dx*.78)/aspect)
          let silver=0,ruffle=0
          if(sun.silver>0){
            const cap=value(u*38+T*.37+wave,v*167-T*1.27+1.86*wave,1)
            const fine=value(u*65-T*.53+wave*2,v*306+T+wave,2)
            const strip=cap*.82+fine*.45
            ruffle=sun.silver*strip*(.034+.034*v)
            const gap=abs((x-sun.lightX)*aspect+wave*.034+fine*.029)
            const path=reflectedPath*exp(-gap/(.022+.084*v))
            silver=path*(13+154*smooth(.248,.54,strip))+10*strip*sun.silver*d
          }
          const y2=clamp(line+(rise*5.15+ruffle)*smooth(0,.12,v))
          const index=4*(round(x*(mw-1))+round(y2*(mh-1))*mw)
          const o=4*(j*w+i)
          const lens=clamp(shade+rise*1.68,.035,1)
          const s=max(0,1-abs(v*.83-.11-rise*6)-abs(u-.589+dx*.7)*1.4)
          const glint=s*s*s*s*s*s,light=glint*glint*glint*d*119*sun.glint
          const lit=peak*flow*max(0,55+wave*275)+abs(dy)*55+(tex[o%65536]/60-2)
          vars[o]=lerp(14-8*v,lerp(env[index],env[zenith],fog),lens)+light+lit*.8+silver
          vars[o+1]=lerp(48-23*v,lerp(env[index+1],env[zenith+1],fog),lens)+light*.86+lit+silver*.85
          vars[o+2]=lerp(58-23*v,lerp(env[index+2],env[zenith+2],fog),lens)+light*.72+lit+silver*.58
          if(sun.gate>.001){
            const lane=exp(-abs(u-sun.lightX+.064*wave)/(.011+.074*v))
            const beam=sun.dawn*lane*(.29+.71*d)*(40+236*clamp(.39+wave*1.53+rise*4))
            vars[o]=vars[o]+beam+sun.heat*24*d
            vars[o+1]=vars[o+1]+beam*(.71)+sun.heat*9*d
            vars[o+2]=vars[o+2]+beam*(.34)
          }
          vars[o+3]=255
        }
      }
      c.putImageData(im,0,0)
    }
  }
}
let hardware=false
function surface(){
  hardware=false
  const gl=new URLSearchParams(location.search).get('renderer')!=='soft'&&sea.getContext('webgl',{alpha:false,antialias:false,depth:false,powerPreference:'low-power'})
  if(gl){
    try{
      const renderer=gpuRenderer(gl)
      hardware=true
      return renderer
    }catch(err){
      console.warn('Fallback to software water rendering',err)
      const clone=sea.cloneNode()
      sea.replaceWith(clone);sea=clone
    }
  }
  return softwareRenderer()
}
