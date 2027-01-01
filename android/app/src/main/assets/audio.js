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
  let samples={}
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
  // Each lossless strip has ten one-shots separated by 10 ms of silence.
  // Slice once after decode (including iOS sample-rate conversion), never on a hit.
  const slots={d:560,d2:300,w:390,w2:235,X:560,Y:630,D:990,Dt:860,W:520,Wt:580}
  async function prepareKit(song){
    if(song.drumKit==='river'){
      await prepareRiver()
      return riverBank
    }
    const strip=await decode(url('drums-'+song.drumKit))
    const bank={}
    let ms=0
    for(const [key,duration] of Object.entries(slots)){
      const from=Math.round(ms*strip.sampleRate/1000)
      const to=Math.round((ms+duration)*strip.sampleRate/1000)
      if(to>strip.length)throw new Error('Incomplete drum kit')
      const voice=ctx.createBuffer(strip.numberOfChannels,to-from,strip.sampleRate)
      for(let ch=0;ch<strip.numberOfChannels;ch++){
        voice.getChannelData(ch).set(strip.getChannelData(ch).subarray(from,to))
      }
      bank[key]=voice
      ms+=duration+10
    }
    return bank
  }
  function sound(symbol,n,when,volume=1){
    const s=current
    if(!s?.bank||s.paused)return
    const bank=s.bank, fx=s.fx, river=s.song.drumKit==='river'
    // Preserve the original yellow pad, even in a chord. Only the river uses guqin.
    if(symbol==='q'){
      if(river){
        // Let the finger attack speak, then damp the previous string on the next pluck.
        // A scheduled demonstration follows exactly the same release envelope.
        if(s.string && when-s.string.when<1.8){
          s.string.gain.gain.setTargetAtTime(0,when,.046)
        }
        const gain=ctx.createGain()
        gain.connect(fx)
        const level=.92*(n?.velocity??88)/100
        one(bank.ding,when,2**((n?.tune||0)/12),level*volume,gain)
        s.string={gain,when}
      }
      else {
        // Keep the bell's original pitch. Follow the vocal dynamics on the ballad.
        const touch=s.song.id==='sleeve'?(n?.velocity??100)/100:1
        one(samples.ding,when,1,.59*volume*touch,fx)
      }
      return
    }
    const velocity=(n?.velocity??91)/100
    const gain=velocity*volume*s.song.drumGain
    if(river){
      // The short hardwood click leaves room for ringing strings. Keep the downbeat on hide alone.
      const voices={
        d:[['don',1,.97]],w:[['ka',n?.id%2 ? .98 : 1.018,.86]],
        X:[['don',.94,.88],['ka',1.018,.75]],
        Y:[['don',.86,.83]],D:[['don',.81,1.02]],
        Dt:[['don',.70,.38]],W:[['ka',.855,.92],['don',1.12,.36]],
        Wt:[['ka',1.035,.57],['ka',.84,.38,.069]]
      }
      for(const [key,pitch,level,lag=0] of voices[symbol])one(bank[key],when+lag,pitch,level*gain,fx)
      return
    }
    const single=symbol==='d'||symbol==='w'
    const key=single&&velocity<.79?symbol+'2':symbol
    const shift=(n?.tune||0)*(symbol==='w'?.5:1)
    const color=single?[1,.987,1.009,.995][(n?.id||0)%4]:1
    const volumeTrim=single&&velocity<.79?1.10:1
    one(bank[key],when,2**(shift/12)*color,gain*volumeTrim,fx)
  }
  const voiceOf=type=>({don:'d',ka:'w',ding:'q',bigDon:'D',bigKa:'W'})[type]
  function accent(n,at,first,scale=1){
    const yellow=n.pads[1]==='ding'
    sound(yellow?'Y':'X',n,at,scale*(first&&first!=='ding'?.88:1))
    if(yellow&&first!=='ding')sound('q',n,at,scale)
  }
  function finishBig(n,at=ctx.currentTime){
    sound(voiceOf(n.type)+'t',n,at)
  }
  function strike(color,ev){
    if(!current?.bank)return
    const at=ctx.currentTime,n=ev?.note
    if(ev?.kind==='partial'){
      // A single hand gets only its own pad. The other hand owns the accent.
      sound(voiceOf(color),n,at,color==='ding'?1:.52)
    }else if(n?.pads&&['great','good'].includes(ev.kind)){
      accent(n,at,n.pressed[0])
    }else if(ev?.kind==='hold'){
      sound(voiceOf(n.type),n,at)
    }else{
      const landed=ev?.kind==='great'||ev?.kind==='good'||ev?.kind==='roll'
      sound(voiceOf(color),landed?n:null,at,ev?.kind==='roll'?.75:1)
    }
  }
  function demonstrate(s){
    for(const n of s.chart){
      if(n.type==='roll'){
        const step=s.song.beatMs/4
        for(let j=0;n.time+j*step<=n.endTime+.01;j++){
          const t=n.time+j*step
          if(t>=s.at)sound(j%2?'w':'d',n,s.zero+t/1000/s.speed,.75)
        }
      }else if(n.time>=s.at){
        const at=s.zero+n.time/1000/s.speed
        if(n.pads)accent(n,at,null)
        else{
          sound(voiceOf(n.type),n,at)
          if(n.type.startsWith('big'))finishBig(n,at+.071)
        }
      }
    }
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

  // Never infer a Bluetooth route from latency. Some built-in speakers
  // report a long queue even when the presentation timestamp is accurate.
  let mode='auto', wirelessMs=0, wirelessHits='soft', nativeBT=false
  function configureOutput(profile,ms,hits){
    mode=profile
    wirelessMs=Math.min(500,Math.max(0,Number(ms)||0))
    wirelessHits=hits
  }
  function routeInfo(){
    const wireless=mode==='bt'||(mode==='auto'&&nativeBT)
    return {wireless,delay:wireless?wirelessMs:0}
  }
  let pendingRoute
  function detectRoute(){
    if(!window.BunsRoute||mode!=='auto')return
    if(pendingRoute)return pendingRoute
    nativeBT=false
    pendingRoute=new Promise(resolve=>{
      let done=false
      function finish(bt){
        if(done)return
        done=true;nativeBT=bt;resolve()
        window.onOutputRoute?.()
      }
      window.BunsRoute.onmessage=e=>finish(e.data==='bt')
      setTimeout(()=>finish(false),160)
      try{window.BunsRoute.postMessage('check')}catch{finish(false)}
    }).finally(()=>{pendingRoute=null})
    return pendingRoute
  }
  function eventAge(stamp){
    if(!stamp)return 0
    const t=stamp>1e12?stamp-performance.timeOrigin:stamp
    return Math.min(85,Math.max(0,performance.now()-t))
  }
  async function warmDuel(song){
    activateOutput()
    unlock()
    await Promise.all([prepare(),decode(song.audioUrl),prepareKit(song),detectRoute()])
    if(!await running())throw Error('audio')
  }
  // Estimate the sample actually leaving the device. Never advance through a suspended context.
  function heardTime(){
    const now=ctx.currentTime
    let stamp
    try{stamp=ctx.getOutputTimestamp?.()}catch{}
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
    const late=eventAge(eventStamp)
    const t=((s.btDelay?ctx.currentTime-s.btDelay:heardTime())-s.zero)*1000*s.speed
    s.last=Math.max(s.last,t)
    return s.last-late*s.speed
  }
  // The short, dry calls share one predecoded bank. Keep the drum mix and clock intact.
  const calls={ready:0,side:1,keep:2,great:3,move:4,lr:5,win:6}
  function cheer(id){
    const s=current
    if(!s?.cheers||!s.group||s.paused||sfx<=0||!Object.prototype.hasOwnProperty.call(calls,id))return
    const now=ctx.currentTime
    if(s.callEnd>now)return
    const voice=ctx.createBufferSource(),level=ctx.createGain()
    voice.buffer=s.cheers
    level.gain.value=.88
    voice.connect(level);level.connect(drums)
    voice.onended=()=>{level.disconnect();if(s.voice===voice)s.voice=null}
    s.voice=voice
    const mix=s.group.gain
    mix.cancelScheduledValues(now)
    mix.setTargetAtTime(.69,now,.014)
    mix.setTargetAtTime(1,now+1.14,.11)
    voice.start(now,calls[id]*1.5,1.5)
    s.callEnd=now+1.5
  }
  function silence(s){
    if(!s || !s.group)return
    const now=ctx.currentTime
    s.group.gain.cancelScheduledValues(now);s.group.gain.setTargetAtTime(0,now,.004)
    if(s.voice){s.voice.stop(now);s.voice=null}
    s.callEnd=0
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
  function run(s,target){
    // Latch once per take. Never swap clocks during a song.
    const route=routeInfo()
    s.btDelay=route.delay/1000
    const now=target==null?ctx.currentTime+.095:
      (s.btDelay?ctx.currentTime-s.btDelay:heardTime())+(target-performance.now())/1000
    s.zero=now-s.at/1000/s.speed
    s.last=s.at-95*s.speed
    s.paused=false
    const bus=target=>{const node=ctx.createGain();node.connect(target);return node}
    s.group=bus(music)
    s.fx=bus(drums)
    if(route.wireless&&!s.chart&&!s.preview)s.fx.gain.value=wirelessHits==='mute'?0:wirelessHits==='soft'?.31:1
    s.string=null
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
    if(s.chart)demonstrate(s)
  }
  async function startSong(song,{coach=false,speed=1,chart=null,preview=false,from=null,target=null}={}){
    stopSong()
    const serial=take
    activateOutput()
    unlock()
    for(const path of buffers.keys()){
      if(path.endsWith('.mp3') && path!==song.audioUrl && path!==song.coreUrl)buffers.delete(path)
      if(path.includes('/drums-')&&path!==url('drums-'+song.drumKit))buffers.delete(path)
    }
    const [buffer,rhythm,bank]=await Promise.all([
      decode(song.audioUrl),preview||!song.coreUrl?null:decode(song.coreUrl),
      preview?null:prepareKit(song),prepare(),detectRoute()
    ])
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
    current={song,bank,buffer,rhythm,coreDelay,speed,chart,preview,energy:0,at:preview?(from??song.previewMs-220):-(song.leadMs||0),entire:from!==null}
    if(coach&&song.id==='sidestep'&&!preview&&!chart){
      const owner=current
      decode(url('step-cheers')).then(b=>{if(current===owner)owner.cheers=b}).catch(()=>{})
    }
    run(current,target)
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
    await detectRoute()
    if(!await running()||current!==s||!s.paused||document.hidden)return false
    run(s)
    return true
  }
  let clicks=null
  function endCalibration(){if(clicks){clicks.disconnect();idleOutput()}clicks=null}
  async function calibration(wireless=false){
    endCalibration()
    activateOutput()
    const bus=clicks=unlock().createGain()
    await prepare()
    if(clicks!==bus)return
    bus.connect(drums)
    const first=ctx.currentTime+.4
    for(let i=0;i<16;i++)one(samples.ka,first+i*(wireless?.72:.5),i%4===0?1.15:1,.83,bus)
    return ()=>1000*((wireless?ctx.currentTime:heardTime())-first)
  }
  window.BunsAudio={cheer,warmDuel,configureOutput,routeInfo,detectRoute,eventAge,unlock,testSound,finishBig,strike,startSong,stopSong,pauseSong,resumeSong,getSongTimeMs,setEnergy,playCue,setVolumes,calibration,endCalibration}
})()
