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
  const kitCache=new WeakMap()
  // A phone speaker loses much of the 60–115 Hz fundamental. Bring out the
  // existing skin transient and upper partials before play. No lookahead or
  // compressor latency in either the touch path or the demonstration.
  function voiceDrum(buffer,attack,key,kit){
    const sr=buffer.sampleRate
    const big=key==='D'||key==='Dt'
    const amount=kit==='mouth'?0:kit==='felt'?.29:kit==='procession'?.23:.38
    const mix=amount*(big?1.16:key==='d2'?.71:1)
    const a=1-Math.exp(-2*Math.PI*154/sr)
    for(let ch=0;ch<buffer.numberOfChannels;ch++){
      const signal=buffer.getChannelData(ch),head=attack.getChannelData(ch%attack.numberOfChannels)
      let bass=0,low=0
      for(let i=0;i<signal.length;i++){
        const v=signal[i]
        bass+=a*(v-bass)
        const stick=head[i]||0
        low+=a*(stick-low)
        const tap=i<sr*.105?(stick-low)*(1-i/(sr*.105))**2:0
        const body=v+(v-bass)*.32+(.62*bass-.83*bass*bass*bass)*(big?.65:.42)
        const x=body*(big?1.02:1.18)+mix*tap
        const z=Math.abs(x)
        signal[i]=z<.65?x:Math.sign(x)*(.65+.325*Math.tanh((z-.65)/.325))
      }
    }
  }
  async function prepareKit(song){
    if(song.drumKit==='river'){
      await prepareRiver()
      return riverBank
    }
    const [strip,attack]=await Promise.all([decode(url('drums-'+song.drumKit)),decode(url('don'))])
    if(kitCache.has(strip))return kitCache.get(strip)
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
      if(['d','d2','D','Dt'].includes(key))voiceDrum(voice,attack,key,song.drumKit)
      bank[key]=voice
      ms+=duration+10
    }
    kitCache.set(strip,bank)
    return bank
  }
  const profileCache=new WeakMap()
  async function prepareProfile(song){
    const recipe=window.BunsDrumProfiles.forSong(song)
    if(!recipe)return null
    const strip=await decode(url(recipe.file))
    if(profileCache.has(recipe))return profileCache.get(recipe)
    const clips={}
    for(const [i,id] of recipe.ids.entries()){
      const first=Math.round(.64*i*strip.sampleRate),last=Math.round(.64*(i+1)*strip.sampleRate)
      if(last>strip.length)throw new Error('Incomplete drum profile')
      const clip=ctx.createBuffer(1,last-first,strip.sampleRate)
      clip.getChannelData(0).set(strip.getChannelData(0).subarray(first,last))
      clips[id]=clip
    }
    const profile={recipe,clips}
    profileCache.set(recipe,profile)
    return profile
  }
  function sound(symbol,n,when,volume=1){
    const s=current
    if(!s?.bank||s.paused)return
    const hit=s.profile?.recipe.hits[symbol]
    if(!hit)return original(symbol,n,when,volume)
    const [id,level,semitones]=hit
    const tune=s.profile.recipe.tune
    const shift=tune?tune(symbol,s.song,n,n?0:getSongTimeMs()):0
    const gain=volume*level/100,pitch=2**((semitones+shift)/12)
    if(id===-1)return original(symbol,n,when,gain,pitch)
    const velocity=Math.max(.64,Math.min(1.12,(n?.velocity??94)/100))
    if(tune&&symbol==='q'){
      // Leave space around the voice. Release the previous resonator when
      // playing a new pitch, including on the second hand of a chord.
      if(s.string&&when>=s.string.when)s.string.gain.gain.setTargetAtTime(0,when,.024)
      const bus=ctx.createGain()
      bus.connect(s.fx)
      s.string={gain:bus,when}
      one(s.profile.clips[id],when,pitch,gain*velocity,bus)
    }else one(s.profile.clips[id],when,pitch,gain*velocity,s.fx)
  }
  function original(symbol,n,when,volume=1,transpose=1){
    const s=current
    if(!s?.bank||s.paused)return
    const bank=s.bank, fx=s.fx, river=s.song.drumKit==='river'
    // The low player carries the groove. The response uses a separate
    // sample bank, shorter articulations and a brighter attack.
    if(s.song.partRole==='base'&&symbol==='q'){
      one(bank.w2,when,1.14,.71*volume,fx)
      return
    }
    if(s.song.partRole==='answer'&&!river&&(symbol==='d'||symbol==='w')){
      one(bank[symbol+'2'],when,symbol==='d'?1.12:1.055,(n?.velocity??90)/100*volume,fx)
      return
    }
    // Preserve the original yellow pad, even in a chord. Only the river uses guqin.
    if(symbol==='q'){
      if(river){
        // Let the finger attack speak, then damp the previous string on the next pluck.
        // A scheduled demonstration follows exactly the same release envelope.
        if(s.string && when-s.string.when<1.8){
          s.string.gain.gain.setTargetAtTime(0,when,when-s.string.when<.31?.018:.04)
        }
        const gain=ctx.createGain()
        gain.connect(fx)
        const level=.92*(n?.velocity??70)/100
        // Free taps and late hits should follow the same harmonic bed as the chart.
        const time=n?.time??window.BunsEngine.mediaTime(s.song,getSongTimeMs())
        const tune=n?.tune??(s.song.dPhrases.some(([a,b])=>a<=time&&time<b)?-2:0)
        one(bank.ding,when,2**(tune/12),level*volume,gain)
        s.string={gain,when}
      }
      else {
        // Keep the bell's original pitch. Follow the vocal dynamics on the ballad.
        const touch=s.song.id==='sleeve'?(n?.velocity??100)/100:1
        one(samples.ding,when,transpose,.59*volume*touch,fx)
      }
      return
    }
    const velocity=(n?.velocity??91)/100
    const gain=velocity*volume*s.song.drumGain
    if(river){
      // Both pads use the same drumhead. Keep the tighter strike clear of the bass drum.
      const voices={
        d:[['don',1,.97]],w:[['ka',n?.id%2 ? .99 : 1.01,.82]],
        X:[['don',.94,.83],['ka',1.018,.67]],
        Y:[['don',.86,.83]],D:[['don',.81,1.02]],
        Dt:[['don',.70,.38]],W:[['ka',.96,.89],['don',1.06,.2]],
        Wt:[['ka',1.035,.57],['ka',.94,.38,.069]]
      }
      for(const [key,pitch,level,lag=0] of voices[symbol])one(bank[key],when+lag,pitch,level*gain,fx)
      return
    }
    const single=symbol==='d'||symbol==='w'
    const key=single&&velocity<.79?symbol+'2':symbol
    const shift=(n?.tune||0)*(symbol==='w'?.5:1)
    const color=single?[1,.987,1.009,.995][(n?.id||0)%4]:1
    const volumeTrim=single&&velocity<.79?1.10:1
    const weight=symbol==='d'?1.135:symbol==='D'?1.105:symbol==='Dt'?1.04:1
    one(bank[key],when,transpose*2**(shift/12)*color,gain*volumeTrim*weight,fx)
  }
  const voiceOf=type=>({don:'d',ka:'w',ding:'q',bigDon:'D',bigKa:'W'})[type]
  function accent(n,at,first,scale=1){
    const yellow=n.pads[1]==='ding'
    const layers=current.profile?.recipe.layers[yellow?'Y':'X']
    if(layers){
      // A physical chord already sounded the first pad on pointerdown.
      for(const key of layers)if(key!==voiceOf(first))sound(key,n,at,scale*(key==='d'?.81:.90))
      return
    }
    if(current.profile)return sound(yellow?'Y':'X',n,at,scale)
    sound(yellow?'Y':'X',n,at,scale*(first&&first!=='ding'?.88:1))
    if(yellow&&first!=='ding')sound('q',n,at,scale)
  }
  function finishBig(n,at=ctx.currentTime){
    if(!current||current.profile)return
    sound(voiceOf(n.type)+'t',n,at)
  }
  function attackBig(n,at){
    const s=current,key=voiceOf(n.type)
    sound(key,n,at)
    // Schedule both attacks off the audio clock. Swipe timing still decides
    // the score, but must not stretch the interval or add a third strike.
    const gap=s.profile?.recipe.gapBeats[key]
    if(gap)sound(key+'t',n,at+gap*s.song.beatMs/1000/s.speed)
  }
  function strike(color,ev){
    if(!current?.bank)return
    const at=ctx.currentTime,n=ev?.note
    if(ev?.kind==='partial'){
      // A single hand gets only its own pad. The other hand owns the accent.
      sound(voiceOf(color),n,at,current.profile?(color==='don'?.81:.90):(color==='ding'?1:.52))
    }else if(n?.pads&&['great','good'].includes(ev.kind)){
      accent(n,at,n.pressed[0])
    }else if(ev?.kind==='hold'){
      attackBig(n,at)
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
        else if(n.type.startsWith('big')){
          attackBig(n,at)
          if(!s.profile)finishBig(n,at+.071)
        }else sound(voiceOf(n.type),n,at)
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
    pendingRoute=new Promise(resolve=>{
      let done=false
      function finish(bt){
        if(done)return
        done=true
        const changed=bt!=null&&bt!==nativeBT
        if(bt!=null)nativeBT=bt
        resolve()
        if(mode==='auto')window.onOutputRoute?.(changed)
      }
      window.BunsRoute.onmessage=e=>finish(e.data==='bt')
      setTimeout(()=>finish(null),450)
      try{window.BunsRoute.postMessage('check')}catch{finish(null)}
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
    await Promise.all([prepare(),decode(song.audioUrl),song.coreUrl&&decode(song.coreUrl),prepareKit(song),prepareProfile(song),detectRoute()])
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
  // Let a change of direction answer on the next available eighth. Schedule
  // from the recording's clock, even when Bluetooth is a few frames behind.
  function danceEcho(energy){
    const s=current
    if(!s?.song.dance||!s.bank||!s.fx||s.paused||s.preview||s.chart||!sfx)return
    const now=ctx.currentTime, end=s.song.dance.countIn[0]
    const next=s.song.grid.find(t=>t>=(now+.012-s.zero)*1000*s.speed)
    if(next==null||next>=end||next<=s.lastEcho)return
    s.lastEcho=next
    one(s.bank.w2,s.zero+next/1000/s.speed,1,.22+.22*energy,s.fx)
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
  // The intro plays once. Loop only the phrase inside the audio renderer,
  // even if a frame is late. Pad clips crossing the start/end of a recording.
  function practiceLayer(source,song,offset){
    const rate=source.sampleRate,frames=ms=>Math.round(ms*rate/1000)
    const intro=frames(song.practiceAt-song.cueAt),span=frames(song.loopMs)
    const first=frames(song.practiceAt)+Math.round(offset*rate)-intro
    const out=ctx.createBuffer(source.numberOfChannels,intro+span,rate)
    const fade=Math.min(Math.ceil(rate*.003),Math.floor(span/2))
    for(let i=0;i<source.numberOfChannels;i++){
      const channel=out.getChannelData(i)
      const lo=Math.max(0,first),hi=Math.min(source.length,first+out.length)
      if(hi>lo)channel.set(source.getChannelData(i).subarray(lo,hi),lo-first)
      for(let k=0;k<fade;k++){
        channel[out.length-1-k]*=k/fade
        channel[intro+k]*=k/fade
        channel[intro-1-k]*=k/fade
      }
    }
    return {out,start:intro/rate}
  }
  function run(s,target){
    // Latch once per take. Never swap clocks during a song.
    const route=routeInfo()
    s.btDelay=route.delay/1000
    const now=target==null?ctx.currentTime+.095:
      (s.btDelay?ctx.currentTime-s.btDelay:heardTime())+(target-performance.now())/1000
    s.zero=now-s.at/1000/s.speed
    s.last=s.paused?s.at:s.at-(95+route.delay)*s.speed
    s.paused=false
    const bus=target=>{const node=ctx.createGain();node.connect(target);return node}
    s.group=bus(music)
    if(s.song.soloBacking)s.group.gain.value=0
    const looping=s.song.loopMs&&!s.chart&&!s.preview
    if(looping){
      s.group.gain.setValueAtTime(0,now)
      s.group.gain.linearRampToValueAtTime(1,now+.025)
    }else if(s.song.practiceAt!=null){
      const end=s.zero+s.song.durationMs/1000/s.speed
      s.group.gain.setValueAtTime(0,now)
      s.group.gain.linearRampToValueAtTime(1,Math.min(now+.12,end))
      s.group.gain.setValueAtTime(1,Math.max(now,end-.14))
      s.group.gain.linearRampToValueAtTime(0,end)
    }
    s.fx=bus(drums)
    // A delayed tap cannot be sent back in time. Suppress the second pulse
    // only for high-lag solo play. Never synthesize an unplayed chart hit.
    if(route.wireless&&!s.chart&&!s.preview){
      const smart=wirelessHits==='smart'
      const quiet=smart&&!s.song.partRole&&route.delay>=100
      s.fx.gain.value=quiet||wirelessHits==='mute'?0:wirelessHits==='soft'||(smart&&!route.delay)?.31:1
    }
    s.string=null
    s.sources=[]
    function layer(buffer,out){
      const node=ctx.createBufferSource()
      node.playbackRate.value=s.speed
      node.connect(out)
      const offset=buffer===s.rhythm?s.coreDelay:0
      if(looping){
        s.clips??=new Map()
        if(!s.clips.has(buffer))s.clips.set(buffer,practiceLayer(buffer,s.song,offset))
        const clip=s.clips.get(buffer),{cueAt,practiceAt,loopMs}=s.song
        node.buffer=clip.out
        node.loop=true
        node.loopStart=clip.start
        node.loopEnd=clip.out.duration
        const pos=s.at<practiceAt?s.at:practiceAt+(s.at-practiceAt)%loopMs
        node.start(now+Math.max(0,cueAt-pos)/1000/s.speed,Math.max(0,pos-cueAt)/1000)
      }else{
        node.buffer=buffer
        node.start(Math.max(now,s.zero),Math.max(0,s.at/1000)+offset)
      }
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
  async function startSong(song,{speed=1,chart=null,preview=false,from=null,target=null}={}){
    stopSong()
    const serial=take
    activateOutput()
    unlock()
    for(const path of buffers.keys()){
      if(path.endsWith('.mp3') && path!==song.audioUrl && path!==song.coreUrl)buffers.delete(path)
      if(path.includes('/drums-')&&path!==url('drums-'+song.drumKit))buffers.delete(path)
    }
    const [buffer,rhythm,bank,profile]=await Promise.all([
      decode(song.audioUrl),preview||!song.coreUrl?null:decode(song.coreUrl),
      preview?null:prepareKit(song),preview?null:prepareProfile(song),prepare(),detectRoute()
    ])
    if(serial!==take)return false
    // WebKit can decode mono MP3s with their priming and end padding intact.
    // The four 44.1 kHz mono core tracks carry 1105 skip samples. Correct only
    // a complete MP3 frame length match, leaving gapless decoders untouched.
    let coreDelay=0
    if(rhythm?.numberOfChannels===1 && rhythm.duration-buffer.duration>.012 &&
       ['candy','neon','forest','odaiko'].includes(song.id)){
      const sourceRate=44100,delay=1105
      const framed=Math.ceil((Math.round((song.recordingMs??song.durationMs)*sourceRate/1000)+delay)/1152)*1152/sourceRate
      if(Math.abs(rhythm.duration-framed)<.001)coreDelay=delay/sourceRate
    }
    if(Math.abs(buffer.duration-(song.recordingMs??song.durationMs)/1000)>.065 ||
       (rhythm&&!coreDelay&&Math.abs(rhythm.duration-buffer.duration)>.012))throw new Error('mismatched stems')
    if(ctx.state!=='running'){
      await running()
      if(serial!==take)return false
      if(ctx.state!=='running')throw new Error('suspended')
    }
    current={song,bank,profile,buffer,rhythm,coreDelay,speed,chart,preview,energy:0,at:preview?(from??song.previewMs-220):(song.cueAt??-(song.leadMs||0)),entire:from!==null}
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
    if(!await running())throw Error('audio suspended')
    if(clicks!==bus)return
    bus.connect(drums)
    const first=ctx.currentTime+.4
    for(let i=0;i<16;i++)one(samples.ka,first+i*(wireless?.72:.5),i%4===0?1.15:1,.83,bus)
    return (systemClock=false)=>1000*((wireless&&!systemClock?ctx.currentTime:heardTime())-first)
  }
  function restoreBacking(){
    if(current?.song.soloBacking&&current.group)current.group.gain.setTargetAtTime(1,ctx.currentTime,.12)
  }
  window.BunsAudio={restoreBacking,danceEcho,warmDuel,configureOutput,routeInfo,detectRoute,eventAge,unlock,testSound,finishBig,strike,startSong,stopSong,pauseSong,resumeSong,getSongTimeMs,setEnergy,playCue,setVolumes,calibration,endCalibration}
})()
