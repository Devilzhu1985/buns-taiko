'use strict'
;(() => {
  let ctx, music, drums, ready, take=0, current=null, bgm=.78, sfx=.92
  const buffers=new Map()
  const hits=['don','ka','don2','ka2','jingle','glint','splash']
  const url=id=>'./assets/audio/'+id+'.wav'
  function unlock(){
    if(!ctx){
      const AC=window.AudioContext||window.webkitAudioContext
      if(!AC)throw new Error('AudioContext unavailable')
      ctx=new AC({latencyHint:'interactive'})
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
  function playHit(kind,when=ctx.currentTime,bus=drums,scale=1){
    const rim=kind==='ka'||kind==='bigKa', big=kind.startsWith('big')
    const key=rim?'ka':'don', v=++seq
    const sample=samples[key+(v%2?'2':'')]
    if(!sample)return
    const rate=(big?.87:rim?1.03:.96)*[1,.992,1.014,1.006][v%4]
    one(sample,when,rate,scale*(big?.9:kind==='roll'?.55:rim?.71:.65),bus)
    if(big)one(samples[key],when+.014,1.09,.24*scale,bus)
  }
  const cues={
    select:[['ka',0,1.45,.38]],combo:[['ka',0,1.6,.32],['ka',.067,2,.24]],
    gogo:[['don',0,.75,.46],['ka',.07,1.2,.4],['ka',.145,1.6,.36]],
    clear:[['don',0,1,.74],['ka',.124,1.15,.75],['ka',.25,1.5,.74],['don',.49,.84,.9],['ka',.5,1.92,.52]],
    fail:[['don',0,.85,.67],['don',.22,.6,.64]]
  }
  function playCue(type){
    if(!ctx)return
    const at=ctx.currentTime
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
    clearInterval(s.timer)
    for(const src of s.sources)src.stop(now+.02)
    const group=s.group, fx=s.fx
    fx.disconnect()
    s.decoration?.disconnect()
    setTimeout(()=>group.disconnect(),50)
    s.group=null
  }
  function stopSong(){take++;silence(current);current=null}
  // Continuous complementary crossfade, not two separately started versions.
  // The mono rhythm mix is derived from the same samples as the stereo master.
  const fade=(x,lo,hi)=>{
    const t=Math.max(0,Math.min(1,(x-lo)/(hi-lo)))
    return t*t*(3-2*t)
  }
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
    const stereo=.18+.82*fade(value,0,.8)
    move(s.core,1-stereo);move(s.band,stereo)
    move(s.jingles,fade(value,.16,.62))
    move(s.bells,fade(value,.43,.88))
    move(s.finale,fade(value,.68,1))
  }
  // One backing drum per written tap. The player still supplies the main attack.
  function guide(n,when,s,level){
    const rim=n.type==='ka'||n.type==='bigKa'
    one(samples[rim?'ka2':'don2'],when,(rim?1.23:.82)*s.speed,level,s.group)
  }
  function arrange(s){
    const {grid,strength,tone,index,gogoRanges}=s.song
    const now=ctx.currentTime
    const upper=(now+.29-s.zero)*1000*s.speed
    while(s.cursor<grid.length&&grid[s.cursor]<=upper){
      const i=s.cursor++,ms=grid[i],e=i%8,bar=Math.floor(i/8)
      const when=s.zero+ms/1000/s.speed
      if(when<now||ms<s.at)continue
      const cue=s.guides.get(i)
      if(cue&&!s.chart)guide(cue,when,s,strength[i]<18?.285:cue.guide?.205:.115)
      if(!strength[i])continue
      const chorus=gogoRanges.some(([a,b])=>ms>=a&&ms<b)
      const accent=(id,rate,gain,bus,lag=0)=>one(samples[id],when+lag/s.speed,rate*s.speed,gain,bus)
      if(s.song.id==='odaiko'){
        // Keep the acoustic drum circle intact. Add bachi, bass and answering drums.
        if((e===2||e===6)&&chorus)accent('ka2',1.38,.15,s.jingles)
        if(e===0||e===4)accent('don2',.78,e===0?.23:.16,s.bells)
        if(e===7&&bar%2===1)accent('don',.87,.19,s.finale)
        if(e===0&&gogoRanges.some(([a])=>a===ms))accent('splash',.80,.2,s.finale)
        continue
      }
      // Leave air for each player's own hit. Each arrangement has a different offbeat.
      if(e%2 && (chorus||e===3||e===7||index===2)){
        accent('jingle',[.83,.99,.92,.72][index]+(e===7?.06:0),e===7?.205:.132,s.jingles)
      }
      if(tone[i] && (([0,4,2,4][index]===e && bar%2===0) || (e===0 && (chorus||index===3)))){
        // Glint is C8. Its rate follows the actual dominant pitch of this recording.
        const rate=tone[i]/4182.5
        accent('glint',rate,[.13,.15,.10,.105][index],s.bells)
        if(chorus||bar%4===0)accent('glint',rate*2,.072,s.finale,s.song.beatMs*.0005)
      }
      if(e===0 && (bar%8===0||gogoRanges.some(([a])=>ms===a))){
        accent('splash',.96,.30,s.finale)
      }
      if((e===2||e===6)&&chorus)accent('jingle',.71,.155,s.finale)
      if(e===0&&bar%2===0)accent('don',.74,.17,s.finale)
    }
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
      node.start(now,Math.max(0,s.at/1000))
      s.sources.push(node)
      return node
    }
    if(s.preview){
      s.group.gain.setValueAtTime(0,now)
      s.group.gain.linearRampToValueAtTime(.85,now+.18)
      s.group.gain.setValueAtTime(.85,now+10)
      s.group.gain.linearRampToValueAtTime(0,now+11)
      layer(s.buffer,s.group).stop(now+11.04)
      for(const n of s.guides.values()){
        if(n.time>=s.at&&n.time<s.at+10800)guide(n,s.zero+n.time/1000,s,.45)
      }
      return
    }
    s.band=bus(s.group);s.core=bus(s.group)
    s.decoration=bus(s.group)
    s.jingles=bus(s.decoration);s.bells=bus(s.decoration);s.finale=bus(s.decoration)
    setEnergy(s.energy,true)
    layer(s.rhythm,s.core)
    layer(s.buffer,s.band)
    s.cursor=0
    arrange(s)
    s.timer=setInterval(()=>arrange(s),80)
    // Both the roll animation and its preview use sixteenth notes from the song.
    if(s.chart)for(const n of s.chart){
      if(n.type==='roll'){
        for(let t=n.time;t<=n.endTime;t+=s.song.beatMs/4)if(t>=s.at)playHit('roll',s.zero+t/1000/s.speed,s.fx,.86)
      }else if(n.time>=s.at)playHit(n.type,s.zero+n.time/1000/s.speed,s.fx,.88)
    }
  }
  async function startSong(song,{speed=1,chart=null,preview=false,diff="easy"}={}){
    stopSong()
    const serial=take
    unlock()
    for(const path of buffers.keys()){
      if(path.endsWith('.mp3') && path!==song.audioUrl && path!==song.coreUrl)buffers.delete(path)
    }
    const [buffer,rhythm]=await Promise.all([decode(song.audioUrl),preview?null:decode(song.coreUrl),prepare()])
    if(serial!==take)return false
    if(rhythm&&Math.abs(rhythm.duration-buffer.duration)>.012)throw new Error('mismatched stems')
    if(ctx.state!=='running'){
      await Promise.race([ctx.resume(),new Promise(r=>setTimeout(r,850))])
      if(serial!==take)return false
      if(ctx.state!=='running')throw new Error('suspended')
    }
    const guides=new Map(song.charts[diff].filter(n=>n.type!=='roll').map(n=>[n.beat,n]))
    current={song,buffer,rhythm,speed,chart,guides,preview,energy:0,at:preview?song.previewMs-220:0}
    run(current)
    return true
  }
  function pauseSong(){
    if(!current||current.paused)return
    current.at=Math.max(0,getSongTimeMs())
    current.paused=true
    silence(current)
  }
  function resumeSong(){unlock();if(current?.paused)run(current)}
  let clicks=null
  function endCalibration(){if(clicks)clicks.disconnect();clicks=null}
  async function calibration(){
    endCalibration()
    const bus=clicks=unlock().createGain()
    await prepare()
    if(clicks!==bus)return
    bus.connect(drums)
    const first=ctx.currentTime+.4
    for(let i=0;i<16;i++)one(samples.ka,first+i*.5,i%4===0?1.15:1,.83,bus)
    return ()=>1000*(heardTime()-first)
  }
  window.BunsAudio={unlock,startSong,stopSong,pauseSong,resumeSong,getSongTimeMs,setEnergy,playHit,playCue,setVolumes,calibration,endCalibration}
})()
