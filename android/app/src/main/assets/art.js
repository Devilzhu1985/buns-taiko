'use strict'
;(() => {
  const TAU = Math.PI * 2
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v))

  const PALETTES = {
    don: ['#ff7d7b', '#fff2d4', '#ff364c', '#b60636', '#ffba8c'],
    ka: ['#61e8ff', '#e4ffff', '#22b0ff', '#2749bf', '#86fcff'],
    ding: ['#ffe561','#fffde9','#ffc12b','#e98808','#fffba0'],
    roll: ['#dca9ff','#fff1ff','#bd79ff','#793fc2','#eed8ff']
  }

  function stops(g, ...colors) {
    colors.forEach((c, i) => g.addColorStop(i / (colors.length - 1), c))
    return g
  }

  function layer(w, h, scale = 1) {
    const c = document.createElement('canvas')
    c.width = w * scale
    c.height = h * scale
    const ctx = c.getContext('2d')
    ctx.scale(scale, scale)
    return ctx
  }

  function circle(c, x, y, r, fill, stroke, l = 1) {
    c.beginPath()
    c.arc(x, y, r, 0, TAU)
    if (fill) { c.fillStyle = fill; c.fill() }
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = l; c.stroke() }
  }

  // Compatible rounded rectangle path (avoids ctx.roundRect crash on older iOS/Android WebView)
  function roundRectPath(c, x, y, w, h, r) {
    const rad = Math.max(0, Math.min(r, w / 2, h / 2))
    c.beginPath()
    c.moveTo(x + rad, y)
    c.arcTo(x + w, y, x + w, y + h, rad)
    c.arcTo(x + w, y + h, x, y + h, rad)
    c.arcTo(x, y + h, x, y, rad)
    c.arcTo(x, y, x + w, y, rad)
    c.closePath()
  }

  function star(c, x, y, r, n = 5, inner = 0.53) {
    c.beginPath()
    for (let i = 0; i < 2 * n; i++) {
      const a = (i * Math.PI) / n - Math.PI / 2
      const b = i % 2 ? inner * r : r
      c.lineTo(x + b * Math.cos(a), y + b * Math.sin(a))
    }
    c.closePath()
  }

  function symbol(c, id) {
    c.beginPath()
    if (id === 'don') {
      c.moveTo(0, 9)
      c.bezierCurveTo(-21, -4, -6, -14, 0, -6)
      c.bezierCurveTo(6, -14, 21, -4, 0, 9)
    } else if (id === 'ka') {
      c.moveTo(0, -10); c.lineTo(8, 0); c.lineTo(0, 10); c.lineTo(-8, 0)
    } else {
      star(c, 0, 0, 10)
    }
    c.closePath()
  }

  // Reuses Coral Pop's signature sculpted jelly-bun style with pinched folds & cute faces
  function bakeBun(kind, face = 'smile') {
    const [mid, high, base, low, shine] = PALETTES[kind]
    const c = layer(48, 48, 3)
    c.translate(24, 24)
    c.lineJoin = c.lineCap = 'round'
    const skin = new Path2D(
      'M-20 4 C-20 -7 -14.5 -13.6 -7 -15 Q-5 -16.7 -2 -16.4 Q0 -18.6 3 -16.6 Q6 -17 8 -14.9 C16 -13.4 20 -5.5 20 4 C20 13.9 11 17.5 0 17.5 C-11 17.5 -20 13.9 -20 4Z'
    )
    // Outer white crisp sticker edge for strong rhythm readability on dark track
    c.save()
    c.strokeStyle = '#fff9f2e8'
    c.lineWidth = 3.2
    c.stroke(skin)
    c.restore()

    c.save()
    c.translate(0, 1.1)
    c.strokeStyle = '#00152fba'
    c.lineWidth = 1.6
    c.stroke(skin)
    c.restore()

    const jelly = c.createRadialGradient(-6, -10, 1, 0, 0, 21)
    ;[[0, high], [0.25, mid], [0.67, base], [0.94, low], [1, base]].forEach(([p, k]) => jelly.addColorStop(p, k))
    c.fillStyle = jelly
    c.fill(skin)
    c.strokeStyle = stops(c.createLinearGradient(0, -16, 0, 17), high, mid, low)
    c.lineWidth = 1.2
    c.stroke(skin)

    c.save()
    c.clip(skin)
    const oval = (x, y, w, h, r, fill) => {
      c.beginPath(); c.ellipse(x, y, w, h, r, 0, TAU); c.fillStyle = fill; c.fill()
    }
    const bounce = stops(c.createRadialGradient(1, 17, 0, 1, 17, 22), shine, mid + 'bc', high + '00')
    oval(0, 10, 22, 14, 0, bounce)
    c.strokeStyle = shine + '90'
    c.lineWidth = 1.15
    c.beginPath(); c.moveTo(-16, 10); c.bezierCurveTo(-10, 18, 10, 18, 16, 10); c.stroke()

    // Pinched folds
    for (const k of [-1, 1]) {
      c.save(); c.scale(k, 1)
      for (const [x, y, s] of [[16, -3, 7], [7, -5, 2.5]]) {
        c.beginPath(); c.moveTo(s, -16.5); c.quadraticCurveTo(x - 2, -12, x, y)
        c.quadraticCurveTo(x - 3.7, -11, s - 2, -16)
        c.fillStyle = low + '5e'; c.fill()
        c.beginPath(); c.moveTo(s - 2.2, -15.8); c.quadraticCurveTo(x - 4, -11, x - 0.9, y)
        c.strokeStyle = high + '8e'; c.lineWidth = 1.05; c.stroke()
      }
      c.restore()
    }
    oval(-10.8, -9, 4.3, 1.95, -0.69, '#ffffffc2')
    oval(-15.5, -4, 1.25, 1.65, 0.46, '#ffffffc4')
    oval(0.2, -15.8, 1.85, 0.79, -0.1, '#ffffffc4')

    // Distinct shape cue above the eyes (heart=don, diamond=ka, star=roll)
    c.save()
    c.translate(0, -6.7)
    c.scale(0.4, 0.4)
    symbol(c, kind)
    c.strokeStyle = low + 'bb'
    c.lineWidth = 2.6
    c.stroke()
    c.fillStyle = high
    c.fill()
    c.restore()

    c.translate(0, 1.25)
    const ink = '#29162b'
    for (const k of [-1, 1]) {
      const x = k * 8
      oval(k * 12.1, 8.15, 4, 2.2, k * -0.18, kind === 'don' ? '#ffaba5' : '#ff7587cf')
      for (const j of [-1, 1]) oval(k * 12.1 + j * 1.15, 8.1, 0.61, 1.05, 0.31, '#fff5dec4')
      if (face === 'happy') {
        c.beginPath()
        c.moveTo(x - 3.2, 4.4); c.quadraticCurveTo(x, 0.2, x + 3.2, 4.4)
        c.lineWidth = 2.35; c.strokeStyle = ink; c.stroke()
      } else {
        oval(x, 3.35, 3.12, 3.8, k * 0.05, ink)
        oval(x, 5.4, 1.9, 1, 0, '#834361')
        circle(c, x - 1, 1.85, 1.37, '#fff')
        circle(c, x + 0.98, 4.8, 0.68, '#fff6f4')
      }
    }
    if (face === 'happy') {
      oval(0, 8.2, 3.4, 3.1, 0, ink)
      oval(0, 9.5, 2.15, 1.2, 0, '#ff8994')
    } else {
      c.beginPath(); c.moveTo(-3, 7.2); c.bezierCurveTo(-2, 11.5, 2, 11.5, 3, 7.2)
      c.strokeStyle = ink; c.lineWidth = 1.94; c.stroke()
    }
    c.restore()
    return c.canvas
  }

  const bunSprites = {
    don: { smile: bakeBun('don', 'smile'), happy: bakeBun('don', 'happy') },
    ka: { smile: bakeBun('ka', 'smile'), happy: bakeBun('ka', 'happy') },
    ding: { smile: bakeBun('ding', 'smile'), happy:bakeBun('ding', 'happy') },
    roll: { smile: bakeBun('roll', 'smile'), happy: bakeBun('roll', 'happy') }
  }

  function loadImg(src) {
    const img = new Image()
    img.src = src
    return img
  }

  const thunder=loadImg('./assets/odaiko.webp'), scene=loadImg('./assets/stages.webp'), cast=loadImg('./assets/cast.webp')
  const stages={odaiko:thunder,rooftop:loadImg('./assets/rooftop.svg'),
    popbox:loadImg('./assets/popbox.svg'),ticket:loadImg('./assets/ticket.svg'),relay:loadImg('./assets/relay.svg'),sleeve:loadImg('./assets/sleeve.svg'),sidestep:loadImg('./assets/sidestep.svg'),bell:loadImg('./assets/bell.svg')}
  const ink='#14152d', cream='#fff3cd', gold='#ffd047'
  function createStage(canvas){
    const c=canvas.getContext('2d')
    const river=window.createRiverStage(canvas,c,label)
    const blink=window.createBlinkStage(canvas,c,label)
    const bg=document.createElement('canvas')
    let W=0,H=0,D=1,top=0,L=0,Y=0,X=0,R=0,track=0,cached=-1
    let reduced=false,last=null,hit=0,side='L',both=false,party=0,banner='',dust=[],fly=[],gogo=false
    let showLevel=0,previousBar=-1
    let face=0,nextFace=0,turn=1,settle=0,flinch=0
    let lightStage=false,slowFrames=0,measured=0
    // Three small transparent layers keep the drum and the glass behind it
    // stable. Update only a struck pad, on the same animation frame as the lane.
    const impacts=new Map()
    for(const pad of canvas.closest('.game-screen').querySelectorAll('.pad-btn')){
      const layer=document.createElement('canvas')
      layer.width=layer.height=256
      layer.className='pad-impact'
      layer.setAttribute('aria-hidden','true')
      pad.append(layer)
      const key=pad.dataset.color
      impacts.set(key,{g:layer.getContext('2d'),start:null,
        duration:key==='don'?184:key==='ka'?136:154,
        color:key==='don'?'#ff6659':key==='ka'?'#55dfff':'#ffce54'})
    }
    function impact(color){
      const fx=impacts.get(color)
      if(fx&&!blink.only)fx.start=performance.now()
    }
    function drawImpacts(){
      const now=performance.now()
      for(const fx of impacts.values()){
        if(fx.start===null)continue
        const {g,start,duration,color}=fx
        g.clearRect(0,0,256,256)
        const u=(now-start)/duration
        if(blink.only||u>=1){fx.start=null;continue}
        const fade=reduced?1:(1-u)**2
        const radius=reduced?118:78+45*(1-fade)
        g.beginPath();g.arc(128,128,radius,0,Math.PI*2)
        g.globalAlpha=.28*fade;g.fillStyle=blink.active?color:cream;g.fill()
        g.globalAlpha=.74*fade;g.lineWidth=21;g.strokeStyle=color;g.stroke()
        g.globalAlpha=1-u;g.lineWidth=3+4*fade;g.strokeStyle='#fff';g.stroke()
      }
    }
    const captions=new Map()
    function reset(){
      face=nextFace=settle=flinch=0;turn=1
      showLevel=0;previousBar=-1;last=null;hit=party=0;dust=[];fly=[];banner='';cached=-1
      for(const fx of impacts.values()){
        fx.start=null
        fx.g.clearRect(0,0,256,256)
      }
      lightStage=false;slowFrames=measured=0
    }
    function resize(){
      const r=canvas.getBoundingClientRect()
      if(!r.width||!r.height)return
      W=Math.round(r.width);H=Math.round(r.height)
      const pixels=blink.lite?860000:blink.active?1400000:2400000
      D=Math.min(2,window.devicePixelRatio||1,Math.sqrt(pixels/(W*H)))
      const width=Math.round(W*D),height=Math.round(H*D)
      if(canvas.width!==width)canvas.width=width
      if(canvas.height!==height)canvas.height=height
      const backdrop=!blink.active&&!river.active
      if(bg.width!==(backdrop?width:1))bg.width=backdrop?width:1
      if(bg.height!==(backdrop?height:1))bg.height=backdrop?height:1
      captions.clear()
      c.setTransform(D,0,0,D,0,0);c.lineJoin='round'
      L=Math.min(H*.43,Math.max(88,Math.min(H*.316,192)))
      if(blink.active){
        L=Math.min(H*.43,clamp(H*.228,90,146))
        canvas.parentElement.style.setProperty('--lane',L+'px')
      }
      top=H-L;Y=top+L*.48;X=Math.max(51,Math.min(W*.158,L*1.34))
      cached=-1;dust=[];fly=[]
    }
    function label(txt,x,y,size,fill=cream,outline=ink,weight=900){
      c.font=weight+' '+size+'px "Microsoft YaHei","PingFang SC",system-ui,sans-serif'
      c.textAlign='center';c.textBaseline='middle';c.lineWidth=Math.max(2,size*.16)
      if(outline){c.strokeStyle=outline;c.strokeText(txt,x,y)}
      c.fillStyle=fill;c.fillText(txt,x,y)
    }
    // Rasterize each of the fixed lane captions once per layout. Drawing it
    // with the same fractional translation as the bun avoids glyph snapping.
    function noteCaption(txt,x,y,size,color,outline=blink.active){
      let img=captions.get(txt)
      if(!img){
        img=document.createElement('canvas')
        img.width=Math.ceil(size*(txt.length+.65)*D)
        img.height=Math.ceil(size*1.65*D)
        const g=img.getContext('2d')
        g.textAlign='center';g.textBaseline='middle'
        g.font='900 '+size*D+'px "Microsoft YaHei","PingFang SC",system-ui,sans-serif'
        if(outline){
          g.lineWidth=Math.max(2,size*.16)*D;g.strokeStyle='#101929ce'
          g.strokeText(txt,img.width/2,img.height/2)
        }
        g.fillStyle=color;g.fillText(txt,img.width/2,img.height/2)
        captions.set(txt,img)
      }
      const w=img.width/D,h=img.height/D
      c.drawImage(img,x-w/2,y-h/2,w,h)
    }
    function scenery(song){
      const solo=!!stages[song.id],backdrop=stages[song.id]||scene
      if(cached!==song.index&&backdrop.naturalWidth){
        const b=bg.getContext('2d')
        b.setTransform(D,0,0,D,0,0)
        const w=backdrop.naturalWidth/(solo?1:2),h=backdrop.naturalHeight/(solo?1:2)
        const scale=Math.max(W/(w-6),top/(h-6))
        const sw=W/scale,sh=top/scale
        b.drawImage(backdrop,(solo?0:(song.index%2)*w)+(w-sw)/2,(solo?0:Math.floor(song.index/2)*h)+(h-sh)*.43,sw,sh,0,0,W,top+1)
        const shade=b.createLinearGradient(0,0,0,top)
        shade.addColorStop(0,'#10112838');shade.addColorStop(.58,'#11152d08');shade.addColorStop(1,'#130d31a6')
        b.fillStyle=shade;b.fillRect(0,0,W,top);cached=song.index
      }
      if(cached===song.index)c.drawImage(bg,0,0,W,H)
      else {c.fillStyle=ink;c.fillRect(0,0,W,H)}
    }
    function sparkle(x,y,n,power=1,colors=[gold,cream,'#ff593b','#56f5fa','#ff82a1'],firework=false){
      if(reduced)return
      if(lightStage)n=Math.min(n,firework?10:9)
      const unit=clamp(W/800,.64,1.4)
      for(let i=0;i<n;i++){
        const a=i/n*TAU+Math.random()*.2
        const speed=(Math.random()*.65+.4)*power*unit
        dust.push({x,y,vx:Math.cos(a)*speed*280,vy:(Math.sin(a)*310-100)*speed,
          size:(3+Math.random()*5)*unit,age:0,life:(.26+.3*Math.random())*(firework?1.6:1),
          color:colors[i%colors.length],rot:a,star:i%4===0,firework})
      }
      if(dust.length>144)dust.splice(0,dust.length-144)
    }
    function strike(hand,strong){side=hand;hit=1;both=strong}
    function celebrate(n){
      if(river.active||blink.active)return
      banner=typeof n==='number'?n+' 连击！':n+'！'
      party=1
      sparkle(W*.13,top*.36,35,1.2,undefined,true)
      sparkle(W*.87,top*.36,35,1.2,undefined,true)
    }
    function triggerHitVisual(color,kind,big,pads,angle){
      if(blink.only)return
      if(kind==='miss')flinch=1
      last={color,kind,big,angle,age:0,count:pads?.length||1}
      if(river.active){river.strike(color,kind,big,pads);return}
      if(kind==='miss')return
      both=both||big
      const tone=color==='ding'?gold:color==='ka'?'#39deff':'#ff5327'
      const count=kind==='roll'?6:Math.round((big?25:kind==='great'?12:7)*(1+showLevel*.67))
      sparkle(X,Y,blink.lite?Math.min(9,count):count,big?1.26:.82,[tone,gold,cream,cream])
      if(!reduced && !blink.active && kind!=='roll'){
        const voices=pads||[color]
        voices.forEach((key,i)=>fly.push({color:key,age:0,fan:i-(voices.length-1)/2}))
      }
    }
    function sprite(col,row,x,y,size,mirror=false,lean=0){
      if(!cast.naturalWidth)return
      const w=cast.naturalWidth/3,h=cast.naturalHeight/2
      c.save();c.translate(x,y);if(lean)c.rotate(lean);if(mirror)c.scale(-1,1)
      c.drawImage(cast,col*w+1,row*h+1,w-2,h-2,-size*.5,-size,size,size)
      c.restore()
    }
    // A low-cost stage-light rig. Only the dancers' area changes, never the notes.
    // Interpolate the recorded beat grid, including live tempo changes.
    function beatAt(song,t){
      t=window.BunsEngine.mediaTime(song,t)
      const g=song.grid
      let lo=0,hi=Math.floor((g.length-1)/2)
      while(hi-lo>1){
        const mid=(lo+hi)>>>1
        if(g[mid*2]<=t)lo=mid
        else hi=mid
      }
      return lo+(t-g[lo*2])/(g[hi*2]-g[lo*2])
    }
    function lights(song,s,t,pulse){
      const rise=s.part==='rise'?clamp((t-s.partStart)/(s.partEnd-s.partStart),0,1):0
      const light=s.part==='break'?.13:s.part==='rise'?.34+rise*.65:gogo?1:.56
      const power=clamp(showLevel*light+(gogo?.22:0),0,1)
      const bar=Math.floor(beatAt(song,t)/4)
      const glow=clamp((power-.09)*1.14,0,1)
      if(!reduced && power>.62 && bar>0 && bar!==previousBar && (power>.86||bar%2===0)){
        const x=bar%2?W*.82:W*.18
        sparkle(x,top*.27,power>.87?28:17,.63+glow*.32,[gold,cream,song.accent,'#83fff8'],true)
        if(power>.9&&gogo)sparkle(W-x,top*.21,26,.95,undefined,true)
      }
      previousBar=bar
      c.save()
      c.beginPath();c.rect(0,0,W,top);c.clip()
      if(s.part==='break'||rise>.8){
        c.fillStyle='#0d123c'
        c.globalAlpha=s.part==='break'?.29:.37*clamp(1-(s.partEnd-t)/song.beatMs,0,1)
        c.fillRect(0,0,W,top);c.globalAlpha=1
      }
      if(!reduced&&gogo&&t-s.partStart<song.beatMs){
        c.globalAlpha=.105*(1-(t-s.partStart)/song.beatMs)**2
        c.fillStyle=cream;c.fillRect(0,0,W,top);c.globalAlpha=1
      }
      if(glow>.01 && !reduced){
        const time=t/song.beatMs
        if(!lightStage)c.globalCompositeOperation='screen'
        for(let i=0;i<(lightStage?2:4);i++){
          const left=i%2, sign=left?1:-1
          const x=W*(left?.02:.98)
          const to=x+sign*W*(.24+.14*Math.sin(time*.54+i*1.32)+(i>1?.28:0))
          c.globalAlpha=glow*(i>1?.105:.17)*(.72+pulse*.28)
          c.fillStyle=[song.accent,'#ffcf53','#51bbff','#ff90c6'][i]
          c.beginPath();c.moveTo(x,top);c.lineTo(to-W*.07,0);c.lineTo(to+W*.07,0);c.fill()
        }
        for(let i=0;i<(lightStage?9:26)*glow;i++){
          const y=top*(1-((time*.07+i*.713)%1))
          const x=W*(.5+.48*Math.sin(i*21.6+Math.sin(time*.4+i)*.14))
          c.globalAlpha=glow*(.6+.4*Math.sin(i+time*1.5))
          star(c,x,y,(3+4*pulse)*(.72+i%3*.35),4,.31)
          c.fillStyle=i%2?cream:gold;c.fill()
        }
      }
      c.restore()
    }
    function mood(s,t,pulse){
      const warning=t<s.cautionUntil
      const size=clamp(Math.min(W*.039,top*.085),11,25)
      const y=size*1.35
      const w=size*(warning?6.8:7.1)
      const on=showLevel>=.76
      const name=warning?s.caution: on?'华丽':showLevel>=.34?'合奏':'轻奏'
      c.save()
      c.translate(W*.5,y)
      roundRectPath(c,-w/2,-size*.9,w,size*1.8,size*.86)
      c.fillStyle=warning?'#471e2b':on?'#582433':'#151630e8'
      c.fill();c.strokeStyle=warning?'#ff886b':on?gold:'#ffe8b6';c.lineWidth=2;c.stroke()
      if(warning)label(name,0,0,size,'#ffdcc2',null)
      else{
        label(name,-size*1.96,0,size,on?gold:cream,null)
        for(let i=0;i<5;i++){
          const x=size*(i*.775-.54)
          const v=clamp(5*showLevel-i,0,1)
          star(c,x,0,size*(.36+v*.06*pulse),5,.57)
          c.fillStyle='#ffffff3d';c.fill()
          c.globalAlpha=v
          c.fillStyle=on?'#ffed68':'#ffb830';c.fill()
          c.globalAlpha=1
        }
      }
      c.restore()
    }
    // The drummer responds on the hit. His partner reacts to a phrase.
    // Step through neutral between opposite poses and commit to a reaction.
    function buddy(s,t,dt,x,floor,size){
      const recent=t-s.lastMissMs<1050&&s.miss>0
      const sad=s.slips>=2||(face===2&&recent&&s.combo<2)
      const happy=s.combo>=4||face===1&&(s.combo>0||t-s.lastMissMs<540)
      const want=sad?2:happy?1:0
      settle=Math.max(0,settle-dt)
      flinch*=Math.exp(-dt*9)
      if(turn===1&&settle===0&&want!==face){
        nextFace=face&&want?0:want
        turn=0
      }
      if(turn<1){
        turn=Math.min(1,turn+dt/(nextFace===2?.48:.40))
        if(turn===1){face=nextFace;settle=face?.76:.22}
      }
      const dip=reduced?0:Math.sin(turn*Math.PI)**2
      const bob=reduced?0:Math.sin(beatAt(s.song,t)*Math.PI*2-.65)*.022
      const y=floor+size*(dip*.11+flinch*.038-bob-(face===1?.018:0))
      const lean=dip*(nextFace===2?.066:-.05)+bob
      const fade=clamp((turn-.34)/.32,0,1)
      if(face===nextFace||fade===0||fade===1){
        c.save();c.translate(x,y);c.scale(1+.042*dip,1-.095*dip)
        sprite(fade===1?nextFace:face,1,0,0,size,false,lean);c.restore()
        return
      }
      c.save()
      c.translate(x,y)
      c.scale(1+.042*dip,1-.095*dip)
      c.globalAlpha=1-fade*fade
      sprite(face,1,0,0,size,false,lean)
      c.globalAlpha=fade
      sprite(nextFace,1,0,0,size,false,lean)
      c.restore()
    }
    function showStage(song,s,t,pulse,dt){
      const bad=last?.kind==='miss' && last.age<.52
      const heroHeight=s.dancing ? (W>top*2.14 ? .56 : .515) : .87
      const heroSize=Math.min(top*heroHeight,W*.49,435)
      const dx=Math.min(W*.265,Math.max(heroSize*.74,Math.min(W*.294,top*.96)))
      const cue=s.danceCue
      const left=W*.5-dx,right=W*.5+dx
      if(!reduced && !lightStage && (gogo||party>.2)){
        c.save();c.globalAlpha=(.065+.06*pulse)*(party>0?1.55:1)
        c.translate(W*.5,top*.51);c.rotate(t*.00012)
        c.fillStyle=gold
        for(let j=0;j<20;j++){
          c.rotate(Math.PI/10);c.beginPath();c.moveTo(0,0);c.lineTo(W*1.5,0);c.lineTo(W*1.5,W*.17);c.fill()
        }c.restore()
      }
      if(cue?.live)return // Swap the cast for one oversized motion cue.
      const h=hit>.28
      const floor=s.dancing?top-Math.min(top*.245,W*.195,110):top
      const base=floor+heroSize*.035
      sprite(h?(both?2:1):0,0,left,base,heroSize,h&&side==='L')
      buddy(s,t,dt,right,floor,heroSize*.93)
      const comboSize=Math.min(top*.27,W*(s.combo>=100?.096:.132),116)
      const cy=top*(s.dancing?.481:.51), mid=W/2
      const remain=Math.ceil((song.grid[8]-t)/song.beatMs)
      if(t<song.grid[8]){
        label(Math.min(4,Math.max(1,remain)),mid,cy,comboSize*1.18*(1+pulse*.12),gold)
        label(s.touchMode?'蓝金可来回滑 · 大包短划':'小包轻点 · 大包按住',mid,cy+comboSize*.83,Math.min(comboSize*.29,W*.03),cream)
      }else if(cue?.remain){
        const r=Math.min(top*.201,W*.126)
        circle(c,mid,cy,r,'#120f34',gold,3)
        circle(c,mid,cy,r*(.86+pulse*.12),null,'#fff3ca88',2)
        label(cue.remain,mid,cy,r*(1.24+.14*pulse),cream,null,950)
      }else if(s.combo>0 || s.autoPlay){
        const scale=reduced?1:1+.085*Math.pow(hit,3)
        label(s.combo,mid,cy,comboSize*scale,gogo?gold:cream)
        label(gogo?'热演 ×1.2':'连 击',mid,cy+comboSize*.77,Math.max(11,comboSize*.31),gold)
      }else if(bad)label('再来！',mid,cy,comboSize*.54,cream)
      if(!s.dancing && party>0 && t>=s.cautionUntil){
        c.save();c.translate(mid,top*.165);c.rotate(-.06)
        const f=Math.min(top*.131,W*.065)*Math.min(1,party*5)
        if(f>1)label(banner,0,0,f,gold)
        c.restore()
      }
      if(h&&!reduced && !bad){
        c.save();c.globalAlpha=hit
        c.translate(left+(both?0:side==='L'?-1:1)*heroSize*.073,floor-heroSize*.29)
        star(c,0,0,heroSize*.21*(1-hit*.53),10,.35)
        c.fillStyle='#fff4ac';c.fill();c.restore()
      }
    }
    function bigBun(n,col,x,s,t){
      const active=s.hold?.note===n
      if(active)x=X
      const progress=!active?0:s.hold.flick?s.hold.progress:
        clamp((t-s.hold.start)/(s.hold.until-s.hold.start),0,1)
      const r=Math.min(R*1.32,L*.289), cy=Y-L*.032
      const tone=col==='ka'?'#3bcfff':'#ff5038'
      // Pin the note while the thumb travels. The ring shows distance on touch screens.
      const line=clamp(r*.16,2.6,6)
      circle(c,x,cy,r,'#372345',active?'#8d6151':gold,line)
      if(active){
        c.beginPath()
        c.arc(x,cy,r,-Math.PI/2,-Math.PI/2+progress*TAU)
        c.lineWidth=line*1.55;c.strokeStyle='#fff26c';c.stroke()
        circle(c,x+Math.sin(progress*TAU)*r,cy-Math.cos(progress*TAU)*r,line*.94,'white')
      }else{
        for(const sign of [-1,1]){
          const px=x+sign*r*.75,py=cy-r*.75
          star(c,px,py,r*.26,4,.42);c.fillStyle='#fff6ac';c.fill()
        }
      }
      const squish=reduced?0:progress
      const w=r*(1.98+.29*squish), h=r*(1.98-.54*squish)
      if(river.active)river.note(col,x,cy,r*.92)
      else c.drawImage(bunSprites[col][active?'happy':'smile'],x-w/2,cy-h/2+r*.15*squish,w,h)
      const size=clamp(Math.min(L*.13,r*.66),10,20)
      const text=(active?n.flick:s.touchMode)?'短划':active?'蓄力':'按住'
      const y=Y+L*.35
      roundRectPath(c,x-size*1.26,y-size*.66,size*2.52,size*1.32,size*.5)
      c.fillStyle=active?'#fff28a':gold;c.fill()
      noteCaption(text,x,y,size,ink,false)
      if(active){
        const width=Math.min(W*.24,116), height=clamp(L*.06,5,9)
        const left=clamp(X-width/2,5,W-width),py=top-height*2.2
        roundRectPath(c,left,py,width,height,height/2)
        c.fillStyle='#20172e';c.fill();c.strokeStyle=cream;c.lineWidth=2;c.stroke()
        c.save();c.clip();c.fillStyle=progress>.78?gold:tone;c.fillRect(left,py,width*progress,height);c.restore()
      }
    }
    function trackView(song,s,t,pulse,laneMs){
      const frame=t<s.cautionUntil?'#d79682':blink.active?blink.accent:river.active?(showLevel>.75?'#ffdc8c':'#b7c9b9'):gogo||showLevel>=.76?gold:'#ffd691'
      const line=clamp(L*.019,1.5,3)
      if(blink.active){
        // Glass sits behind the canvas. Keep the beat grid and notes sharp.
        const beam=c.createLinearGradient(0,top,0,H)
        beam.addColorStop(0,frame+'24');beam.addColorStop(.55,'#0007151f')
        beam.addColorStop(1,'#03081657')
        c.fillStyle=beam;c.fillRect(0,top,W,L)
        c.fillStyle=frame+'90';c.fillRect(0,top,W,1)
        c.fillStyle='#ffffff26';c.fillRect(0,Y,W,1)
      }else{
        c.fillStyle=river.active?'#102526':ink;c.fillRect(0,top,W,L)
        c.fillStyle=frame+'ac';c.fillRect(0,top+2,W,line);c.fillRect(0,H-line-2,W,line)
        c.fillStyle=river.active?'#213a3c':gogo?'#47172c':'#21233e'
        c.fillRect(0,Y-R*1.16,W,2.32*R)
      }
      const xAt=ms=>X+(ms-laneMs)*track
      c.fillStyle='#fff4df30'
      const first=Math.max(0,Math.floor(beatAt(song,laneMs-X/track))-1)
      const lap=song.loopMs?Math.max(0,Math.floor((laneMs-X/track-song.practiceAt)/song.loopMs)):0
      for(let k=lap;k<=lap+(song.loopMs?1:0);k++){
        const start=k===lap?first*2:song.practiceBeat
        const end=song.loopMs?Math.min(song.grid.length,song.practiceBeat+16):song.grid.length
        for(let i=start;i<end;i+=2){
          const x=xAt(song.grid[i]+k*(song.loopMs||0));if(x<0)continue
          if(x>W)break
          if(i%8===0)c.fillRect(x-1,Y-R*1.21,2,R*2.42)
          else circle(c,x,Y,2,'#ffeeb461')
        }
      }
      const ok=last && last.kind!=='miss'
      const glow=ok?clamp(1-last.age/.21,0,1):0
      const color=last?.color==='ding'?gold:last?.color==='ka'?'#29cfff':'#ff5644'
      circle(c,X,Y,R*1.18,blink.active?'#06132287':'#0d0e23',ok&&glow?color:frame,Math.max(2,R*.12))
      circle(c,X,Y,R*.91,glow>0?color+'84':blink.active?'#ffffff20':'#353453',blink.active?'white':cream,2)
      circle(c,X,Y,R*.22,blink.active?'white':cream)
      if(t<s.cautionUntil && s.slips>1){
        circle(c,X,Y,R*(1.46+.16*pulse),null,'#ffe296',3)
      }
      if(!reduced && pulse>.02){
        c.globalAlpha=pulse*.7;circle(c,X,Y,R*(1.17+(1-pulse)*.32),null,gold,3);c.globalAlpha=1
      }
      if(glow>0&&!reduced){
        c.globalAlpha=glow
        circle(c,X,Y,R*(1.1+(1-glow)*1.36),null,gold,6*glow)
        circle(c,X,Y,R*glow,'#ffffe8')
        c.globalAlpha=1
      }
      for(let i=s.firstPending||0;i<s.notes.length;i++){
        const n=s.notes[i]
        if(n.hit||n.missed)continue
        const x=xAt(n.time)
        if(x>W+R*2)break
        const roll=n.type==='roll',big=window.BunsEngine.isBig(n.type)
        const col=window.BunsEngine.noteColor(n.type)
        if(n.pads){
          // The whole stack has one time coordinate. Pressed voices light up immediately.
          const count=n.pads.length
          const gap=Math.min(L*.185,R*1.45)
          const h=gap*(count-1)+gap*1.3, w=gap*1.58
          const y=Y-L*.032
          roundRectPath(c,x-w/2,y-h/2,w,h,w/2)
          c.fillStyle=blink.active?'#061224a8':'#171830';c.fill()
          c.lineWidth=clamp(gap*.076,1.5,3)
          c.strokeStyle=n.pressed.length?'#9bffe2':'#ffecba';c.stroke()
          for(let i=0;i<count;i++){
            const key=n.pads[i],cy=y+(i-(count-1)/2)*gap
            const tapped=n.pressed.includes(key)
            if(tapped)circle(c,x,cy,.59*gap,'#72ffd1')
            const size=gap*(tapped?.89:1.29)
            if(river.active)river.note(key,x,cy,size*.4)
            else c.drawImage(bunSprites[key][tapped?'happy':'smile'],x-size/2,cy-size/2,size,size)
          }
          const names={don:'咚',ding:'叮',ka:'咔'}
          noteCaption(river.active?'合击':names.don+names[n.pads[1]],x,Y+L*.357,clamp(Math.min(L*.126,R*.73),10,21),cream)
          continue
        }
        let pos=x
        if(roll){
          const end=xAt(n.endTime)
          if(end<X)continue
          const r=R*.7
          pos=Math.max(X,x)
          roundRectPath(c,pos-r,Y-r,end-pos+r*2,r*2,r)
          c.fillStyle=gold;c.fill();c.strokeStyle=cream;c.lineWidth=3;c.stroke()
          if(x<=X && end-X>R*1.8)label(n.rollHits+' 连打',Math.min(W-R*1.3,(X+end)/2+R*.5),Y,Math.min(R*.62,18),ink,null)
        }
        if(big){bigBun(n,col,pos,s,t);continue}
        const sz=R*2.13
        if(river.active)river.note(col,pos,Y,R)
        else c.drawImage(bunSprites[col][gogo?'happy':'smile'],pos-sz/2,Y-sz/2,sz,sz)
        if(pos<X-R)continue
        if(river.active)continue
        const wording=roll?'连打':col==='don'?'咚':col==='ding'?'叮':'咔'
        noteCaption(wording,pos,Y+L*.344,clamp(L*.126,9,21),roll?'#debfff':col==='ding'?gold:col==='don'?'#ff9c89':'#74dbff')
      }
      if(!reduced&&last&&last.age<.23&&Number.isFinite(last.angle)){
        const u=last.age/.23
        c.save();c.translate(X,Y);c.rotate(last.angle)
        c.globalAlpha=1-u*u;c.lineCap='round'
        for(const side of [-1,0,1]){
          const start=(u-.34)*R,end=(1.6+u*1.25-Math.abs(side)*.6)*R
          c.beginPath();c.moveTo(start,side*R*.3);c.lineTo(end,side*R*.3)
          c.strokeStyle=side?'#ffc649':'#fffce3';c.lineWidth=R*(side?.1:.24)*(1-u);c.stroke()
        }
        c.restore()
      }
      if(!s.hold&&last&&last.age<.42){
        const j=last.kind
        const words={great:'良',good:'可',miss:'不可',roll:'连打'}
        const k=reduced?0:last.age/.42
        c.save();c.globalAlpha=clamp((.42-last.age)/.12,0,1)
        const large=j==='great'
        const size=Math.min(L*.29,W*.077)*(1+Math.exp(-k*7)*.36)
        const stack=last.count>1
        const burst=last.big&&!stack
        const verdict=stack?(river.active?'双击 · ':'双鼓 · ')+words[j]:burst?(Number.isFinite(last.angle)?'划击 ×2':river.active?'蓄力 ×2':'爆开 ×2'):words[j]
        label(verdict,X,top-size*(.55+k*.5),stack||burst?Math.min(size*.72,X*.42):size,large||burst?gold:j==='miss'?'#ffa296':cream)
        const d=s.lastJudge?.deltaMs||0
        if(!stack && !burst && !s.autoPlay && (j==='good'||j==='great') && Math.abs(d)>32)
          label(d>0?'慢':'快',X+size*.94,top-size*.6,size*.48,d>0?'#ffab70':'#74e9ff')
        c.restore()
      }
    }
    // Draw last, clipped to the live stage. Never overlap the judging lane.
    // Local +x always points toward the requested side. Reflect the whole
    // silhouette, including its speed lines, so there is never a counter-arrow.
    function swayArrow(dir,x,y,w,h){
      c.save()
      c.translate(x,y);c.scale(dir,1)
      c.lineJoin='round';c.lineCap='round'
      const stroke=Math.min(w*.05,h*.105)
      for(let i=-1;i<=1;i++){
        const v=i*h*.16
        c.beginPath();c.moveTo(w*(-.59+.085*Math.abs(i)),v);c.lineTo(-w*.26,v)
        c.lineWidth=stroke*.55;c.strokeStyle=i?'#ffe478':'#fffef6';c.stroke()
      }
      c.beginPath()
      c.moveTo(-w*.365,-h*.21);c.lineTo(w*.115,-h*.21);c.lineTo(w*.115,-h*.47)
      c.lineTo(w*.48,0);c.lineTo(w*.115,h*.47);c.lineTo(w*.115,h*.21)
      c.lineTo(-w*.365,h*.21);c.lineTo(-w*.285,0);c.closePath()
      c.lineWidth=stroke*1.6;c.strokeStyle='#160b32';c.stroke()
      c.lineWidth=stroke*.78;c.strokeStyle='#fffde5';c.stroke()
      const g=c.createLinearGradient(0,-h*.29,0,h*.33)
      g.addColorStop(0,'#fff8a2');g.addColorStop(.55,'#ffda18');g.addColorStop(1,'#ff8a0e')
      c.fillStyle=g;c.fill()
      c.restore()
    }
    function danceMarquee(s){
      const cue=s.danceCue
      if(!cue||!s.dancing||top<50)return
      const {pre,live,remain,early,heading,dir,phase,count,flash,steps,total}=cue
      const band=Math.min(top*.245,W*.195,110),base=top-band,mid=W*.5
      const dark='#170e38',left=dir<0,tint=left?'#fb275d':'#00e3fe'
      c.save()
      c.beginPath();c.rect(0,0,W,top);c.clip()
      if(live){
        const push=reduced?1:1-(1-Math.min(1,phase*1.8))**3
        c.fillStyle='#13093270';c.fillRect(0,0,W,base)
        const edge=left?0:W
        const wash=c.createLinearGradient(edge,0,edge-dir*W*.54,0)
        wash.addColorStop(0,tint);wash.addColorStop(1,tint+'00')
        c.fillStyle=wash;c.fillRect(0,0,W,base)
        c.fillStyle=cream;c.fillRect(edge-dir*W*.018,0,dir*W*.018,base)
        const w=Math.min(W*.62,base*1.42)
        const x=mid+dir*W*(.088+.072*push),y=base*.56
        swayArrow(dir,x,y,w,Math.min(w*.64,base*.59))
        // Show how to tilt the handset. On touch-only devices the same
        // icon becomes a sliding bun, with no tilt cue.
        const size=Math.min(W*.165,base*.29)
        c.save()
        c.translate(x-dir*w*.686,y)
        if(!cue.fallback){
          c.rotate(dir*(.13+.26*push))
          roundRectPath(c,-size*.58,-size,size*1.16,size*2,size*.18)
          c.fillStyle=dark;c.fill()
          c.lineWidth=size*.069;c.strokeStyle=flash?'#62ffcf':cream;c.stroke()
          c.fillStyle=cream;c.fillRect(-size*.19,-size*.84,size*.38,size*.052)
          circle(c,0,size*.78,size*.07,cream)
        }
        const icon=size*(cue.fallback?1.34:.96)
        c.drawImage(bunSprites[left?'don':'ka'].happy,-icon*.5,-icon*.5,icon,icon)
        c.restore()
      }
      const bar=Math.min(10,Math.max(4,top*.025))
      const cy=base+(band-bar)*.49
      const f=Math.min((band-bar)*.62,W*.107)
      c.fillStyle=dark;c.fillRect(0,base-5,W,band+5)
      if(remain){
        c.fillStyle=gold;c.fillRect(0,base,W,band-bar-2)
        label(heading,mid,cy+f*.035,f,dark,'#fffde2',950)
        const size=Math.min((band-bar)*.94,W*.165)
        for(const side of [-1,1]){
          const x=mid+side*Math.min(W*.36,f*2.45+size*.5)
          c.drawImage(bunSprites[side<0?'don':'ka'].happy,x-size/2,cy-size/2,size,size)
        }
      }else{
        const pos=Math.min(W*.32,f*2.36)
        c.fillStyle=left?'#a11849':'#0845a6'
        c.fillRect(0,base,W,band-bar-2)
        c.fillStyle=tint;c.fillRect(0,base,W,3)
        label(heading,mid-dir*pos*.25,cy+f*.05,f*1.13,'#fffdf6',dark,950)
        swayArrow(dir,mid+dir*pos,cy,f*1.45,f*.79)
      }
      const segments=remain?4:8,piece=W/segments
      for(let i=0;i<segments;i++){
        c.fillStyle=remain?(i<remain?'#fff4b3':'#413752'):i<count?'#62ffcf':i<steps?'#ffe47e':'#4d3e63'
        c.fillRect(i*piece+1,top-bar,piece-2,bar)
      }
      const text=pre?'下一段停鼓':remain?'倒数后一起敲':early?'最后两摆 · 准备回鼓':
        total?'齐舞  +'+total:cue.fallback?'在舞台上滑动':'跟着箭头摆'
      const big=Math.min(top*.124,W*(early?.075:.082),55)
      label(text,mid,big*.72+4,big,flash?'#69ffda':cream,dark,950)
      if(remain&&total&&top>235)label('齐舞 +'+total,mid,top*.228,big*.63,'#73ffda',dark)
      c.restore()
    }
    function draw(song,s,t,dt,laneMs=t){
      if(!W||!H)resize()
      if(!W||!H)return
      // Keep the lane at display refresh. Shed decorative work only under
      // sustained pressure, once per take. The MV has its own glass fallback.
      if(!blink.active&&!lightStage&&t>500){
        measured+=dt
        if(dt>.024)slowFrames++
        if(measured>=1){
          lightStage=slowFrames>=7
          slowFrames=measured=0
        }
      }
      drawImpacts()
      const fraction=(beatAt(song,laneMs)%1+1)%1
      const pulse=reduced?0:(1-fraction)**4
      const travel=clamp((W-X)/.43,1300,s.diffId==='easy'?2360:2010)
      track=(W-X)/travel
      R=Math.min(L*.246,X*.61,track*song.beatMs*(s.diffId==='easy'?.295:.215))
      gogo=s.gogo
      const target=river.active?s.sunshine:(s.arrangement??s.energy)
      showLevel+=(target-showLevel)*(1-Math.exp(-dt*(target>showLevel?3.6:2.4)))
      const mediaMs=window.BunsEngine.mediaTime(song,t)
      if(river.active)river.draw(s,mediaMs,dt,pulse,W,top)
      else if(blink.active){
        if(blink.only){
          blink.draw(s,mediaMs,dt,pulse,W,top)
          if(dust.length)dust.length=0
          last=null
          return
        }
        c.clearRect(0,0,W+1,H+1)
        blink.draw(s,mediaMs,dt,pulse,W,top)
      }
      else{
        scenery(song)
        c.fillStyle='#0e163436';c.fillRect(0,0,W,top)
        lights(song,s,t,pulse)
        showStage(song,s,t,pulse,dt)
        if(!s.dancing&&(party<=0||t<s.cautionUntil))mood(s,t,pulse)
      }
      trackView(song,s,t,pulse,laneMs)
      let alive=0
      for(const f of fly){
        const u=clamp(f.age/.48,0,1),sz=R*1.7*(1-.72*u)
        c.drawImage(bunSprites[f.color].happy,X+(W*.5-X)*u+f.fan*W*.18*Math.sin(u*Math.PI)-sz/2,Y*(1-u)**2-sz/2,sz,sz)
        f.age+=dt
        if(f.age<.48)fly[alive++]=f
      }
      fly.length=alive
      alive=0
      for(const p of dust){
        const u=p.age/p.life
        c.save();c.translate(p.x,p.y);c.rotate(p.rot);c.globalAlpha=1-u*u
        c.fillStyle=p.color
        if(p.star){star(c,0,0,p.size*1.25,4,.32);c.fill()}
        else c.fillRect(-p.size*.38,-p.size,p.size*.76,p.size*2)
        c.restore()
        p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=dt*(p.firework?350:610)
        p.vx*=Math.exp(-2.1*dt);p.rot+=dt*6;p.age+=dt
        if(p.age<p.life)dust[alive++]=p
      }
      dust.length=alive
      party=Math.max(0,party-dt*1.08)
      hit=Math.max(0,hit-dt*5.6)
      if(s.dancing)danceMarquee(s)
      if(last)last.age+=dt
    }
    return {
      impact,
      startFilm(id,speed,auto){river.start(id==='river',speed);blink.start(id,speed,auto)},
      stopFilm(){river.stop();blink.stop()},
      pauseFilm(){river.pause();blink.pause()},
      resumeFilm(){river.resume();blink.resume()},
      resize,draw,reset,strike,celebrate,triggerHitVisual,setReducedMotion:v=>{reduced=v;river.reduce(v);blink.reduce(v);if(v){dust=[];fly=[]}}}
  }
  window.BunsArt={createStage,bunSprites}
})()
