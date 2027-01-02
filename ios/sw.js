'use strict'
// One cache per Apple release. A new worker must never evict the desktop web cache.
const REV='1.27.0-apple2', PREFIX='buns-apple-', CACHE=PREFIX+REV
const here=self.registration.scope
const url=p=>new URL(p,here).href
const base=url('../android/app/src/main/assets/')
const songs=['matsuri','candy','neon','forest','odaiko']
const audio=[
  base+'suno/blink.mp4',base+'suno/train.mp4',
  ...songs.flatMap(k=>['','-core'].map(s=>base+'assets/audio/'+k+s+'.mp3')),
  ...['01','02','03','04','05','sidestep','bell','river','rooftop','popbox','ticket','relay','sleeve','blink','train'].map(k=>base+'suno/'+k+'.mp3'),
  base+'suno/river.mp4'
]
const shell=[
  base+'drum-profiles.js',base+'assets/audio/frame-bells.wav',base+'assets/audio/rain-dance.wav',base+'assets/audio/window-light.wav',
  ...['index.html','apple.js','apple.css','manifest.webmanifest','../docs/apple.png','../icon-192.png','../icon-512.png'].map(url),
  ...['stage','procession','storm','felt','club','mouth'].map(k=>base+'assets/audio/drums-'+k+'.wav'),
  ...['app.js','player.js','player.css','lyrics.js','grooves.js','progression.js','arrangements.js','pair.js','jsQR.js','night.css','engine.js','audio.js','art.js','songs.js','suno/charts.js','suno/encore.js','suno/voices.js','suno/train.js','suno/train.webp','suno/blink.js','film.js','suno/blink.webp','players.js','players.css','river.js','sway.js','duel.js','duel.css','qr.js','suno/river.webp',
    ...['d','w','q'].map(k=>'suno/river-'+k+'.wav'),'style.css','icon-192.png',
    ...['poster.webp','cast.webp','cherry-q.webp','stages.webp','odaiko.webp','sidestep.svg','bell.svg','rooftop.svg','popbox.svg','ticket.svg','relay.svg','sleeve.svg',
        'audio/don.wav','audio/don2.wav','audio/ka.wav','audio/ka2.wav'].map(k=>'assets/'+k)].map(k=>base+k)
]
const allowed=new Set([...audio,...shell])
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache=await caches.open(CACHE)
  await cache.addAll(shell.map(path=>new Request(path,{cache:'reload'})))
  await self.skipWaiting()
})()))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  await self.clients.claim()
  for(const k of await caches.keys())if(k.startsWith(PREFIX)&&k!==CACHE)await caches.delete(k)
})()))

// Fetch the short tracks first. A lost connection keeps the completed files for retry.
let pending
async function report(count,done){
  const pages=await self.clients.matchAll({type:'window'})
  for(const page of pages)if(page.url.startsWith(here))
    page.postMessage({type:'offline',revision:REV,count,total:audio.length,done})
}
async function fill(){
  const cache=await caches.open(CACHE)
  const existing=new Set((await cache.keys()).map(r=>r.url))
  const missing=audio.filter(k=>!existing.has(k))
  let ready=audio.length-missing.length
  await report(ready,false)
  async function worker(){
    while(missing.length){
      const path=missing.pop()
      try{
        const response=await fetch(path,{cache:'no-cache'})
        if(response.status!==200 || response.headers.get('content-type')?.includes('html'))continue
        await cache.put(path,response)
        await report(++ready,false)
      }catch{}
    }
  }
  await Promise.all([worker(),worker()])
  const keys=new Set((await cache.keys()).map(r=>r.url))
  await report(audio.filter(p=>keys.has(p)).length,true)
}
self.addEventListener('message',event=>{
  if(event.data==='prepare'){
    if(!pending)pending=fill().catch(()=>report(0,true)).finally(()=>{pending=null})
    event.waitUntil(pending)
  }
})
self.addEventListener('fetch',event=>{
  const req=event.request
  if(req.method!=='GET')return
  const u=new URL(req.url)
  u.search='';u.hash=''
  const path=u.href===here?url('index.html'):u.href
  if(!allowed.has(path))return
  event.respondWith((async()=>{
    const cache=await caches.open(CACHE)
    const saved=await cache.match(path)
    if(saved)return saved
    return fetch(req)
  })())
})
