'use strict'
const CACHE = 'bunstaiko-v1.0.1'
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
  const url = new URL(event.request.url)
  const isCode = event.request.mode === 'navigate' || /\.(html|js|css|webmanifest)$/i.test(url.pathname)

  if (isCode) {
    // Network-first for app shell & code so mobile users always pick up fixes immediately
    event.respondWith(
      fetch(event.request)
        .then(res => {
          if (res && res.ok) {
            const copy = res.clone()
            caches.open(CACHE).then(c => c.put(event.request, copy)).catch(() => {})
          }
          return res
        })
        .catch(() => caches.match(event.request))
    )
    return
  }

  // Cache-first for static art & images
  event.respondWith(
    caches.match(event.request).then(cached => cached || fetch(event.request))
  )
})
