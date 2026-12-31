'use strict'
const CACHE='bunstaiko-v1.1.0'
const FILES=['./','./index.html','./style.css','./songs.js','./audio.js','./engine.js','./app.js','./art.js',
  './manifest.webmanifest','./icon-192.png','./icon-512.png','./docs/play.png',
  './assets/poster.webp','./assets/cast.webp','./assets/stages.webp','./assets/cherry-q.webp',
  ...['matsuri.mp3','candy.mp3','neon.mp3','forest.mp3','ka.wav','don.wav','ka2.wav','don2.wav']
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
