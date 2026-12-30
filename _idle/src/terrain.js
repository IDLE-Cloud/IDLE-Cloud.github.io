// Ground coordinates are x (east), y (up), z (towards the viewer at the
// initial bearing). The spine is sampled by distance, never by event count.
function mountainSpine(points,aspect){
  const p=points?.length>1?points:null
  const n=124
  let nodes=[],mapping=null
  if(p){
    let arc=0
    const xy=[]
    for(const v of p){
      const x=v.x*aspect,y=v.y,last=xy.at(-1)
      if(last)arc+=Math.hypot(x-last.x,y-last.y)
      if(!last||arc>last.t+.0000001)xy.push({x,y,t:arc})
    }
    if(arc>1e-5){
      const mid=k=>(min(...xy.map(v=>v[k]))+max(...xy.map(v=>v[k])))*.5
      const ox=mid('x'),oz=mid('y')
      const scale=2.66/max(...xy.map(v=>Math.hypot(v.x-ox,v.y-oz)))
      mapping={ox,oz,scale,aspect}
      nodes=Array.from({length:n+1},(_,i)=>{
        const v=sample(xy,arc*i/n)
        return {x:(v.x-ox)*scale,z:(v.y-oz)*scale,s:i/n}
      })
    }
  }
  // A stable divide per project when a visitor hasn't drawn a stroke.
  // The same function runs in the worker and on the main thread.
  if(!nodes.length&&points?.slug){
    let seed=7
    for(const c of points.slug)seed=(Math.imul(31,seed)+c.charCodeAt(0))>>>0
    const rnd=randomSource(seed),a=rnd()*2*PI,b=rnd()*2*PI
    const width=.36+.24*rnd(),rate=5.7+4.5*rnd()
    nodes=Array.from({length:n+1},(_,i)=>{
      const s=i/n
      return {x:(s-.5)*5.32,z:width*sin(s*rate+a)+.18*sin(s*16+b)+.07*sin(s*29+a),s}
    })
  }
  if(!nodes.length)nodes=Array.from({length:n+1},(_,i)=>{
    const s=i/n
    return {x:(s-.5)*5.32,z:-.09+.22*sin(s*7.6+.3)+.12*sin(s*18-.5),s}
  })
  // The long axis defines a natural first view, even for a vertical gesture.
  let xx=0,xz=0,zz=0
  for(const v of nodes){xx+=v.x*v.x;xz+=v.x*v.z;zz+=v.z*v.z}
  const front=-.5*Math.atan2(2*xz,xx-zz)
  return {nodes,front,gesture:!!mapping,mapping}
}

// A fixed valley surrounds a changing watershed. Distance to the hand-drawn
// divide is rasterised once per gesture, then we add spurs and weathering.
function terrainField(spine,n=385){
  const mid=n>>1,size=n*n
  const axis=Float32Array.from({length:n},(_,i)=>{
    const t=(i-mid)/mid
    return 5.12*t+14.5*t**7
  })
  const height=new Float32Array(size),ridge=new Float32Array(size)
  const distance=new Float32Array(size).fill(16)
  const closest=new Float32Array(size)
  const nodes=spine.nodes
  const segments=nodes.slice(1).map((v,i)=>{
    const {x,z}=nodes[i],dx=v.x-x,dz=v.z-z
    return {x,z,dx,dz,inv:1/(dx*dx+dz*dz||1)}
  })
  const limit=round(mid*.725)
  for(let j=mid-limit;j<=mid+limit;j++){
    const z=axis[j]
    for(let i=mid-limit;i<=mid+limit;i++){
      const x=axis[i],k=j*n+i
      const jitter=spine.gesture?0:1
      const a=x+jitter*.193*turbulence(x*1.65,z*2.2+13,3)
      const b=z+jitter*.26*turbulence(x*2.4+78,z*1.6,3)
      let best=16,near=0
      for(let l=0;l<segments.length;l++){
        const v=segments[l],ax=a-v.x,bz=b-v.z
        const t=clamp((ax*v.dx+bz*v.dz)*v.inv)
        const du=ax-t*v.dx,dv=bz-t*v.dz
        const d=du*du+dv*dv
        if(d<best){best=d;near=(l+t)/segments.length}
      }
      distance[k]=sqrt(best);closest[k]=near
    }
  }
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const x=axis[i],z=axis[j],k=i+j*n
    const r=sqrt(x*x+z*z),s=closest[k],d=distance[k]
    const broad=turbulence(x*.51-22,z*.5+29,5)
    const broken=turbulence(x*2.13+18,z*2.33,5)
    const fold=abs(turbulence(x*4.9+13,z*3.6,4))
    const ravine=abs(turbulence(x*1.05+broken,z*1.07+54,4))
    const hills=.4+1.16*broad+.29*broken-.18*fold
    const skirts=smooth(3,5.1,r)*(1-smooth(5.8,7.2,r))
    const wall=smooth(5.8,8.5,r)*(1-smooth(9,14.8,r))
    const flank=abs(x+.38*sin(z*1.9))/(r+.1)
    const foot=.21+hills*.54+.16*ravine+
      skirts*(.03+.19*flank+.26*broad)+wall*(.55+1.13*broad+.32*broken-.54*ravine)
    const base=lerp(.14,.18+max(0,foot-.18),1-smooth(4.3,6.4,r)*(1-smooth(6.4,8.5,r)))
    if(d>2.2){height[k]=base;continue}
    const spineRise=.78+.63*pow(max(0,sin(PI*s)),.64)
      +.53*exp(-((s-.59)**2)/.0044)+.4*exp(-((s-.27)**2)/.0055)
      +.26*exp(-((s-.83)**2)/.0021)+.16*cos(s*39+1.4)+.088*sin(84*s)
    const relief=.99+(.51+sin(s*22)*.14)*broad+.262*broken
    // Keep the divide pinned to the actual samples. Weather the shoulders only.
    const rugged=spine.gesture?1+(.83*broken+.4*fold)*smooth(.008,.23,d):1
    const far=d*max(.5,rugged)/max(.43,relief*(spine.gesture?.74:1))
    // Broad talus gives way to a narrow broken cap. Dampen along-spine
    // variation away from the crest to avoid seams at the medial axis.
    const cap=lerp(1.27,spineRise,exp(-d*2.3))
    const spur=exp(-far*.84)*(.22+.48*max(0,.34-abs(ravine)))
    const rock=(cap*.59*exp(-far*1.12)+cap*.41*(1-smooth(.065,.69,far)))
    const strength=exp(-d*1.46)
    const elevation=(.18+rock+spur+(.53*broken-.45*fold+.071)*strength)
    const spineBlend=1-smooth(.6,1.92,d)
    const delta=elevation-base
    height[k]=base+spineBlend*(delta+sqrt(delta*delta+.023))*.5
    ridge[k]=exp(-d*3.7)*spineBlend
  }
  return {n,axis,height,ridge,front:spine.front,closest,gesture:spine.gesture,mapping:spine.mapping}
}

// Project the SAME mesh with a moving eye. The last ascent looks down on
// the divide in its original page orientation.
function mountainCamera(d,yaw,aspect,front){
  const high=smooth(.58,1,d),near=smooth(.23,.625,d)
  const angle=yaw+front*(1-high)
  const pitch=.009+.221*near+1.127*high
  const aim=1.32+.038*near-.026*high
  const overhead=7.82*max(.681,abs(sin(yaw+front)))
  const field=lerp(lerp(6.86,4.39,smooth(0,.31,d))-1.04*near,overhead,high)
  // The long ridge fills a wide screen. In portrait pull back just enough
  // when the same ridge rotates across the short dimension.
  const across=abs(cos(yaw+front*high))
  const span=lerp(3.85+across*2.52,2.93+across*1.91,near)
  const size=max(field,lerp(span,7.05,high)/aspect)
  const lens=min(3.58-.19*near-.42*high,2*(7.92-2.26*near+5.31*high)/size)
  const radius=lens*size*.5
  const ca=cos(angle),sa=sin(angle),ce=cos(pitch),se=sin(pitch)
  return {d,angle,high,near,pitch,eye:[radius*sa*ce,aim+radius*se,radius*ca*ce],
          right:[ca,0,-sa],up:[-sa*se,ce,-ca*se],forward:[-sa*ce,-se,-ca*ce],
          fx:lens/aspect,fy:lens,radius}
}
function terrainVertices(field,withTrees=true){
  const {n,axis,height,ridge}=field
  const stride=8,verts=new Float32Array(n*n*stride)
  const trees=[],rng=randomSource(92371)
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const k=j*n+i,x=axis[i],z=axis[j],y=height[k]
    const dx=(height[k+(i<n-1?1:0)]-height[k-(i?1:0)])/(axis[min(n-1,i+1)]-axis[max(0,i-1)])
    const dz=(height[k+(j<n-1?n:0)]-height[k-(j?n:0)])/(axis[min(n-1,j+1)]-axis[max(0,j-1)])
    const len=1/sqrt(1+dx*dx+dz*dz)
    const shade=(dx*.88+.39+dz*.31)*len
    // Diffuse light plus a five-cell concavity estimate, stable under orbit.
    const cavity=i>5&&i<n-6&&j>5&&j<n-6?
      (y*4-height[k-5]-height[k+5]-height[k-n*5]-height[k+n*5])/(axis[i+5]-axis[i-5]+axis[j+5]-axis[j-5]):0
    const light=clamp(.304+shade*.41+clamp(cavity,-.6,.6)*.35)
    const r=ridge[k]
    verts.set([x,y,z,light,len,r,0,field.gesture?field.closest[k]:-1-field.closest[k]],k*stride)
    if(!withTrees||y<.38||len<.24||x*x+z*z>21||rng()>.12+.32*len-.07*r)continue
    const h=.014+.037*rng()**2
    const w=h*(.093+.18*rng())
    const a=x+(rng()-.5)*.017,b=z+(rng()-.5)*.017
    const base=y-.012
    for(const [side,t] of [[-w,0],[w,0],[0,1]]){
      trees.push(a,base+t*h,b,light,len,-1,side,t)
    }
  }
  // Strips are batched so WebGL 1 can address them with 16-bit indices.
  const strips=[]
  const rows=floor(64000/n)-1
  for(let row=0;row<n-1;row+=rows){
    const count=min(rows,n-1-row)
    const ids=new Uint16Array(6*(n-1)*count)
    let offset=0
    for(let j=0;j<count;j++)for(let i=0;i<n-1;i++){
      const k=i+j*n
      ids[offset++]=k;ids[offset++]=k+n;ids[offset++]=k+n+1
      ids[offset++]=k;ids[offset++]=k+n+1;ids[offset++]=k+1
    }
    strips.push({row,ids})
  }
  return {verts,strips,trees:new Float32Array(trees)}
}


// Granite, pine cover and cloud bands use terrain coordinates, so that a
// ledge seen from the side can be recognised from above.
const skyKinds=`
precision highp float;
uniform sampler2D grain;
uniform vec3 eye, side, up, forward;
uniform vec2 focal;
uniform float clock, altitude, depth, radius, fold, skyFade, reflected;
uniform vec2 waterCut;
float g(vec2 p){return texture2D(grain,(p+.5)/256.).r;}
float f(vec2 p){
  mat2 rot=mat2(1.62,1.24,-1.24,1.62);
  float v=.51*g(p);
  p=rot*p+28.1;v+=.26*g(p);
  p=rot*p+13.1;v+=.139*g(p);
  p=rot*p+35.1;v+=.091*g(p);
  return v;
}
vec3 airTint(vec3 ray){
  float warmth=.24+.67*altitude+.21*smoothstep(.35,.69,depth);
  float sideLight=pow(max(0.,dot(ray,normalize(vec3(-.28,.14,-.97)))),4.);
  return mix(vec3(.733,.808,.822),vec3(1.,.93,.805),(.12+.76*sideLight)*warmth);
}
`
const skyMaterial=skyKinds+`
varying vec2 uv;
void main(){
  vec3 ray=normalize(forward+side*(uv.x*2.-1.)/focal.x+up*(1.-2.*uv.y)/focal.y);
  vec3 haze=airTint(ray);
  float top=smoothstep(.04,.45,ray.y);
  vec2 p=ray.xz/(.24+max(0.,ray.y))*3.5+clock*.013;
  float veil=f(p+f(p*1.3)*.57)-.45;
  vec3 col=mix(haze,vec3(.332,.45,.528),top*.9);
  col+=veil*.19*smoothstep(-.07,.37,ray.y);
  vec2 q=normalize(ray.xz+vec2(.00001));
  // A low distant horizon with long sloping shoulders. Layer fog follows
  // the cloud deck, not the individual teeth of the distant skyline.
  float hazeLevel=.027*(f(q*13.+vec2(3.,28.)+clock*.017)-.5);
  for(int i=0;i<4;i++){
    float k=float(i);
    float base=.113-.041*k;
    float h=base+.235*(f(q*3.05+63.7*k)-.5)+.049*(f(q*16.5+13.8*k)-.5)
      +.018*(f(q*60.+27.9*k)-.5)+.004*(g(q*225.)-.5);
    float m=smoothstep(-.001,.001,h-ray.y);
    vec3 ink=mix(haze,vec3(.175,.31,.408),.12+k*.072);
    float drift=.043*(f(q*5.7+ray.y*vec2(2.,57.)+k*7.+clock*.031)-.5);
    float fog=smoothstep(-.06,.087,base-ray.y+hazeLevel+drift);
    col=mix(col,mix(ink,haze,.93*fog),m);
  }
  float glint=pow(max(0.,dot(ray,normalize(vec3(-.28,.129,-.97)))),31.);
  col+=glint*vec3(.13,.097,.063);
  col+=.017*(g(gl_FragCoord.xy)-.5);
  gl_FragColor=vec4(col,skyFade*(1.-smoothstep(waterCut.x,waterCut.x+.074,uv.y)));
}`
const peakVertex=`
precision highp float;
attribute vec3 pos,shade;
attribute vec2 branch;
uniform vec3 side;
uniform vec4 rx,ry,rw;
uniform float fold, reflected, clock;
varying vec3 point,lighting;
varying float along;
void main(){
  point=pos+side*branch.x;
  lighting=shade;
  along=branch.y;
  float s=along>=0.?along:-along-1.;
  float slide=fold-.144*s*(1.-smoothstep(.42,.93,fold));
  float body=smoothstep(.005,.852,slide);
  float brim=.84*(1.-smoothstep(.03,.72,slide));
  float rise=body*mix(smoothstep(.28*brim,brim+.115,shade.z),1.,smoothstep(.46,.79,fold));
  vec4 p=vec4(point.x,point.y*rise,point.z,1.);
  if(reflected>.5){
    float wave=sin(p.z*49.+p.y*27.+clock*2.7)+.54*sin(p.x*3.8+p.z*88.-clock*3.6);
    p.x+=wave*p.y*.045;
    p.y*=(-.57+.053*wave);
  }
  float w=dot(rw,p);
  // Before the camera turns, w is constant. Resolve overlapping slopes
  // by their height until perspective takes over.
  float relief=abs(p.y)*.013*(1.-smoothstep(.34,.75,fold));
  gl_Position=vec4(dot(rx,p),dot(ry,p),w*1.001-.121-relief,w);
}`
const peakMaterial=skyKinds+`
varying vec3 point,lighting;
varying float along;
void main(){
  vec3 p=point;
  float alongPath=along>=0.?along:-along-1.;
  float slide=fold-.144*alongPath*(1.-smoothstep(.42,.93,fold));
  float edge=.84*(1.-smoothstep(.03,.72,slide));
  float wet=smoothstep(-.014,.2,slide)*smoothstep(.37*edge,edge+.105,lighting.z);
  float baseFog=skyFade*(1.-smoothstep(waterCut.x,waterCut.x+.075,1.-gl_FragCoord.y*waterCut.y));
  float cover=max(baseFog,wet);
  if(cover<.002)discard;
  if(reflected>.5){
    vec2 ripple=gl_FragCoord.xy*vec2(.021,.43)+vec2(clock*.34,clock*1.67);
    float v=f(ripple+1.8*g(ripple*.12));
    float a=wet*smoothstep(.07,.36,fold)*(1.-smoothstep(.43,.739,fold));
    vec3 echo=mix(vec3(.025,.093,.136),vec3(.54,.717,.77),lighting.x*.39+v*.26);
    gl_FragColor=vec4(echo,a*(.54-.31*v)*smoothstep(.16,.58,v));
    return;
  }
  vec3 v=p-eye;
  vec3 ray=normalize(v);
  float r=length(v);
  vec3 mist=airTint(ray);
  float y=p.y;
  vec2 xz=p.xz;
  vec2 rock=vec2(xz.x*.75-xz.y*.58+y*.067,xz.x*.38+xz.y*.63+y*.31);
  rock+=.038*vec2(f(xz*10.+y*3.),f(xz*23.-y*6.));
  rock+=.012*vec2(g(xz*91.+y*15.),g(xz*30.-y*21.));
  vec2 ferns=xz+vec2(.27,-.32)*y;
  float slant=lighting.y;
  float grit=g(ferns*227.);
  float face=f(rock*vec2(38.,17.)+2.2*g(rock*5.1));
  float leaf=f(ferns*50.);
  float stone=smoothstep(.32,.94,1.-slant+face*.57-.29+.23*(leaf-.48));
  float verticals=abs(g(rock*vec2(65.,20.)+.27*leaf)-.45);
  float fleck=(grit-.5)*.22+(leaf-.5)*.74;
  float temp=.69*altitude+.52*smoothstep(.32,.72,depth);
  vec3 granite=mix(vec3(.062,.126,.18),vec3(.506,.567,.583),lighting.x);
  granite+=(face-.48)*.24-(verticals-.25)*.14+(leaf-.48)*.12;
  vec3 woodland=mix(vec3(.026,.084,.112),vec3(.245,.369,.36),lighting.x);
  woodland+=fleck*.48;
  vec3 col=mix(woodland,granite,stone*.83);
  if(lighting.z<0.)col=woodland*.64+grit*.038;
  float bright=pow(max(.0001,lighting.x),2.46);
  // When an ascent reveals the gesture, a gap in the cloud travels over
  // its crest, lighting the actual rock and only where it faces the sun.
  float spine=max(0.,lighting.z);
  float shaft=1.-smoothstep(.016,.136,abs(along-(fract(clock/13.)*1.49-.24)));
  float crestLight=altitude*spine*spine*step(0.,along)*(.45+shaft*.72);
  col+=vec3(.215,.149,.077)*crestLight*(.45+.84*lighting.x);
  col+=vec3(.065,.037,.022)*bright;
  col+=vec3(.36,.264,.138)*bright*(.26+temp)*smoothstep(.49,1.77,y);
  float highRock=smoothstep(1.17,2.35,y)*lighting.x;
  col+=vec3(.16,.131,.085)*highRock;
  vec2 shift=vec2(.041*clock,.014*clock);
  float banks=f(xz*.85+shift+vec2(18.,26.));
  float curls=f(xz*vec2(1.54,2.38)+shift*1.26+banks*1.35);
  float drift=.1*(g(xz*13.+shift)-.5);
  float cloudBase=.72+.225*smoothstep(.38,.76,depth)+.103*altitude;
  float height=y-cloudBase-(1.04+.52*altitude)*(banks-.48)-.78*(curls-.5)-drift
    +altitude*(.41*spine-.24+.065*shaft)+.16*spine;
  float cloud=1.-smoothstep(-.27,.5,height);
  vec3 white=mix(mist,vec3(.983,.978,.916),.18+.29*altitude);
  float distanceToRange=r/max(3.6,radius);
  float front=smoothstep(.14,.77,distanceToRange);
  float nearMist=(1.-smoothstep(.21,.64,distanceToRange))*smoothstep(3.3,5.,length(xz));
  float thickness=cloud*(.15+.792*front+.42*nearMist);
  float air=1.-exp(-.446*max(0.,distanceToRange-.32)-.139*max(0.,r-radius));
  float border=smoothstep(7.8,13.9,length(xz));
  air=mix(air,.94,border);
  col=mix(col,mist,clamp(air,0.,1.));
  float sheet=smoothstep(.05,.79,cloud)*.068;
  vec3 shaded=white+(banks+curls-1.)*(.115+.058*altitude);
  col=mix(col,shaded,clamp(thickness+sheet*(1.-thickness),0.,1.));
  float stream=f(vec2((dot(xz,side.xz)-shift.x)*1.96,y*8.7+banks+.15*clock));
  float plume=smoothstep(.46,.78,stream)*(.12+cloud*.56)*front;
  col=mix(col,white,plume);
  col=mix(col,mist,border*(1.-altitude));
  // A separate cloud plane drifts between the camera and the lower
  // shoulders of the ridge. It has parallax of its own during a turn.
  if(altitude>.025){
    vec2 above=p.xz+ray.xz*(2.49-y)/min(-.25,ray.y);
    vec2 drift=above*.87+vec2(clock*.049,clock*.019);
    float stratus=f(drift+f(drift*2.8)*.69);
    float strands=f(drift*vec2(2.72,6.4)+stratus*1.59);
    float opening=smoothstep(.32,.779,.65*stratus+.35*strands);
    float curtain=altitude*opening*(1.-smoothstep(1.,2.61,y)*.82);
    col=mix(col,white+vec3(.043)*(stratus-.43),curtain*.91);
  }
  col+=.022*(g(gl_FragCoord.xy)-.5);
  // Reflected light narrows to a silver crest. As the rock dries the
  // very same facets start catching directional light instead.
  if(fold<.84){
    float skin=smoothstep(.12,.76,slide);
    float shine=smoothstep(.66,.99,spine)*(1.-skin);
    float ripples=f(vec2((p.x+.48*p.z)*18.-clock*.47,p.z*76.+p.y*6.+clock*.56));
    vec3 silver=mix(vec3(.08,.195,.263),vec3(.596,.739,.777),lighting.x);
    silver+=vec3(.44,.453,.42)*shine+vec3(.23)*(ripples-.48);
    vec3 shoal=mix(silver,col,skin);
    col=mix(shoal,col,smoothstep(.48,.81,fold));
    cover*=mix(.67+.25*shine,1.,smoothstep(.12,.69,fold));
  }
  gl_FragColor=vec4(col,cover);
}`
function rangeGL(gl){
  function buffer(data,kind=gl.ARRAY_BUFFER){
    const v=gl.createBuffer()
    gl.bindBuffer(kind,v);gl.bufferData(kind,data,gl.STATIC_DRAW)
    return v
  }
  function link(vertex,fragment){
    const program=gl.createProgram()
    for(const [type,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
      const shader=gl.createShader(type)
      gl.shaderSource(shader,src);gl.compileShader(shader)
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader))
      gl.attachShader(program,shader);gl.deleteShader(shader)
    }
    gl.bindAttribLocation(program,0,vertex===vshader?'position':'pos')
    if(vertex!==vshader){gl.bindAttribLocation(program,1,'shade');gl.bindAttribLocation(program,2,'branch')}
    gl.linkProgram(program)
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
    const u={}
    for(const name of ['eye','side','up','forward','focal','clock','altitude','depth','fold','skyFade','reflected','waterCut','rx','ry','rw','radius','grain']){
      u[name]=gl.getUniformLocation(program,name)
    }
    return (cam,time,reflected=0)=>{
      gl.useProgram(program)
      gl.uniform3fv(u.eye,cam.eye);gl.uniform3fv(u.side,cam.right)
      gl.uniform3fv(u.up,cam.up);gl.uniform3fv(u.forward,cam.forward)
      gl.uniform2f(u.focal,cam.fx,cam.fy)
      gl.uniform1f(u.clock,time);gl.uniform1f(u.altitude,cam.high)
      gl.uniform1f(u.depth,cam.d);gl.uniform1f(u.fold,cam.u)
      gl.uniform1f(u.skyFade,cam.sky)
      gl.uniform1f(u.reflected,reflected)
      gl.uniform2f(u.waterCut,cam.bank/cam.sheet,1/gl.drawingBufferHeight)
      gl.uniform4fv(u.rx,cam.rx);gl.uniform4fv(u.ry,cam.ry);gl.uniform4fv(u.rw,cam.rw)
      gl.uniform1f(u.radius,cam.radius);gl.uniform1i(u.grain,0)
    }
  }
  const sky=link(vshader,skyMaterial),rock=link(peakVertex,peakMaterial)
  const triangle=buffer(new Float32Array([-1,-1,3,-1,-1,3]))
  gl.activeTexture(gl.TEXTURE0)
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
  for(const f of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,f,gl.LINEAR)
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,256,256,0,gl.RGBA,gl.UNSIGNED_BYTE,makeNoise())
  let buffers=[],parts=[],mesh,pines,count
  function pointTo(buf,off){
    gl.bindBuffer(gl.ARRAY_BUFFER,buf)
    for(let i=0;i<3;i++){
      gl.enableVertexAttribArray(i)
      gl.vertexAttribPointer(i,i===2?2:3,gl.FLOAT,false,32,off+12*i)
    }
  }
  return {
    gpu:true,
    upload(field){
      buffers.forEach(b=>gl.deleteBuffer(b))
      const {verts,strips,trees}=terrainVertices(field)
      mesh=buffer(verts);pines=buffer(trees);count=trees.length/8
      parts=strips.map(({row,ids})=>({offset:row*field.n*32,buffer:buffer(ids,gl.ELEMENT_ARRAY_BUFFER),length:ids.length}))
      buffers=[mesh,pines,...parts.map(p=>p.buffer)]
    },
    draw(cam,t){
      gl.viewport(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight)
      gl.disable(gl.DEPTH_TEST)
      gl.clearColor(0,0,0,0)
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
      gl.bindBuffer(gl.ARRAY_BUFFER,triangle)
      gl.enableVertexAttribArray(0)
      gl.disableVertexAttribArray(1);gl.disableVertexAttribArray(2)
      gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0)
      if(cam.sky>0){sky(cam,t);gl.drawArrays(gl.TRIANGLES,0,3)}
      gl.enable(gl.DEPTH_TEST)
      const drawRelief=()=>{
        for(const p of parts){
          pointTo(mesh,p.offset)
          gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,p.buffer)
          gl.drawElements(gl.TRIANGLES,p.length,gl.UNSIGNED_SHORT,0)
        }
      }
      if(cam.u>.07&&cam.u<.739){
        // The early reflection follows the same geometry below the plane.
        // The distant view takes over as the shore recedes.
        rock(cam,t,1);drawRelief()
        gl.clear(gl.DEPTH_BUFFER_BIT)
      }
      rock(cam,t);drawRelief()
      if(cam.u>.96){pointTo(pines,0);gl.drawArrays(gl.TRIANGLES,0,count)}
    }
  }
}


// Software renderer. Project the same triangles and keep the nearest
// surface at every pixel. A reduced mesh, per-vertex lighting and mist
// keep turning possible even when the browser has disabled WebGL.
function rangeSoftware(canvas){
  const ctx=canvas.getContext('2d',{alpha:true})
  let geo,mesh,frame,depth,x,y,z,shade,warm,banks,cover
  function upload(field){
    geo=field
    mesh=terrainVertices(field,false)
    const n=geo.height.length
    cover=new Float32Array(n)
    x=new Float32Array(n);y=new Float32Array(n);z=new Float32Array(n)
    shade=new Float32Array(n);warm=new Float32Array(n);banks=new Float32Array(n)
    for(let i=0;i<n;i++){
      const a=mesh.verts[i*8],b=mesh.verts[i*8+2]
      banks[i]=.81*turbulence(a*.77+18,b*.91+26,3)+.47*turbulence(a*2.1,b*2.37,3)
    }
  }
  function draw(cam,time){
    const {width:w,height:h}=canvas
    if(!frame||frame.width!==w||frame.height!==h){
      frame=ctx.createImageData(w,h)
      depth=new Float32Array(w*h)
    }
    depth.fill(0)
    const out=frame.data
    const {rx,ry,rw,eye:E,fx,fy,high,radius,angle}=cam
    const v=mesh.verts
    const fxw=fx*w*.5,fyh=fy*h*.5
    const sun=.19+.81*max(0,cos(angle-.25))**8
    // Far silhouettes live on the viewing circle, so that the background
    // also tracks a full turn without a seam.
    const profile=new Float32Array(w*4)
    for(let i=0;i<w;i++){
      const b=angle-Math.atan((i-w*.5)/fxw)
      for(let k=0;k<4;k++){
        const a=.113-.041*k+.26*turbulence(cos(b)*3.05+23*k,sin(b)*3.05,6)
        profile[i*4+k]=a+cam.pitch>1.5?-h:round(h*.5-fyh*Math.tan(a+cam.pitch))
      }
    }
    const cut=cam.bank/cam.sheet
    for(let j=0;j<h;j++){
      const fill=cam.sky*(1-smooth(cut,cut+.075,j/h))
      const sky=smooth(.01,.41,(h*.5-j)/fyh-cam.pitch)
      const dusk=.5*sun*(1-sky)
      for(let i=0;i<w;i++){
        let col=198-81*sky+26*dusk
        for(let k=0;k<4;k++){
          const gap=j-profile[i*4+k]
          if(gap>=0)col=193-(17+7*k)*(1-smooth(0,.12*fyh,gap))
        }
        const line=(i+j*w)*4
        col+=samples[(line*2719+j)&65535]*4.6
        out[line]=col-12+dusk*14;out[line+1]=col+3;out[line+2]=col+11-dusk*16;out[line+3]=255*fill
      }
    }
    const cloudBase=.69+.21*smooth(.38,.76,cam.d)+.19*high
    const shaft=(time/13%1)*1.49-.24
    for(let i=0,k=0;i<x.length;i++,k+=8){
      const a=v[k]-E[0],b=v[k+1]-E[1],c=v[k+2]-E[2]
      const s=v[k+5],light=v[k+3],slope=v[k+4]
      const along=geo.closest[i]
      const slide=cam.u-.144*along*(1-smooth(.42,.93,cam.u))
      const edge=.84*(1-smooth(.03,.72,slide))
      const wet=smooth(-.014,.2,slide)*smooth(.37*edge,edge+.105,s)
      cover[i]=wet*lerp(.78,1,smooth(.1,.66,slide))
      const lift=liftAt(cam.u,along,s)
      const sx=v[k],sy=v[k+1]*lift,sz=v[k+2]
      const d=multiplyRow(rw,sx,sy,sz)
      if(d<=.065){z[i]=0;continue}
      const inv=1/d
      z[i]=inv*(1+sy*(.013/.121)*(1-smooth(.34,.75,cam.u)))
      x[i]=w*.5*(1+multiplyRow(rx,sx,sy,sz)*inv)
      y[i]=h*.5*(1-multiplyRow(ry,sx,sy,sz)*inv)
      const r=sqrt(a*a+b*b+c*c)
      const fog=clamp(1-exp(-.49*max(0,r/radius-.32)-.132*max(0,r-radius)))
      const sky=smooth(8,14,sqrt(v[k]**2+v[k+2]**2))
      const cloud=banks[i]+.22*noise(v[k]*1.7+.054*time,v[k+2]*2-.027*time)
      const mist=(1-smooth(-.31,.52,v[k+1]-cloudBase-cloud+s*(.12+high*.71)))*
        (.21+.77*smooth(.17,.78,r/radius))
      const beam=geo.gesture?high*s*s*(.57+.91*(1-smooth(.03,.16,abs(v[k+7]-shaft)))):0
      const glow=light*light*(.18+.52*high)*smooth(.6,2.2,v[k+1])+.34*beam
      let col=29+light*78+12*(1-slope)+glow*78
      col=lerp(col,199+9*sun,max(fog,sky))
      const silver=45+116*light+95*smooth(.66,.99,s)
      shade[i]=lerp(silver,lerp(col,212+cloud*31+high*8,mist*(1-sky)),smooth(.1,.75,slide))
      warm[i]=glow*(1-mist)+high*.28+sun*.22
    }
    function triangle(a,b,c){
      if(!z[a]||!z[b]||!z[c]||cam.sky+cover[a]+cover[b]+cover[c]<.002)return
      const ax=x[a],ay=y[a],bx=x[b],by=y[b],cx=x[c],cy=y[c]
      const l=max(0,ceil(min(ax,bx,cx))),r=min(w-1,floor(max(ax,bx,cx)))
      const start=max(0,ceil(min(ay,by,cy))),end=min(h-1,floor(max(ay,by,cy)))
      if(start>end||l>r)return
      const det=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy)
      if(abs(det)<.00001)return
      const ua=(by-cy)/det,va=(cx-bx)/det,ub=(cy-ay)/det,vb=(ax-cx)/det
      for(let j=start;j<=end;j++){
        const fill=cam.sky*(1-smooth(cut,cut+.075,j/h))
        let m=(l-cx)*ua+(j-cy)*va,n=(l-cx)*ub+(j-cy)*vb
        for(let i=l,p=j*w+l;i<=r;i++,p++,m+=ua,n+=ub){
          const q=1-m-n
          if(m<-.00001||n<-.00001||q<-.00001)continue
          const inv=m*z[a]+n*z[b]+q*z[c]
          if(inv<=depth[p])continue
          const alpha=max(fill,m*cover[a]+n*cover[b]+q*cover[c])
          if(alpha<.003)continue
          depth[p]=inv
          const k=p*4
          const beam=m*warm[a]+n*warm[b]+q*warm[c]
          let s=m*shade[a]+n*shade[b]+q*shade[c]
          s+=samples[(p*2731)&65535]*(17-s*.044)
          out[k]=s-17+beam*33;out[k+1]=s+3;out[k+2]=s+12-beam*31;out[k+3]=255*alpha
        }
      }
    }
    for(const {row,ids} of mesh.strips){
      const k=row*geo.n
      for(let j=0;j<ids.length;j+=3)triangle(k+ids[j],k+ids[j+1],k+ids[j+2])
    }
    ctx.putImageData(frame,0,0)
  }
  return {gpu:false,upload,draw}
}
