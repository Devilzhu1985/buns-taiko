const path=require('node:path'),fs=require('node:fs'),http=require('node:http'),assert=require('node:assert/strict')
const {chromium,webkit}=require('playwright')
const repo=path.resolve(__dirname,'..')
const types={'.js':'text/javascript','.html':'text/html; charset=utf-8','.css':'text/css','.svg':'image/svg+xml','.mp3':'audio/mpeg','.wav':'audio/wav','.webmanifest':'application/manifest+json','.png':'image/png','.webp':'image/webp'}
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
  await p.evaluate(()=>{
   const start=BunsAudio.startSong
   BunsAudio.startSong=async function(song,options){
    try{return await start(song,options)}
    catch(e){
     console.error(song.id, e.name, e.message, BunsAudio.unlock().state)
     throw e
    }
   }
  })
  await tap('btn-play')
  await p.waitForSelector('#btn-pause:visible',{timeout:10000}).catch(async e=>{
   await p.evaluate(async()=>{
    const ctx=BunsAudio.unlock()
    console.error('audio clock',ctx.currentTime,ctx.state)
    for(const s of BunsSongs.SONGS){
     const lengths=[]
     for(const url of [s.audioUrl,s.coreUrl].filter(Boolean)){
      try{
       const res=await fetch(url)
       const data=await res.arrayBuffer()
       lengths.push([res.status,data.byteLength,Math.round((await ctx.decodeAudioData(data)).duration*1000)])
      }catch(e){lengths.push(e.name+e.message)}
     }
     console.error(s.id,s.durationMs,JSON.stringify(lengths))
    }
   })
   throw Error((await p.innerText('#notice'))+' '+e.message)
  })
  await p.waitForFunction(()=>parseFloat(document.getElementById('progress').style.transform.split('(')[1])>0)
  for(const [width,height] of [[390,844],[844,390],[1024,768],[820,1180]]){
   await p.setViewportSize({width,height})
   await p.waitForTimeout(160)
   const pads=p.locator('.pad-btn')
   assert.equal(await pads.count(),3)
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
 assert.equal(await p.locator('.song-card').count(),7)
 await ready()
 await tap('btn-android')
 assert.match(await p.innerText('#offline-title'),/离线就绪/)
 await tap('close-apple')
 await play()
 console.log('New songs, Web Audio, rotate and touch passed.')
 // Refuse every request so that a network fallback cannot mask a missing asset.
 offline=true
 await p.reload()
 await ready()
 await tap('btn-share')
 assert(await p.locator('#apple-qr').evaluate(el=>el.naturalWidth>0))
 await tap('close-apple')
 await tap('btn-library')
 await tap('use-original')
 assert.equal(await p.locator('.song-card').count(),5)
 await play()
 console.log('Cold reload without server, offline QR and classic audio passed.')
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.close())
