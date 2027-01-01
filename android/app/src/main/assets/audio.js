'use strict'
;(() => {
  let ctx, music, drums, ready, take=0, current=null, bgm=.78, sfx=.92
  const buffers=new Map()
  const hits=['don','ka','don2','ka2']
  const url=id=>'./assets/audio/'+id+'.wav'
  // One short metal strike with a soft wooden attack. Bake once, just like the skin samples.
  function bell(){
    const b=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*.21),ctx.sampleRate)
    const data=b.getChannelData(0)
    for(let i=0;i<data.length;i++){
      const t=i/ctx.sampleRate, angle=2*Math.PI*t
      const ring=.53*Math.sin(855*angle)*Math.exp(-23*t)
        +.23*Math.sin(1362*angle)*Math.exp(-34*t)
        +.14*Math.sin(2244*angle)*Math.exp(-65*t)
      const attack=.33*Math.sin((528-4600*t)*angle)*Math.exp(-143*t)
      data[i]=(ring+attack)*Math.min(1,t*1700,(.21-t)*90)
    }
    return b
  }
  // Short upward rubber pop on completion. The main drum stays on the downbeat.
  function pop(){
    if(!ctx)return
    const at=ctx.currentTime, src=ctx.createOscillator(), env=ctx.createGain()
    src.frequency.setValueAtTime(245,at)
    src.frequency.exponentialRampToValueAtTime(895,at+.059)
    src.frequency.exponentialRampToValueAtTime(640,at+.096)
    env.gain.setValueAtTime(0,at)
    env.gain.linearRampToValueAtTime(.21,at+.006)
    env.gain.exponentialRampToValueAtTime(.0001,at+.108)
    src.connect(env);env.connect(drums)
    src.start(at);src.stop(at+.11)
  }
  const appleTouch=/iPad|iPhone|iPod/.test(navigator.userAgent)||
    (navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)
  // On iOS the default Web Audio session can be classed as ambient.
  // Enter media playback from the user's tap, before decoding any samples.
  let route,routeTimer,legacy=false
  function activateOutput(){
    if(!appleTouch)return
    clearTimeout(routeTimer)
    try{
      if(navigator.audioSession){
        navigator.audioSession.type='playback'
        if(!legacy&&navigator.audioSession.type==='playback')return
      }
    }catch{}
    // Older Safari needs an inline media element for the playback route.
    // Generate one second of PCM silence locally. It never drives the clock.
    if(!route){
      const pcm=new Uint8Array(16044),v=new DataView(pcm.buffer)
      for(const [i,str] of [[0,'RIFF'],[8,'WAVEfmt '],[36,'data']]){
        for(let j=0;j<str.length;j++)pcm[i+j]=str.charCodeAt(j)
      }
      for(const [i,n] of [[4,16036],[16,16],[24,8000],[28,16000],[40,16000]])v.setUint32(i,n,true)
      for(const [i,n] of [[20,1],[22,1],[32,2],[34,16]])v.setUint16(i,n,true)
      route=document.createElement('audio')
      route.setAttribute('playsinline','')
      route.loop=true
      route.src=URL.createObjectURL(new Blob([pcm],{type:'audio/wav'}))
    }
    if(route.paused)route.play().catch(()=>{})
  }
  function idleOutput(delay=0){
    if(!appleTouch)return
    clearTimeout(routeTimer)
    const idle=()=>{
      route?.pause()
      try{if(navigator.audioSession?.type==='playback')navigator.audioSession.type='auto'}catch{}
    }
    if(delay)routeTimer=setTimeout(idle,delay)
    else idle()
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)idleOutput()})
  async function running(){
    if(ctx.state==='running')return true
    try{await Promise.race([ctx.resume(),new Promise(r=>setTimeout(r,1100))])}catch{}
    return ctx.state==='running'
  }
  async function testSound(){
    // Also try the inline fallback if an apparently running session is silent.
    legacy=appleTouch
    activateOutput()
    unlock()
    try{
      await prepare()
      if(!await running())return false
      const at=ctx.currentTime+.04
      one(samples.don,at,1,.68,drums)
      one(samples.ka,at+.34,1,.65,drums)
      one(samples.ding,at+.68,1,.6,drums)
      return true
    }finally{if(!current||current.paused)idleOutput(1200)}
  }
  function unlock(){
    if(!ctx){
      const AC=window.AudioContext||window.webkitAudioContext
      if(!AC)throw new Error('AudioContext unavailable')
      ctx=new AC({latencyHint:'interactive'})
      ctx.addEventListener('statechange',()=>{
        if(current&&!current.paused&&!current.preview&&['interrupted','suspended'].includes(ctx.state)){
          window.handleBackground?.()
        }
      })
      samples.ding=bell()
      music=ctx.createGain()
      drums=ctx.createGain()
      music.connect(ctx.destination)
      drums.connect(ctx.destination)
      setVolumes(bgm,sfx)
      const silent=ctx.createBufferSource()
      silent.buffer=ctx.createBuffer(1,1,ctx.sampleRate)
      silent.connect(ctx.destination)
      silent.start()
    }
    if(ctx.state!=='running')ctx.resume().catch(()=>{})
    if(!ready)ready=Promise.all(hits.map(id=>decode(url(id)))).catch(()=>{ready=null})
    return ctx
  }
  function setVolumes(a,b){
    if(a!=null)bgm=a
    if(b!=null)sfx=b
    if(!ctx)return
    music.gain.setTargetAtTime(.79*bgm,ctx.currentTime,.008)
    drums.gain.setTargetAtTime(.72*sfx,ctx.currentTime,.004)
  }
  function decode(path){
    if(!buffers.has(path)){
      const task=(async()=>{
        let bytes
        if(window.BunsEmbedded){
          const bin=atob(window.BunsEmbedded[path])
          const u=new Uint8Array(bin.length)
          for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i)
          bytes=u.buffer
        }else{
          const res=await fetch(path)
          if(!res.ok)throw new Error(path)
          bytes=await res.arrayBuffer()
        }
        return new Promise((yes,no)=>ctx.decodeAudioData(bytes,yes,no))
      })()
      buffers.set(path,task)
      task.catch(()=>{if(buffers.get(path)===task)buffers.delete(path)})
    }
    return buffers.get(path)
  }
  let samples={}, seq=0
  function one(buffer,when,rate,volume,bus){
    const node=ctx.createBufferSource(), g=ctx.createGain()
    node.buffer=buffer;node.playbackRate.value=rate
    g.gain.value=volume
    node.connect(g);g.connect(bus)
    node.start(when)
    return node
  }
  async function prepare(){
    unlock()
    const arr=await ready
    if(!arr)throw new Error('drum samples')
    hits.forEach((id,i)=>samples[id]=arr[i])
  }
  let riverBank
  async function prepareRiver(){
    const [don,ka,ding]=await Promise.all(['d','w','q'].map(k=>decode('./suno/river-'+k+'.wav')))
    riverBank={don,ka,ding}
  }
  function playHit(kind,when=ctx.currentTime,bus=drums,scale=1){
    if(current?.song.id==='river'&&riverBank){
      const big=kind.startsWith('big')
      const key=kind==='ding'?'ding':kind==='ka'||kind==='bigKa'?'ka':'don'
      one(riverBank[key],when,big?.92:1,scale*(big?1.08:key==='ding'?.88:.97),bus)
      return
    }
    if(kind==='ding'){
      if(samples.ding)one(samples.ding,when,1,scale*.59,bus)
      return
    }
    const rim=kind==='ka'||kind==='bigKa', big=kind.startsWith('big')
    const key=rim?'ka':'don', v=++seq
    const sample=samples[key+(v%2?'2':'')]
    if(!sample)return
    const rate=(big?.87:rim?1.03:.96)*[1,.992,1.014,1.006][v%4]
    one(sample,when,rate,scale*(big?.9:kind==='roll'?.55:rim?.71:.65),bus)
    // A large note is one louder, deeper strike. A second strike needs a second input.
  }
  const cues={
    select:[['ka',0,1.45,.38]],combo:[['ka',0,1.6,.32],['ka',.067,2,.24]],
    gogo:[['don',0,.75,.46],['ka',.07,1.2,.4],['ka',.145,1.6,.36]],
    clear:[['don',0,1,.74],['ka',.124,1.15,.75],['ka',.25,1.5,.74],['don',.49,.84,.9],['ka',.5,1.92,.52]],
    fail:[['don',0,.85,.67],['don',.22,.6,.64]]
  }
  function playCue(type,song=current?.song){
    if(!ctx)return
    const at=ctx.currentTime
    if(song?.id==='river'&&riverBank){
      if(type==='clear'||type==='fail'){
        one(riverBank.don,at,type==='clear'?1:.76,.8,drums)
        if(type==='clear')one(riverBank.ding,at+.21,1,.85,drums)
      }
      return
    }
    prepare().then(()=>{
      if(ctx.currentTime-at>.18)return
      for(const [id,delay,p,v] of cues[type]||[])one(samples[id],ctx.currentTime+delay,p,v,drums)
    }).catch(()=>{})
  }
  // Estimate the sample actually leaving the device. Never advance through a suspended context.
  function heardTime(){
    const now=ctx.currentTime
    const stamp=ctx.getOutputTimestamp?.()
    if(stamp && stamp.contextTime>0 && stamp.performanceTime>0){
      const t=stamp.contextTime+(performance.now()-stamp.performanceTime)/1000
      if(t>now-.5 && t<now+.04)return Math.min(now,t)
    }
    return now-Math.min(.35,ctx.outputLatency||ctx.baseLatency||0)
  }
  function getSongTimeMs(eventStamp){
    const s=current
    if(!s)return 0
    if(s.paused)return s.at
    const late=eventStamp?Math.min(85,Math.max(0,performance.now()-eventStamp)):0
    const t=(heardTime()-s.zero)*1000*s.speed
    s.last=Math.max(s.last,t)
    return s.last-late*s.speed
  }
  function silence(s){
    if(!s || !s.group)return
    const now=ctx.currentTime
    s.group.gain.cancelScheduledValues(now);s.group.gain.setTargetAtTime(0,now,.004)
    for(const src of s.sources)src.stop(now+.02)
    const group=s.group, fx=s.fx
    fx.disconnect()
    setTimeout(()=>group.disconnect(),50)
    s.group=null
  }
  function stopSong(){take++;silence(current);current=null;idleOutput(1300)}
  // These stems share the same pitched melody. Only the orchestration changes.
  function setEnergy(value,instant=false){
    const s=current
    if(!s||s.preview||s.paused||(!instant&&value===s.energy))return
    const rising=value>=s.energy
    s.energy=value
    const t=ctx.currentTime
    const move=(node,level)=>{
      if(instant)node.gain.setValueAtTime(level,t)
      else node.gain.setTargetAtTime(level,t,(rising?.33:.55)/s.speed)
    }
    const mix=value*value*(3-2*value)
    if(!s.rhythm){
      // A single recording stays intact. Give good streaks a little more air.
      move(s.band,.88+.12*mix)
      move(s.tone,-2.4+2.4*mix)
      return
    }
    move(s.core,1-mix)
    move(s.band,mix)
  }
  function run(s){
    const now=ctx.currentTime+.095
    s.zero=now-s.at/1000/s.speed
    s.last=s.at-95*s.speed
    s.paused=false
    const bus=target=>{const node=ctx.createGain();node.connect(target);return node}
    s.group=bus(music)
    s.fx=bus(drums)
    s.sources=[]
    function layer(buffer,out){
      const node=ctx.createBufferSource()
      node.buffer=buffer
      node.playbackRate.value=s.speed
      node.connect(out)
      const offset=buffer===s.rhythm?s.coreDelay:0
      node.start(Math.max(now,s.zero),Math.max(0,s.at/1000)+offset)
      s.sources.push(node)
      return node
    }
    if(s.entire){layer(s.buffer,s.group);return}
    if(s.preview){
      s.group.gain.setValueAtTime(0,now)
      s.group.gain.linearRampToValueAtTime(.85,now+.18)
      s.group.gain.setValueAtTime(.85,now+10)
      s.group.gain.linearRampToValueAtTime(0,now+11)
      layer(s.buffer,s.group).stop(now+11.04)
      return
    }
    s.band=bus(s.group)
    if(s.rhythm){
      s.core=bus(s.group)
      layer(s.rhythm,s.core)
    }else{
      s.tone=ctx.createBiquadFilter()
      s.tone.type='highshelf'
      s.tone.frequency.value=3400
      s.tone.connect(s.band)
    }
    setEnergy(s.energy,true)
    layer(s.buffer,s.rhythm?s.band:s.tone)
    // Only explicit demonstration mode owns a scheduled drum track.
    if(s.chart)for(const n of s.chart){
      if(n.type==='roll'){
        const step=s.song.beatMs/4
        for(let j=0;n.time+j*step<=n.endTime+.01;j++){
          const t=n.time+j*step
          if(t>=s.at)playHit(j%2?'ka':'don',s.zero+t/1000/s.speed,s.fx,.65)
        }
      }else if(n.time>=s.at){
        const pads=n.pads||[n.type]
        for(const key of pads)playHit(key,s.zero+n.time/1000/s.speed,s.fx,.88/Math.sqrt(pads.length))
      }
    }
  }
  async function startSong(song,{speed=1,chart=null,preview=false,from=null}={}){
    stopSong()
    const serial=take
    activateOutput()
    unlock()
    for(const path of buffers.keys()){
      if(path.endsWith('.mp3') && path!==song.audioUrl && path!==song.coreUrl)buffers.delete(path)
    }
    const [buffer,rhythm]=await Promise.all([decode(song.audioUrl),preview||!song.coreUrl?null:decode(song.coreUrl),song.id==='river'&&!preview?prepareRiver():prepare()])
    if(serial!==take)return false
    // WebKit can decode mono MP3s with their priming and end padding intact.
    // The four 44.1 kHz mono core tracks carry 1105 skip samples. Correct only
    // a complete MP3 frame length match, leaving gapless decoders untouched.
    let coreDelay=0
    if(rhythm?.numberOfChannels===1 && rhythm.duration-buffer.duration>.012 &&
       ['candy','neon','forest','odaiko'].includes(song.id)){
      const sourceRate=44100,delay=1105
      const framed=Math.ceil((Math.round(song.durationMs*sourceRate/1000)+delay)/1152)*1152/sourceRate
      if(Math.abs(rhythm.duration-framed)<.001)coreDelay=delay/sourceRate
    }
    if(Math.abs(buffer.duration-song.durationMs/1000)>.065 ||
       (rhythm&&!coreDelay&&Math.abs(rhythm.duration-buffer.duration)>.012))throw new Error('mismatched stems')
    if(ctx.state!=='running'){
      await running()
      if(serial!==take)return false
      if(ctx.state!=='running')throw new Error('suspended')
    }
    current={song,buffer,rhythm,coreDelay,speed,chart,preview,energy:0,at:preview?(from??song.previewMs-220):-(song.leadMs||0),entire:from!==null}
    run(current)
    return true
  }
  function pauseSong(){
    if(!current||current.paused)return
    current.at=getSongTimeMs()
    current.paused=true
    idleOutput()
    silence(current)
  }
  async function resumeSong(){
    const s=current
    if(!s?.paused)return false
    activateOutput()
    unlock()
    if(!await running()||current!==s||!s.paused||document.hidden)return false
    run(s)
    return true
  }
  let clicks=null
  function endCalibration(){if(clicks){clicks.disconnect();idleOutput()}clicks=null}
  async function calibration(){
    endCalibration()
    activateOutput()
    const bus=clicks=unlock().createGain()
    await prepare()
    if(clicks!==bus)return
    bus.connect(drums)
    const first=ctx.currentTime+.4
    for(let i=0;i<16;i++)one(samples.ka,first+i*.5,i%4===0?1.15:1,.83,bus)
    return ()=>1000*(heardTime()-first)
  }
  function strike(color,count=1){playHit(color,ctx.currentTime,drums,1/Math.sqrt(count))}
  window.BunsAudio={unlock,testSound,pop,strike,startSong,stopSong,pauseSong,resumeSong,getSongTimeMs,setEnergy,playHit,playCue,setVolumes,calibration,endCalibration}
})()
