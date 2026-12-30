// At the water the first and last columns of the projection are exactly
// the inverse of mountainSpine's centring and scaling. At the far bank
// they are a perspective view of that same mesh. Interpolate in clip
// coordinates, so each bend has one position during the entire journey.
const bankDepth=.308
function levelAt(d){
  // A tall viewport needs a lower fraction of sky at the shoreline:
  // the user should still be able to reach down and touch the lake.
  const tall=1-smooth(.5,1.16,W/H)
  const before=smooth(0,bankDepth,d)
  const after=smooth(bankDepth,.528,d)
  return lerp(lerp(shore,1,smooth(0,.505,d)),lerp(lerp(shore,.554,before),1,after),tall)
}
function foldCamera(d,yaw,field){
  const u=clamp(d/bankDepth)
  const bank=d<bankDepth?lerp(shore,levelAt(bankDepth),smooth(.39,.99,u)):levelAt(d)
  const sheet=lerp(1,bank,smooth(.44,.82,u))
  const edge=levelAt(max(d,bankDepth))
  const turn=smooth(.34,.97,u)
  const view=mountainCamera(max(d,bankDepth),yaw*turn,W/(H*edge),field.front*turn)
  const {eye,right,up,forward,fx,fy,radius}=view
  const ratio=edge/sheet
  const row=v=>[...v,-v[0]*eye[0]-v[1]*eye[1]-v[2]*eye[2]]
  const fwd=row(forward),vertical=row(up),lateral=row(right)
  const m=field.mapping
  const sx=m?1/(m.scale*m.aspect):.112
  const sz=m?(1-shore)/m.scale:.26*min(W/H,1.3)
  const cx=m?m.ox/m.aspect:.5,cy=m?shore+(1-shore)*m.oz:shore+(1-shore)*.46
  const flatX=[sx*2,0,0,2*cx-1],flatY=[0,0,-2*sz/sheet,1-2*cy/sheet]
  const rx=lateral.map((v,i)=>lerp(flatX[i]*radius,fx*v,turn))
  const ry=vertical.map((v,i)=>lerp(flatY[i]*radius,ratio*fy*v+(1-ratio)*fwd[i],turn))
  const rw=fwd.map((v,i)=>lerp(i===3?radius:0,v,turn))
  ry[1]=ratio*fy*up[1]+turn*(1-ratio)*forward[1]
  // Lift the projection as the paper margin opens, keeping the full field of
  // drifting vapour. Changing clip Y leaves the original lake stroke intact.
  const turnToSide=abs(sin(yaw+field.front*view.high))
  const tall=1-smooth(.63,1.3,W/H)
  const nearLift=(.066+.036*tall)*smooth(.47,.61,d)
  const highLift=(.086+.071*tall+.028*turnToSide)*smooth(.626,1,d)
  const lift=2*lerp(nearLift,highLift,smooth(.64,.89,d))
  for(let i=0;i<4;i++)ry[i]+=lift*rw[i]
  const sky=smooth(.58,.967,u)
  return {...view,d,u,sheet,bank,rx,ry,rw,sky}
}
const multiplyRow=(m,x,y,z)=>m[0]*x+m[1]*y+m[2]*z+m[3]
// A shallow wave travels from the beginning of the stroke to its tip.
// Its shoulders spread in ground space as the rock rises. Do not warp
// the original samples: their projection and the mesh use this same law.
function liftAt(u,s,r){
  if(u>=1)return 1
  const slide=u-.144*s*(1-smooth(.42,.93,u))
  const body=smooth(.005,.852,slide)
  const brim=.84*(1-smooth(.03,.72,slide))
  return body*lerp(smooth(.28*brim,brim+.115,r),1,smooth(.46,.79,u))
}
function waterTrack(field,points){
  const {n,axis,height,ridge,mapping:m,closest}=field
  function cell(v){
    let l=0,h=n-1
    while(h-l>1){
      const j=(l+h)>>1
      if(axis[j]<v)l=j
      else h=j
    }
    return l
  }
  const track=m?points.map(p=>({x:(p.x*m.aspect-m.ox)*m.scale,z:(p.y-m.oz)*m.scale})):mountainSpine(points,1).nodes
  return track.map(({x,z})=>{
    const i=cell(x),j=cell(z),k=j*n+i
    const a=(x-axis[i])/(axis[i+1]-axis[i]),b=(z-axis[j])/(axis[j+1]-axis[j])
    // Barycentric weights for exactly the two triangles used in terrainVertices.
    const read=arr=>(1-max(a,b))*arr[k]+abs(a-b)*arr[k+(a>b?1:n)]+min(a,b)*arr[k+n+1]
    return {x,z,y:read(height),s:read(closest),r:read(ridge)}
  })
}
function projectTrack(track,cam){
  return track.map(p=>{
    const {x,z}=p,y=p.y*liftAt(cam.u,p.s,p.r)
    const w=max(.062,multiplyRow(cam.rw,x,y,z))
    return [W*.5*(1+multiplyRow(cam.rx,x,y,z)/w),H*.5*cam.sheet*(1-multiplyRow(cam.ry,x,y,z)/w)]
  })
}
