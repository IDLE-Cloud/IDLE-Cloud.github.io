let audio=null,live=false,release=null
function engine(){
  const ac=new AudioContext(),t=ac.currentTime
  const mix=ac.createGain()
  mix.gain.value=0
  mix.connect(ac.destination)
  const rain=ac.createGain(),tide=ac.createGain()
  rain.connect(mix)
  tide.connect(mix)
  const generators=[]
  const rate=ac.sampleRate
  function noise(seconds=7){
    const buf=ac.createBuffer(2,Math.floor(seconds*rate),rate)
    for(let ch=0;ch<2;ch++){
      const channel=buf.getChannelData(ch)
      for(let n=0;n<channel.length;n++)channel[n]=Math.random()*2-1
    }
    return buf
  }
  function layer(buf,out,hp,lp,amount,speed,phase,mod){
    const node=ac.createBufferSource(),gain=ac.createGain()
    const hi=ac.createBiquadFilter(),lo=ac.createBiquadFilter()
    hi.type='highpass';hi.frequency.value=hp;hi.Q.value=.52
    lo.type='lowpass';lo.frequency.value=lp;lo.Q.value=.56
    gain.gain.value=amount
    node.buffer=buf
    node.loop=true
    node.playbackRate.value=speed
    node.connect(hi).connect(lo).connect(gain).connect(out)
    node.start(t,phase*buf.duration)
    generators.push(node)
    if(mod){
      const swell=ac.createOscillator(),level=ac.createGain()
      swell.frequency.value=mod
      level.gain.value=.72*amount
      swell.connect(level).connect(gain.gain)
      swell.start(t)
      generators.push(swell)
    }
  }
  const bed=noise()
  layer(bed,rain,130,1100,.22,.82,.14,.033)
  layer(bed,rain,650,5200,.095,1,.31,.056)
  const drops=ac.createBuffer(2,rate*12,rate)
  for(let ch=0;ch<2;ch++){
    const channel=drops.getChannelData(ch)
    for(let d=0;d<940;d++){
      const start=Math.floor(Math.random()*(channel.length-rate*.065))
      const len=Math.floor(rate*(.008+.044*Math.random()))
      const peak=.12+.64*Math.random()**5
      for(let k=0;k<len;k++){
        const s=k/len
        channel[start+k]+=(Math.random()-.5)*peak*Math.min(1,s*22)*Math.exp(-s*6.8)
      }
    }
  }
  layer(drops,rain,340,4200,.44,1,0)
  layer(bed,tide,40,365,.4,.71,.12,.117)
  layer(bed,tide,100,1520,.19,.52,.54,.123)
  layer(bed,tide,260,3880,.10,.92,.75,.084)
  let previous=-1
  function blend(n){
    if(Math.abs(previous-n)<.001)return
    previous=n
    const a=n*Math.PI/2
    rain.gain.setTargetAtTime(Math.cos(a),ac.currentTime,.14)
    tide.gain.setTargetAtTime(Math.sin(a),ac.currentTime,.14)
  }
  return {ac,blend,
    fade(level){mix.gain.setTargetAtTime(level,ac.currentTime,.072)},
    dispose(){generators.forEach(n=>n.stop());ac.close().catch(()=>{})}}
}
