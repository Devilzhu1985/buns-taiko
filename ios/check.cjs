const path=require('node:path'),fs=require('node:fs'),http=require('node:http'),assert=require('node:assert/strict')
const {chromium,webkit}=require('playwright')
const repo=path.resolve(__dirname,'..')
const types={'.js':'text/javascript','.html':'text/html; charset=utf-8','.css':'text/css','.svg':'image/svg+xml','.mp4':'video/mp4','.mp3':'audio/mpeg','.wav':'audio/wav','.webmanifest':'application/manifest+json','.png':'image/png','.webp':'image/webp'}
let offline=false
const server=http.createServer((req,res)=>{
 const url=new URL(req.url,'http://localhost')
 let key=url.pathname.replace(/^\/buns-taiko\//,'')
 if(key.endsWith('/'))key+='index.html'
 if(!key)key='index.html'
 const p=path.resolve(repo,key)
 if(!p.startsWith(repo+path.sep)||!types[path.extname(p)]||!fs.existsSync(p)||offline){res.writeHead(404);return res.end()}
 res.writeHead(200,{'content-type':types[path.extname(p)],'content-length':fs.statSync(p).size,'cache-control':'no-store'})
 fs.createReadStream(p).pipe(res)
})
const family=process.argv[2]||'webkit'
;(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r))
 const start='http://127.0.0.1:'+server.address().port+'/buns-taiko/'
 const b=await(family==='webkit'?webkit.launch({headless:true}):chromium.launch({channel:'chrome',headless:true}))
 try{
 const context=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1'})
 const p=await context.newPage();p.setDefaultTimeout(15000)
 p.on('pageerror',e=>console.log('ERR',e.message))
 p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,120))})
 p.on('response',r=>{if(r.status()>=400)console.log(r.status(),r.url())})
 const tap=id=>p.locator('#'+id).tap()
 const ready=async()=>{
  await p.waitForSelector('#btn-android[data-cache=ready]')
  await p.waitForFunction(()=>navigator.serviceWorker.controller?.scriptURL.endsWith('/ios/sw.js'))
 }
 async function play(){
  await tap('btn-play')
  await p.waitForSelector('#btn-pause:visible',{timeout:10000}).catch(async e=>{
   throw Error((await p.innerText('#notice'))+' '+e.message)
  })
  await p.waitForFunction(()=>parseFloat(document.getElementById('progress').style.transform.split('(')[1])>0)
  for(const [width,height] of [[390,844],[844,390],[1024,768],[820,1180]]){
   await p.setViewportSize({width,height})
   await p.waitForTimeout(160)
   const pads=p.locator('.pad-btn')
   assert.equal(await pads.count(),3)
   assert.equal(await p.locator('.pad-btn .pad-impact:visible').count(),3)
   assert.ok(await p.locator('.pad-impact').evaluateAll(nodes=>nodes.every(n=>getComputedStyle(n).pointerEvents==='none')))
   if(await p.locator('.game-screen.blink').count()){
     const reel=await p.locator('.mv-reel').boundingBox()
     // WebKit lays out 100dvh in fractional CSS pixels (e.g. 843.984375).
     assert.ok(Math.abs(reel.width-width)<.5&&Math.abs(reel.height-height)<.5,JSON.stringify(reel))
     assert.equal(await p.locator('.mv-clean').count(),0)
     assert.equal(await p.locator('.mv-reel img').evaluate(el=>getComputedStyle(el).objectFit),'contain')
   }
   if(await p.locator('.game-screen.river').count()){
     assert.equal(await p.locator('.river .pad-btn .river-face:visible').count(),3)
     assert.equal(await p.locator('.river .pad-btn .pad-label:visible').count(),0)
     assert.equal(new Set(await p.locator('.river-face').evaluateAll(nodes=>nodes.map(n=>n.toDataURL()))).size,3)
   }else assert.equal(await p.locator('.river-face:visible').count(),0)
   for(const pad of await pads.all()){
    const r=await pad.boundingBox()
    assert(r&&r.x>=-1&&r.y>=0&&r.x+r.width<=width+1&&r.y+r.height<=height+1&&r.height>=44,JSON.stringify(r))
    await pad.tap()
   }
  }
  await tap('btn-pause')
  await tap('btn-back-menu')
 }
 await p.goto(start+'index.html')
 await p.waitForSelector('.song-card.selected')
 assert.equal(p.url(),start+'ios/')
 assert.equal(await p.locator('.song-card').count(),15)
 await ready()
 await p.evaluate(()=>{
   const key='bunstaiko-save-1'
   localStorage.setItem(key,JSON.stringify({...JSON.parse(localStorage.getItem(key)||'{}'),selectedDiff:'light'}))
 })
 await p.reload()
 await ready()
 assert.equal(await p.locator('#diff-group .normal.active').count(),1)
 assert.equal(await p.locator('#diff-group .light').count(),0)
 await p.locator('#diff-group .master').tap()
 assert.equal(await p.locator('#diff-group .master.active').count(),1)
 await tap('btn-android')
 assert.match(await p.innerText('#offline-title'),/离线就绪.*20/)
 await tap('close-apple')
 await play()
 await p.locator('#diff-group .easy').tap()
 await tap('btn-player')
 await tap('add-player')
 await p.fill('#player-name','小鼓手')
 await p.locator('#player-editor [type=submit]').tap()
 assert.equal(await p.textContent('#player-label'),'小鼓手')
 await tap('club-close')
 await tap('btn-settings')
 await p.locator('#settings-layout [data-mode=table]').tap()
 assert.equal(await p.locator('body').getAttribute('data-layout'),'table')
 await tap('btn-close-settings')
 console.log('New songs, Web Audio, rotate and touch passed.')
 // Refuse every request so that a network fallback cannot mask a missing asset.
 offline=true
 await p.reload()
 await ready()
 assert.equal(await p.textContent('#player-label'),'小鼓手')
 assert.equal(await p.locator('body').getAttribute('data-layout'),'table')
 await tap('btn-ranking')
 // Twenty songs plus four independent alternate-chart rankings.
 assert.equal(await p.locator('#rank-song option').count(),24)
 assert.deepEqual(await p.locator('#rank-diff option').evaluateAll(opts=>opts.map(o=>o.value)),['easy','normal','hard','master'])
 assert.equal(await p.locator('#rank-song option[value^="groove1:"]').count(),2)
 assert.equal(await p.locator('#rank-song option[value="groove2:sidestep"]').count(),1)
 assert.equal(await p.locator('#rank-song option[value="dance2:sidestep"]').count(),1)
 await tap('club-close')
 await tap('btn-share')
 assert(await p.locator('#apple-qr').evaluate(el=>el.naturalWidth>0))
 await tap('close-apple')
 assert.equal(await p.locator('.song-card.selected .song-title').textContent(),'One More Stop')
 await play()
 assert.deepEqual(await p.locator('.pad-label').allTextContents(),['鼓','琴','拍'])
 assert.match(await p.textContent('#pause-voices'),/颤音琴/)
 await p.locator('.artwork.blink').tap()
 await play()
 assert.deepEqual(await p.locator('.pad-label').allTextContents(),['鼓','木','拍'])
 assert.match(await p.textContent('#pause-voices'),/马林巴/)
 assert.equal(await p.locator('.blink-film').count(),0)
 assert.equal(await p.locator('.mv-reel').count(),0)
 await p.locator('.artwork.river').tap()
 await play()
 assert.deepEqual(await p.locator('.pad-label').allTextContents(),['鼓','弦','清'])
 assert.equal(await p.locator('.river-film').count(),0)
 await p.locator('.artwork.ticket').tap()
 await play()
 assert.deepEqual(await p.locator('.pad-label').allTextContents(),['咚','叮','咔'])
 await tap('btn-library')
 await tap('use-original')
 assert.equal(await p.locator('.song-card').count(),5)
 await play()
 const loaded=await p.evaluate(async()=>{
  const songs=[...BunsSongs.SONGS,...BunsFestival],list=[]
  // Watch real Web Audio sources, including the first hand of a chord.
  const original=AudioBufferSourceNode.prototype.start
  const hits=[]
  AudioBufferSourceNode.prototype.start=function(...args){
    if(this.buffer?.duration>0.01&&this.buffer.duration<2)hits.push([this.buffer,this.playbackRate.value,args[0]])
    return original.apply(this,args)
  }
  function expect(test,message){if(!test)throw Error(message)}
  try{
   let cowbell
   for(const song of songs){
    hits.length=0
    if(!await BunsAudio.startSong(song))throw Error('Audio failed: '+song.id)
    expect(!hits.length,'Manual mode scheduled a hit')
    const chart=song.charts.hard
    const note=chart.find(n=>n.type==='ding')
    BunsAudio.strike('ding',{kind:'great',note})
    const bell=hits[0][0]
    const kit=BunsDrumProfiles.forSong(song)
    const mv=song.id==='blink'||song.id==='train'
    if(mv){
      expect(kit.tune&&kit.file===(song.id==='blink'?'rain-dance':'window-light'),'Missing MV kit')
      expect(hits.length===1&&bell!==cowbell,'Missing pitched mallet')
      const rates=new Set()
      for(const n of chart.filter(n=>n.type==='ding')){
        hits.length=0
        BunsAudio.strike('ding',{kind:'great',note:n})
        expect(hits.length===1&&hits[0][0]===bell&&Math.abs(hits[0][1]-2**(kit.tune('q',song,n)/12))<1e-5,'Incorrect pitched hit')
        rates.add(hits[0][1])
      }
      expect(rates.size>=3,'No melodic movement')
      hits.length=0
      BunsAudio.strike('ka')
      expect(hits.length===1&&hits[0][0]!==bell,'Missing MV hand percussion')
    }else{
    expect(hits.length===1&&Math.abs(hits[0][1]-(song.id==='river'?2**(note.tune/12):2**(-3/12)))<1e-5,'Yellow pitch or duplicate note')
    if(song.id!=='river'){
      cowbell??=bell
      expect(bell===cowbell&&Math.abs(bell.duration-.64)<.001,'Missing cowbell')
      hits.length=0
      BunsAudio.strike('ka',{kind:'great',note:chart.find(n=>n.type==='ka')})
      expect(hits.length===1&&hits[0][0]!==bell&&[.39,.235].some(d=>Math.abs(hits[0][0].duration-d)<.001),'Missing original rim')
    }else{
      expect(bell!==cowbell&&BunsDrumProfiles.forSong(song)===null,'River must keep native guqin')
    }
    }
    for(const right of ['ka','ding']){
      const pair=chart.find(n=>n.pads?.includes(right))
      for(const pressed of [pair.pads,pair.pads.slice().reverse()]){
        hits.length=0
        const result={note:{...pair,pressed}}
        BunsAudio.strike(pressed[0],{...result,kind:'partial'})
        expect(hits.length===1,'Accent before second hand')
        BunsAudio.strike(pressed[1],{...result,kind:'great'})
        expect(hits.length>=2&&hits.filter(([v])=>v===bell).length===Number(right==='ding'),'Incorrect chord')
        if(song.id!=='river')expect(hits.length===2,'Duplicate chord layer')
      }
    }
    for(const type of ['bigDon','bigKa']){
      const n=chart.find(n=>n.type===type)
      hits.length=0
      BunsAudio.strike(type==='bigDon'?'don':'ka',{kind:'hold',note:n})
      const initial=hits.length
      BunsAudio.finishBig(n)
      if(song.id==='river'){
        expect(initial===(type==='bigDon'?1:2)&&hits.length===(type==='bigDon'?2:4),'Changed River swipe')
      }else{
        expect(initial===hits.length,'Swipe triggered a duplicate hit')
        if(mv){
          expect(initial===(type==='bigDon'?1:2),'Incorrect MV swipe')
          if(initial===2)expect(hits[0][0]!==hits[1][0]&&Math.abs(hits[1][2]-hits[0][2]-song.beatMs/8000)<1e-5,'MV double stroke')
        }else if(type==='bigDon')expect(initial===1&&Math.abs(hits[0][1]-2**(-2/12))<1e-5,'Deep single hit')
        else{
          expect(initial===2&&hits[0][0]===hits[1][0]&&hits.every(h=>Math.abs(h[1]-2**(-3/12))<1e-5),'Tambourine pair')
          expect(Math.abs(hits[1][2]-hits[0][2]-song.beatMs/8000)<1e-5,'Tambourine beat fraction')
        }
      }
    }
    list.push(song.id)
    BunsAudio.stopSong()
   }
  }finally{AudioBufferSourceNode.prototype.start=original}
  return list
 })
 assert.equal(loaded.length,20)
 console.log('Cold reload, offline QR, classic audio and all 20 offline decodes passed.')
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.close())
