'use strict'
// The Web Audio clock owns playback. The silent, non-looping film can arrive
// late, be disabled or be interrupted without ever stopping the chart.
window.createBlinkStage=function(canvas,c,label){
  const screen=canvas.closest('.game-screen')
  const reel=document.createElement('div')
  reel.className='mv-reel'
  reel.setAttribute('aria-hidden','true')
  const poster=new Image()
  poster.alt=''
  reel.append(poster)
  const clean=document.createElement('button')
  clean.type='button'
  clean.className='mv-clean'
  clean.textContent='纯享 MV'
  let only=false,visible=false,lite=false,slow=0,elapsed=0
  function setClean(on){
    only=on
    screen.classList.toggle('mv-only',on)
    clean.setAttribute('aria-pressed',String(on))
    clean.setAttribute('aria-label',on?'恢复游戏界面':'纯享 MV，轻点画面恢复界面')
  }
  clean.onclick=()=>setClean(!only)
  let filmId
  let active=false,reduced=false,paused=false,rate=1,v,url,request
  let attempted=false,resumeAt=0,checkAt=0,accent=''
  function unload(){
    request?.abort()
    visible=false
    reel.classList.remove('playing')
    clean.hidden=true
    setClean(false)
    if(v){
      v.pause();v.removeAttribute('src');v.load();v.remove();v=null
    }
    if(url){URL.revokeObjectURL(url);url=null}
    attempted=false;checkAt=0
  }
  async function load(){
    if(!active||reduced||v||screen.classList.contains('practising'))return
    const clip=v=document.createElement('video')
    clip.muted=clip.defaultMuted=clip.playsInline=true
    clip.setAttribute('playsinline','')
    clip.setAttribute('aria-hidden','true')
    clip.className='blink-film'
    clip.preload='auto'
    reel.append(clip)
    request=new AbortController()
    try{
      // A blob supports precise seeks even when the app asset server or the
      // offline cache can only serve whole files (no HTTP Range response).
      const r=await fetch('./suno/'+filmId+'.mp4',{signal:request.signal})
      if(!r.ok)throw Error('MV unavailable')
      const blob=await r.blob()
      if(v!==clip)return
      url=URL.createObjectURL(blob.slice(0,blob.size,'video/mp4'))
      clip.src=url
      clip.load()
    }catch{if(v===clip)unload()}
  }
  function sync(t){
    if(!v||!url||paused||t<resumeAt||t<checkAt||v.readyState<1||v.ended)return
    checkAt=t+400
    const at=Math.min(t/1000,v.duration-.04)
    const drift=at-v.currentTime
    // Repeated random access makes the decoder flush between drum hits.
    // Correct small drift on the silent video only; never drag the lane.
    if(!v.seeking&&Math.abs(drift)>(attempted?.34:.115)){
      v.currentTime=Math.max(0,at)
      v.playbackRate=rate
      checkAt=t+1200
    }else if(attempted&&!v.seeking){
      const trim=Math.abs(drift)<.045?0:Math.sign(drift)*.035
      if(Math.abs(v.playbackRate-rate*(1+trim))>.01)v.playbackRate=rate*(1+trim)
    }
    if(!attempted){
      attempted=true
      v.playbackRate=rate
      const clip=v
      clip.play().catch(()=>{if(v===clip&&!paused)unload()})
    }
  }
  function stop(){
    active=false;unload()
    reel.remove();clean.remove()
    screen.classList.remove('mv-lite')
    screen.style.removeProperty('--neon')
    accent=''
  }
  function start(id,speed,auto){
    stop()
    if(id!=='blink'&&id!=='train')return
    filmId=id
    active=true;rate=speed;paused=false;resumeAt=0
    lite=navigator.maxTouchPoints>0||matchMedia('(pointer:coarse)').matches
    screen.classList.toggle('mv-lite',lite)
    slow=elapsed=0
    screen.prepend(reel)
    if(auto)screen.append(clean)
    poster.src='./suno/'+filmId+'.webp'
    load()
  }
  function draw(s,t,dt,pulse,w,h){
    sync(t)
    const color=filmId==='train'?(t<44655?'#a1deed':t<71435?'#ffc47d':t<97640?'#afd6ff':t<126390?'#ffbd9f':'#ffe5a1'):t<72940?'#72f5cf':t<80938?'#ffd270':t<96936?'#90d4ff':
      t<128936?'#ff756a':t<139936?'#a6ceff':'#ffcb83'
    if(accent!==color){accent=color;screen.style.setProperty('--neon',color)}
    // Keep decoding in the video compositor. Never copy a frame to Canvas.
    // A transient seek retains the previous frame rather than flashing the poster.
    if(!visible&&t>=0&&v?.readyState>=2){
      visible=true
      reel.classList.add('playing')
      clean.hidden=false
    }
    if(only)return
    // Drop live blur for the rest of this take on sustained frame pressure.
    // A solitary stall on startup, pause or rotation won't trip the switch.
    if(!lite&&t>500){
      elapsed+=dt
      if(dt>.024)slow++
      if(elapsed>=1){
        if(slow>=7){
          lite=true
          screen.classList.add('mv-lite')
        }
        elapsed=slow=0
      }
    }
    const size=Math.min(w*.099,h*.23,64),wing=Math.max(w*.105,size*1.06)
    const text=(str,x,y,z,col='#fff')=>label(str,x,y,z,col,'#07101585',800)
    c.save()
    if(!lite){c.shadowColor='#041017ae';c.shadowBlur=3;c.shadowOffsetY=1}
    if(t<0){
      const r=Math.min(h*.18,w*.118)
      c.beginPath();c.arc(w/2,h*.5,r,0,Math.PI*2)
      c.fillStyle='#0b1c2499';c.fill()
      c.beginPath();c.arc(w/2,h*.5,r,-Math.PI/2,-Math.PI/2+Math.PI*2*(1+t/2000))
      c.strokeStyle=color;c.lineWidth=3;c.stroke()
      text(Math.min(4,Math.ceil(-t/500)),w/2,h*.5,r*1.25)
    }else{
      const y=h*(h<210?.41:.64)
      c.fillStyle=color
      if(s.combo){
        c.save()
        c.translate(wing,y);c.transform(1,0,-.13,1,0,0)
        const zoom=1+pulse*.065
        c.scale(zoom,zoom)
        text(s.combo,0,0,Math.round(size))
        c.restore()
        text('C O M B O',wing,y+size*.72,Math.max(9,size*.25),color)
      }
      const x=w-wing-(h<210&&s.autoPlay?size*2.2:0)
      if(s.gogo){
        c.strokeStyle=color;c.lineWidth=Math.max(2,size*.085);c.lineCap='round'
        for(let i=-3;i<=3;i++){
          const len=size*(.12+.1*Math.cos(i*2)+pulse*(.6-.12*Math.abs(i))+.15)
          c.beginPath();c.moveTo(x+i*size*.18,y-len/2);c.lineTo(x+i*size*.18,y+len/2);c.stroke()
        }
        text('×1.2',x,y+size*.72,Math.max(11,size*.37),color)
      }
      if(t<s.cautionUntil)text(s.caution,w/2,h*.91,Math.min(w*.046,h*.1,24),'#ffe2bc')
    }
    c.restore()
  }
  return {start,stop,draw,get active(){return active},get accent(){return accent},
    get lite(){return lite},get only(){return only},
    pause(){paused=true;setClean(false);resumeAt=Math.max(0,window.BunsAudio.getSongTimeMs());v?.pause()},
    resume(){paused=false;attempted=false;checkAt=0},
    reduce(value){reduced=value;if(value)unload();else load()}}
}
