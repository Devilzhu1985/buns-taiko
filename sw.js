'use strict'
const CACHE = 'bunstaiko-v1.0.0'
const FILES = [
  './',
  './index.html',
  './style.css',
  './songs.js',
  './engine.js',
  './audio.js',
  './art.js',
  './app.js',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png',
  './docs/play.png',
  './assets/diver-q.webp',
  './assets/cherry-q.webp',
  './assets/drummer-taiko.png',
  './assets/cherry-cheer.png',
  './assets/bg-matsuri.webp',
  './assets/bg-candy.webp',
  './assets/bg-neon.webp',
  './assets/bg-forest.webp'
]

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())
  )
})

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))
    ).then(() => self.clients.claim())
  )
})

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return
  event.respondWith(
    caches.match(event.request).then(cached => cached || fetch(event.request))
  )
})
