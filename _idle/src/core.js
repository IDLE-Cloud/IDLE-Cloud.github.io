const $ = selector=>document.querySelector(selector)
const $$ = selector=>Array.from(document.querySelectorAll(selector))
const el=document.documentElement
const {sin,cos,sqrt,exp,abs,min,max,round,floor,ceil,PI,pow}=Math
const tau=2*PI
const lerp=(a,b,t)=>a+(b-a)*t
const clamp=(v,lo=0,hi=1)=>max(lo,min(hi,v))
const ease=x=>x*x*(3-2*x)
const smooth=(a,b,x)=>ease(clamp((x-a)/(b-a)))
const towards=(v,target,rate,dt)=>Math.abs(v-target)<.0001?target:lerp(v,target,1-exp(-dt*rate))
function randomSource(seed){
  return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
}
function layer(w,h){
  const sheet=document.createElement('canvas')
  sheet.width=w;sheet.height=h
  return sheet
}
let sea=$('#sea'),pen=$('#trace'),air=$('#air')
let W=0,H=0,px=1,shore=.345,T=0,flow=0,quietness=0,free=false,pane=''
let quietSince=0,weatherClock=0
const toScreen=p=>[p.x*W,(shore+p.y*(1-shore))*H]
const wetHeight=()=>H*(1-shore)
const fmtDate=t=>{const d=new Date(t);return [d.getFullYear(),d.getMonth()+1,d.getDate()].map(v=>String(v).padStart(2,'0')).join('.')}
