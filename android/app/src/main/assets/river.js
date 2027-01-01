'use strict'
// One silent H.264 stream carries both exposures. A single decoder keeps the boat
// and its reflection in phase. The Web Audio clock alone drives judgement.
window.createRiverStage=function(canvas,c,label){
  const screen=canvas.closest('.game-screen')
  const still=new Image()
  const names={don:'鼓',ka:'木',ding:'弦'}
  const palette={don:['#f77a55','#a92820'],ka:['#54c6e5','#14668c'],ding:['#ffe37b','#cb811f']}
  let active=false,paused=false,reduced=false,speed=1,light=.48,film,url,request
  let ripples=[]
  function play(){
    if(!active||paused||reduced||!film||!url)return
    film.playbackRate=15*132/(60*32)*speed
    film.play().catch(()=>{}) // Low Power Mode can disallow video. Keep the reactive still.
  }
  async function load(){
    if(!active||reduced||film)return
    const v=film=document.createElement('video')
    v.muted=v.defaultMuted=v.loop=v.playsInline=true
    v.setAttribute('playsinline','')
    v.setAttribute('aria-hidden','true')
    v.className='river-film'
    canvas.before(v)
    // Fetch the whole short clip once. Cached WebKit and Android assets need
    // not implement media byte ranges. No seek or network on a judgement.
    request=new AbortController()
    try{
      const r=await fetch('./suno/river.mp4',{signal:request.signal})
      if(!r.ok)throw Error('video')
      const blob=await r.blob()
      if(film!==v)return
      url=URL.createObjectURL(blob.slice(0,blob.size,'video/mp4'))
      v.src=url
      play()
    }catch{if(v===film)release()}
  }
  function release(){
    request?.abort()
    if(film){
      film.pause()
      film.removeAttribute('src')
      film.load()
      film.remove()
      film=null
    }
    if(url){URL.revokeObjectURL(url);url=null}
  }
  function stop(){
    active=false
    ripples=[]
    release()
    delete screen.dataset.weather
  }
  function start(on,rate){
    stop()
    if(!on)return
    active=true;speed=rate;paused=false;light=.48
    if(!still.src)still.src='./suno/river.webp'
    load()
  }
  function strike(color,kind,big,pads){
    if(reduced||kind==='miss')return
    for(const key of pads||[color])ripples.push({key,big,age:0})
  }
  function note(key,x,y,r){
    const [a,b]=palette[key]
    const g=c.createLinearGradient(x,y-r,x,y+r)
    g.addColorStop(0,a);g.addColorStop(1,b)
    c.beginPath();c.arc(x,y,r*.93,0,Math.PI*2)
    c.fillStyle=g;c.fill();c.strokeStyle='#fff2cf';c.lineWidth=Math.max(1,r*.08);c.stroke()
    label(names[key],x,y,Math.max(9,r*1.23),key==='ding'?'#412309':'#fffbdf',null)
  }
  function draw(s,t,dt,pulse,w,h){
    const target=s.recovery?.025+(3-s.recovery)*.08:s.slips?.18:.48+.52*s.sunshine
    light+=(target-light)*(1-Math.exp(-dt*(target>light?2.5:5)))
    const mood=light>.82?'dawn':light<.3?'mist':'river'
    if(screen.dataset.weather!==mood)screen.dataset.weather=mood
    const moving=film?.readyState>=2
    const source=moving?film:still
    const sw=moving?film.videoWidth:still.naturalWidth
    const sh=(moving?film.videoHeight:still.naturalHeight)/2
    const width=Math.min(w,h*2.65),left=(w-width)/2
    const bg=light<.3?'#15272b':'#182829'
    c.fillStyle=bg;c.fillRect(0,0,w,h+1)
    if(sw&&sh){
      // Keep the skiff in frame in portrait and the mountains visible in landscape.
      const scale=Math.max(width/sw,h/sh)
      const cw=width/scale,ch=h/scale
      const sx=(sw-cw)*.36,sy=(sh-ch)*.75
      function exposure(row){
        if(left<1){
          c.drawImage(source,sx,row+sy,cw,ch,0,0,w,h)
          return
        }
        // Extend only the empty banks on very wide phones. The central 60%
        // (skiff, lamp and birds) retains its original proportions.
        // Snap the seams to physical pixels so the dawn layer blends just once.
        const d=c.getTransform().a
        const x1=Math.round((left+width*.2)*d)/d,x2=Math.round((left+width*.8)*d)/d
        c.drawImage(source,0,row+sy,sw*.2,ch,0,0,x1,h)
        c.drawImage(source,sw*.8,row+sy,sw*.2,ch,x2,0,w-x2,h)
        c.drawImage(source,sw*.2,row+sy,sw*.6,ch,x1,0,x2-x1,h)
      }
      exposure(sh)
      c.globalAlpha=light
      exposure(0)
      c.globalAlpha=1
      if(left>0){
        const sides=c.createLinearGradient(0,0,w,0)
        sides.addColorStop(0,'#14252883');sides.addColorStop(.24,'#18282900')
        sides.addColorStop(.76,'#18282900');sides.addColorStop(1,'#14252883')
        c.fillStyle=sides;c.fillRect(0,0,w,h)
      }
    }
    const veil=c.createLinearGradient(0,0,0,h)
    veil.addColorStop(0,'#0e1b277a');veil.addColorStop(.46,'#10192300')
    veil.addColorStop(.87,'#10192300');veil.addColorStop(1,'#11252897')
    c.fillStyle=veil;c.fillRect(0,0,w,h+1)
    if(!reduced&&light>.66){
      const k=(light-.66)/.34
      c.fillStyle='#fff5c0'
      for(let i=0;i<26;i++){
        const u=(i*.618+t*.00013)%1
        const x=left+width*((i*.373+1)%1),y=h*(.92-u*.51)
        c.globalAlpha=k*Math.sin(u*Math.PI)**2*(.44+pulse*.52)
        c.beginPath();c.arc(x,y,1+i%3*.53,0,Math.PI*2);c.fill()
      }
      c.globalAlpha=1
    }
    for(const p of ripples){
      p.age+=dt
      const k=Math.min(1,p.age/.63),r=Math.min(width*.3,h*.58)*(1-(1-k)**2)
      const x=left+width*(p.key==='don'?.28:p.key==='ka'?.75:.6)
      c.save()
      c.globalAlpha=(1-k)**2*(.28+.72*light)
      c.strokeStyle=p.key==='ka'?'#bde9ec':'#ffebaf'
      c.lineWidth=p.big?3:1.6
      for(let i=0;i<(p.big?3:2);i++){
        c.beginPath()
        if(p.key==='ding'){
          const y=h*.64+i*4
          c.moveTo(x-r,y);c.quadraticCurveTo(x,y+Math.sin(k*23)*h*.12*(1-k),x+r,y)
        }else c.ellipse(x,h*.87,r*(1-i*.31),r*(.16-i*.05),0,0,Math.PI*2)
        c.stroke()
      }
      c.restore()
    }
    ripples=ripples.filter(p=>p.age<.63)
    const size=Math.min(h*.29,w*.14,99),mid=w*.5
    const fill=light>.76?'#ffdf88':'#fff4da'
    const face=(str,x,y,z,col=fill)=>label(str,x,y,z,col,'#172026aa',800)
    if(t<0){
      face(Math.min(4,Math.ceil(-t/s.song.beatMs)),mid,h*.34,size*(1+pulse*.07))
      face(s.touchMode?'轻点 · 金圈任意短划':'轻点 · 金圈按住',mid,h*.60,Math.max(11,Math.min(w*.04,size*.37)))
    }else if(t<s.cautionUntil){
      face(s.caution,mid,h*.27,Math.min(Math.max(size*.5,14),w*.078),'#ffe5c5')
    }else if(s.combo>0){
      face(s.combo,mid,h*.26,size*(1+pulse*.065))
      face(s.gogo?'热演 ×1.2':'连 击',mid,h*.26+size*.77,Math.max(10,size*.33))
    }
  }
  return {start,stop,draw,names,note,strike,get active(){return active},
    pause(){paused=true;film?.pause()},resume(){paused=false;play()},
    reduce(v){reduced=v;if(v){ripples=[];release()}else load()}}
}
