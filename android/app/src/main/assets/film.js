'use strict'
// The Web Audio clock owns playback. The silent, non-looping film can arrive
// late, be disabled or be interrupted without ever stopping the chart.
window.createBlinkStage=function(canvas,c,label){
  const screen=canvas.closest('.game-screen')
  const poster=new Image()
  const wash=document.createElement('canvas')
  wash.width=6;wash.height=10
  const brush=wash.getContext('2d',{alpha:false})
  let sampled=-1
  let active=false,reduced=false,paused=false,rate=1,v,url,request
  let attempted=false,resumeAt=0,checkAt=0,accent=''
  function unload(){
    request?.abort()
    if(v){
      v.pause();v.removeAttribute('src');v.load();v.remove();v=null
    }
    if(url){URL.revokeObjectURL(url);url=null}
    attempted=false;checkAt=0
  }
  async function load(){
    if(!active||reduced||v)return
    const clip=v=document.createElement('video')
    clip.muted=clip.defaultMuted=clip.playsInline=true
    clip.setAttribute('playsinline','')
    clip.setAttribute('aria-hidden','true')
    clip.className='blink-film'
    clip.preload='auto'
    canvas.before(clip)
    request=new AbortController()
    try{
      // A blob supports precise seeks even when the app asset server or the
      // offline cache can only serve whole files (no HTTP Range response).
      const r=await fetch('./suno/blink.mp4',{signal:request.signal})
      if(!r.ok)throw Error('MV unavailable')
      const blob=await r.blob()
      if(v!==clip)return
      url=URL.createObjectURL(blob.slice(0,blob.size,'video/mp4'))
      clip.src=url
      clip.load()
    }catch{if(v===clip)unload()}
  }
  function sync(t){
    if(!v||!url||paused||t<resumeAt||v.readyState<1||v.ended)return
    const at=Math.min(t/1000,v.duration-.04)
    if(!v.seeking&&t>=checkAt&&Math.abs(v.currentTime-at)>.115){
      v.currentTime=Math.max(0,at)
      checkAt=t+460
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
    screen.style.removeProperty('--neon')
    accent=''
  }
  function start(on,speed){
    stop()
    if(!on)return
    active=true;sampled=-1;rate=speed;paused=false;resumeAt=0
    if(!poster.src)poster.src='./suno/blink.webp'
    load()
  }
  function draw(s,t,dt,pulse,w,h){
    sync(t)
    const color=t<72940?'#72f5cf':t<80938?'#ffd270':t<96936?'#90d4ff':
      t<128936?'#ff756a':t<139936?'#a6ceff':'#ffcb83'
    if(accent!==color){accent=color;screen.style.setProperty('--neon',color)}
    const frame=t>=0&&v?.readyState>=2?v:poster
    const sw=frame.videoWidth||frame.naturalWidth,sh=frame.videoHeight||frame.naturalHeight
    c.save()
    c.fillStyle='#101717';c.fillRect(0,0,w,h+1)
    const width=Math.min(w,h*9/16),left=(w-width)/2
    if(sw&&sh){
      // Fill the side panels with soft pools of light sampled from the edges.
      // The complete vertical shot stays visible, including feet and headroom.
      if(left>0){
        const tick=frame===poster?-2:Math.floor(t/84)
        if(tick!==sampled){
          brush.drawImage(frame,0,0,6,10)
          sampled=tick
        }
        c.globalAlpha=.46
        c.drawImage(wash,0,0,w,h)
        c.globalAlpha=1
        const shade=c.createLinearGradient(0,0,0,h)
        shade.addColorStop(0,'#00101b55');shade.addColorStop(.55,'#00101b10')
        shade.addColorStop(1,'#071012b8')
        c.fillStyle=shade;c.fillRect(0,0,w,h)
      }
      c.drawImage(frame,left,0,width,h)
    }
    const size=Math.min(h*.14,Math.max(20,left*.37),58)
    const wing=left>size*2?left*.5:w*.11
    const text=(str,x,y,z,col='#fff7e9')=>label(str,x,y,z,col,'#071015bb',800)
    c.fillStyle=color
    c.globalAlpha=.5+.45*pulse
    for(const x of [left,w-left-2]){
      c.fillRect(x,0,2,h*.08);c.fillRect(x,h*.92,2,h*.08)
    }
    c.globalAlpha=1
    if(t<0){
      c.fillStyle='#04161670';c.fillRect(0,0,w,h)
      text(Math.ceil(-t/500),w/2,h*.46,h*.24)
      text('别 眨 眼',w/2,h*.72,Math.min(w*.055,h*.11),color)
    }else{
      if(s.combo){
        text(s.combo,wing,h*.36,size*(1+pulse*.055))
        text('COMBO',wing,h*.36+size*.8,size*.32,color)
      }
      const x=w-wing,y=h*.5
      c.fillStyle=color
      for(let i=-2;i<=2;i++){
        const len=size*(.24+.12*Math.cos(i*2)+pulse*(s.gogo?.85:.4))
        c.fillRect(x+i*size*.22,y-len/2,size*.1,len)
      }
      if(s.gogo)text('×1.2',x,y+size*.97,size*.46,color)
      if(t<s.cautionUntil)text(s.caution,w/2,h*.87,Math.min(w*.052,h*.1),'#ffe2bc')
    }
    c.restore()
  }
  return {start,stop,draw,get active(){return active},get accent(){return accent},
    pause(){paused=true;resumeAt=Math.max(0,window.BunsAudio.getSongTimeMs());v?.pause()},
    resume(){paused=false;attempted=false;checkAt=0},
    reduce(value){reduced=value;if(value)unload();else load()}}
}
