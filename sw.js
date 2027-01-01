'use strict'
const CACHE='bunstaiko-v1.2.0'
const FILES=['./','./index.html','./style.css','./songs.js','./audio.js','./engine.js','./app.js','./art.js',
  './manifest.webmanifest','./icon-192.png','./icon-512.png','./docs/play.png',
  './assets/odaiko.webp','./assets/poster.webp','./assets/cast.webp','./assets/stages.webp','./assets/cherry-q.webp',
  ...['odaiko.mp3','odaiko-core.mp3','matsuri.mp3','candy.mp3','neon.mp3','forest.mp3','ka.wav','don.wav','ka2.wav','don2.wav',
      'matsuri-core.mp3','candy-core.mp3','neon-core.mp3','forest-core.mp3','glint.wav','jingle.wav','splash.wav']
    .map(file=>'./assets/audio/'+file)]
self.addEventListener('install',e=>e.waitUntil((async()=>{
  const cache=await caches.open(CACHE)
  await cache.addAll(FILES.map(path=>new Request(path,{cache:'reload'})))
  await self.skipWaiting()
})()))
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  for(const k of await caches.keys())if(k.startsWith('bunstaiko-')&&k!==CACHE)await caches.delete(k)
  await self.clients.claim()
})()))
self.addEventListener('fetch',e=>{
  const req=e.request
  if(req.method!=='GET'||!req.url.startsWith(self.registration.scope))return
  e.respondWith((async()=>{
    const cache=await caches.open(CACHE)
    return await cache.match(req,{ignoreSearch:true})||fetch(req)
  })())
})
