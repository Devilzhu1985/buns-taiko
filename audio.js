'use strict'
;(() => {
  let ctx = null
  let masterGain = null
  let bgmGain = null
  let sfxGain = null
  let reverbSend = null
  let compressor = null
  let noiseBuf = null
  const drumBuffers = {}

  let bgmVol = 0.78
  let sfxVol = 0.92
  let schedulerId = null
  let playing = false
  let paused = false
  let activeSong = null
  let songStartCtxTime = 0
  let songStartPerfMs = 0
  let pauseElapsedSec = 0
  let speed = 1.0
  let nextEventIdx = 0
  let externalSource = null
  let externalCache = {}
  let unlockPrimed = false

  function primeMobileUnlock() {
    if (!ctx || unlockPrimed) return
    try {
      const buf = ctx.createBuffer(1, 1, ctx.sampleRate || 22050)
      const src = ctx.createBufferSource()
      src.buffer = buf
      src.connect(ctx.destination)
      src.start(0)
      unlockPrimed = true
    } catch {}
  }

  function ensureCtx() {
    if (ctx) {
      if (ctx.state === 'suspended' || ctx.state === 'interrupted') {
        try { ctx.resume().catch(() => {}) } catch {}
      }
      primeMobileUnlock()
      return ctx
    }
    const AC = window.AudioContext || window.webkitAudioContext
    if (!AC) return null
    try {
      ctx = new AC()
    } catch {
      return null
    }
    compressor = ctx.createDynamicsCompressor()
    compressor.threshold.value = -14
    compressor.knee.value = 18
    compressor.ratio.value = 6
    compressor.attack.value = 0.004
    compressor.release.value = 0.14

    masterGain = ctx.createGain()
    masterGain.gain.value = 0.95

    bgmGain = ctx.createGain()
    bgmGain.gain.value = bgmVol
    sfxGain = ctx.createGain()
    sfxGain.gain.value = sfxVol

    // Subtle stereo slapback ambience for warm musical depth
    const delay = ctx.createDelay(0.5)
    delay.delayTime.value = 0.17
    const fb = ctx.createGain()
    fb.gain.value = 0.2
    const damp = ctx.createBiquadFilter()
    damp.type = 'lowpass'
    damp.frequency.value = 2600
    reverbSend = ctx.createGain()
    reverbSend.gain.value = 0.22

    reverbSend.connect(delay)
    delay.connect(damp)
    damp.connect(fb)
    fb.connect(delay)
    damp.connect(bgmGain)

    bgmGain.connect(compressor)
    sfxGain.connect(compressor)
    compressor.connect(masterGain)
    masterGain.connect(ctx.destination)

    // White noise buffer
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.6, ctx.sampleRate)
    const nd = noiseBuf.getChannelData(0)
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1

    prerenderDrums()
    try { ctx.resume().catch(() => {}) } catch {}
    primeMobileUnlock()
    return ctx
  }

  function prerenderDrums() {
    const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext
    if (!OAC) return
    const sr = ctx.sampleRate || 44100

    function bake(dur, fn, onDone) {
      try {
        const oc = new OAC(1, Math.ceil(sr * dur), sr)
        const nb = oc.createBuffer(1, Math.ceil(sr * 0.25), sr)
        const d = nb.getChannelData(0)
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
        fn(oc, nb)
        oc.oncomplete = e => {
          if (e && e.renderedBuffer) onDone(e.renderedBuffer)
        }
        const maybePromise = oc.startRendering()
        if (maybePromise && typeof maybePromise.then === 'function') {
          maybePromise.then(onDone).catch(() => {})
        }
      } catch {}
    }

    // DON: warm punchy taiko center
    bake(0.28, (oc, nb) => {
      const t = 0
      const o = oc.createOscillator()
      const g = oc.createGain()
      o.type = 'sine'
      o.frequency.setValueAtTime(165, t)
      o.frequency.exponentialRampToValueAtTime(64, t + 0.14)
      g.gain.setValueAtTime(0.95, t)
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.26)
      o.connect(g); g.connect(oc.destination)
      o.start(t); o.stop(t + 0.27)

      const o2 = oc.createOscillator()
      const g2 = oc.createGain()
      o2.type = 'triangle'
      o2.frequency.setValueAtTime(290, t)
      o2.frequency.exponentialRampToValueAtTime(118, t + 0.05)
      g2.gain.setValueAtTime(0.32, t)
      g2.gain.exponentialRampToValueAtTime(0.001, t + 0.07)
      o2.connect(g2); g2.connect(oc.destination)
      o2.start(t); o2.stop(t + 0.08)

      const ns = oc.createBufferSource(); ns.buffer = nb
      const flt = oc.createBiquadFilter(); flt.type = 'bandpass'; flt.frequency.value = 950; flt.Q.value = 1.6
      const ng = oc.createGain(); ng.gain.setValueAtTime(0.22, t); ng.gain.exponentialRampToValueAtTime(0.001, t + 0.04)
      ns.connect(flt); flt.connect(ng); ng.connect(oc.destination)
      ns.start(t); ns.stop(t + 0.05)
    }, b => { drumBuffers.don = b })

    // KA: crisp wooden taiko rim
    bake(0.16, (oc, nb) => {
      const t = 0
      const o = oc.createOscillator()
      const g = oc.createGain()
      o.type = 'triangle'
      o.frequency.setValueAtTime(980, t)
      o.frequency.exponentialRampToValueAtTime(420, t + 0.045)
      g.gain.setValueAtTime(0.55, t)
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.07)
      o.connect(g); g.connect(oc.destination)
      o.start(t); o.stop(t + 0.08)

      const o2 = oc.createOscillator()
      const g2 = oc.createGain()
      o2.type = 'square'
      o2.frequency.setValueAtTime(1680, t)
      o2.frequency.exponentialRampToValueAtTime(840, t + 0.025)
      const hp = oc.createBiquadFilter(); hp.type = 'bandpass'; hp.frequency.value = 2100; hp.Q.value = 2.2
      g2.gain.setValueAtTime(0.26, t)
      g2.gain.exponentialRampToValueAtTime(0.001, t + 0.035)
      o2.connect(hp); hp.connect(g2); g2.connect(oc.destination)
      o2.start(t); o2.stop(t + 0.04)

      const ns = oc.createBufferSource(); ns.buffer = nb
      const flt = oc.createBiquadFilter(); flt.type = 'highpass'; flt.frequency.value = 2200
      const ng = oc.createGain(); ng.gain.setValueAtTime(0.45, t); ng.gain.exponentialRampToValueAtTime(0.001, t + 0.045)
      ns.connect(flt); flt.connect(ng); ng.connect(oc.destination)
      ns.start(t); ns.stop(t + 0.05)
    }, b => { drumBuffers.ka = b })
  }

  function playHit(kind = 'don') {
    const c = ensureCtx()
    if (!c) return
    const now = c.currentTime
    const isKa = kind === 'ka' || kind === 'bigKa'
    const isBig = kind === 'bigDon' || kind === 'bigKa'
    const buf = drumBuffers[isKa ? 'ka' : 'don']
    if (buf) {
      const s = c.createBufferSource()
      s.buffer = buf
      s.playbackRate.value = kind === 'roll' ? 1.18 + Math.random() * 0.14 : isBig ? 0.94 : 0.99 + Math.random() * 0.02
      const g = c.createGain()
      g.gain.value = isBig ? 1.15 : kind === 'roll' ? 0.72 : 0.9
      s.connect(g); g.connect(sfxGain)
      s.start(now)
      if (isBig) {
        const s2 = c.createBufferSource()
        s2.buffer = buf
        s2.playbackRate.value = 1.04
        const g2 = c.createGain(); g2.gain.value = 0.45
        s2.connect(g2); g2.connect(sfxGain)
        s2.start(now + 0.012)
      }
      return
    }
    // Fallback oscillator if offline buffer not ready yet
    const o = c.createOscillator()
    const g = c.createGain()
    o.type = isKa ? 'triangle' : 'sine'
    o.frequency.setValueAtTime(isKa ? 820 : 155, now)
    o.frequency.exponentialRampToValueAtTime(isKa ? 320 : 62, now + 0.11)
    g.gain.setValueAtTime(0.75, now)
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16)
    o.connect(g); g.connect(sfxGain)
    o.start(now); o.stop(now + 0.18)
  }

  function playCue(type) {
    const c = ensureCtx()
    if (!c) return
    const now = c.currentTime
    const tone = (hz, start, dur, wave = 'triangle', vol = 0.25) => {
      const o = c.createOscillator()
      const g = c.createGain()
      o.type = wave
      o.frequency.setValueAtTime(hz, now + start)
      g.gain.setValueAtTime(0.001, now + start)
      g.gain.linearRampToValueAtTime(vol, now + start + 0.012)
      g.gain.exponentialRampToValueAtTime(0.001, now + start + dur)
      o.connect(g); g.connect(sfxGain)
      o.start(now + start); o.stop(now + start + dur + 0.02)
    }
    if (type === 'select') {
      tone(587.33, 0, 0.09, 'sine', 0.18)
      tone(880, 0.04, 0.12, 'triangle', 0.14)
    } else if (type === 'combo') {
      tone(523.25, 0, 0.14, 'triangle', 0.16)
      tone(659.25, 0.05, 0.14, 'triangle', 0.16)
      tone(783.99, 0.1, 0.22, 'sine', 0.18)
    } else if (type === 'gogo') {
      ;[523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, i * 0.055, 0.24, 'triangle', 0.18))
    } else if (type === 'clear') {
      ;[523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => tone(f, i * 0.09, 0.45, 'triangle', 0.2))
    } else if (type === 'fail') {
      tone(349.23, 0, 0.28, 'sawtooth', 0.08)
      tone(311.13, 0.22, 0.3, 'sawtooth', 0.08)
      tone(261.63, 0.45, 0.5, 'triangle', 0.14)
    }
  }

  // Synthesize one scheduled backing music event
  function scheduleEvent(ev, when) {
    if (!ctx || !bgmGain) return
    const { inst, hz, dur, vel } = ev
    const d = Math.max(0.03, (dur || 0.2) / speed)
    const v = Math.min(1, Math.max(0.02, vel || 0.5))

    const env = (peak, atk = 0.008, rel = d) => {
      const g = ctx.createGain()
      g.gain.setValueAtTime(0.0001, when)
      g.gain.linearRampToValueAtTime(peak, when + atk)
      g.gain.exponentialRampToValueAtTime(0.0001, when + atk + rel)
      return g
    }

    if (inst === 'odaiko' || inst === 'kick') {
      const o = ctx.createOscillator()
      const g = env(inst === 'odaiko' ? v * 0.72 : v * 0.68, 0.004, inst === 'odaiko' ? 0.36 : 0.22)
      o.type = 'sine'
      o.frequency.setValueAtTime(inst === 'odaiko' ? 128 : 138, when)
      o.frequency.exponentialRampToValueAtTime(inst === 'odaiko' ? 50 : 46, when + 0.14)
      o.connect(g); g.connect(bgmGain)
      o.start(when); o.stop(when + 0.42)
      return
    }
    if (inst === 'shime') {
      const o = ctx.createOscillator()
      const g = env(v * 0.32, 0.003, 0.09)
      o.type = 'triangle'
      o.frequency.setValueAtTime(340, when)
      o.frequency.exponentialRampToValueAtTime(165, when + 0.05)
      o.connect(g); g.connect(bgmGain)
      o.start(when); o.stop(when + 0.12)
      return
    }
    if (inst === 'wood') {
      const o = ctx.createOscillator()
      const g = env(v * 0.34, 0.002, 0.055)
      o.type = 'triangle'
      o.frequency.setValueAtTime(hz || 1100, when)
      o.frequency.exponentialRampToValueAtTime((hz || 1100) * 0.78, when + 0.04)
      o.connect(g); g.connect(bgmGain)
      o.start(when); o.stop(when + 0.08)
      return
    }
    if (inst === 'clap' || inst === 'snare') {
      const ns = ctx.createBufferSource(); ns.buffer = noiseBuf
      const f = ctx.createBiquadFilter()
      f.type = inst === 'clap' ? 'bandpass' : 'highpass'
      f.frequency.value = inst === 'clap' ? 1650 : 1200
      f.Q.value = inst === 'clap' ? 1.4 : 0.7
      const g = env(v * (inst === 'clap' ? 0.36 : 0.28), 0.002, inst === 'clap' ? 0.12 : 0.11)
      ns.connect(f); f.connect(g); g.connect(bgmGain)
      ns.start(when); ns.stop(when + 0.16)
      if (inst === 'snare') {
        const o = ctx.createOscillator(); const og = env(v * 0.2, 0.002, 0.07)
        o.type = 'triangle'; o.frequency.setValueAtTime(210, when); o.frequency.exponentialRampToValueAtTime(110, when + 0.06)
        o.connect(og); og.connect(bgmGain); o.start(when); o.stop(when + 0.08)
      }
      return
    }
    if (inst === 'hihat' || inst === 'shaker') {
      const ns = ctx.createBufferSource(); ns.buffer = noiseBuf
      const f = ctx.createBiquadFilter()
      f.type = 'highpass'
      f.frequency.value = inst === 'shaker' ? 5200 : 6800
      const g = env(v * (inst === 'shaker' ? 0.16 : 0.18), 0.002, inst === 'shaker' ? 0.045 : 0.04)
      ns.connect(f); f.connect(g); g.connect(bgmGain)
      ns.start(when); ns.stop(when + 0.07)
      return
    }
    if (inst === 'shamisen') {
      const o = ctx.createOscillator()
      const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = Math.min(3400, hz * 2.1); f.Q.value = 1.6
      const g = env(v * 0.42, 0.003, Math.min(0.45, d * 0.95))
      o.type = 'sawtooth'; o.frequency.setValueAtTime(hz, when)
      o.connect(f); f.connect(g); g.connect(bgmGain); g.connect(reverbSend)
      o.start(when); o.stop(when + d + 0.08)
      return
    }
    if (inst === 'flute') {
      const o = ctx.createOscillator()
      const g = env(v * 0.28, 0.032, d)
      o.type = 'sine'; o.frequency.setValueAtTime(hz, when)
      const vib = ctx.createOscillator(); const vg = ctx.createGain()
      vib.frequency.value = 5.4; vg.gain.value = 2.6
      vib.connect(vg); vg.connect(o.frequency)
      o.connect(g); g.connect(bgmGain); g.connect(reverbSend)
      o.start(when); vib.start(when)
      o.stop(when + d + 0.08); vib.stop(when + d + 0.08)
      return
    }
    if (inst === 'marimba' || inst === 'kalimba') {
      const o = ctx.createOscillator()
      const g = env(v * 0.36, 0.003, Math.min(0.42, d))
      o.type = 'sine'; o.frequency.setValueAtTime(hz, when)
      o.connect(g); g.connect(bgmGain); g.connect(reverbSend)
      o.start(when); o.stop(when + Math.min(0.45, d) + 0.06)

      const o2 = ctx.createOscillator()
      const g2 = env(v * (inst === 'kalimba' ? 0.14 : 0.11), 0.002, 0.12)
      o2.type = 'triangle'; o2.frequency.setValueAtTime(hz * 4, when)
      o2.connect(g2); g2.connect(bgmGain)
      o2.start(when); o2.stop(when + 0.15)
      return
    }
    if (inst === 'celesta') {
      const o = ctx.createOscillator()
      const g = env(v * 0.22, 0.004, Math.min(0.65, d * 1.4))
      o.type = 'sine'; o.frequency.setValueAtTime(hz, when)
      o.connect(g); g.connect(bgmGain); g.connect(reverbSend)
      o.start(when); o.stop(when + Math.min(0.7, d * 1.5) + 0.05)
      return
    }
    if (inst === 'rhodes') {
      const o = ctx.createOscillator()
      const o2 = ctx.createOscillator()
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1800
      const g = env(v * 0.2, 0.012, d)
      o.type = 'triangle'; o.frequency.setValueAtTime(hz, when)
      o2.type = 'sine'; o2.frequency.setValueAtTime(hz * 2, when)
      const g2 = ctx.createGain(); g2.gain.value = 0.22
      o.connect(f); o2.connect(g2); g2.connect(f); f.connect(g); g.connect(bgmGain); g.connect(reverbSend)
      o.start(when); o2.start(when); o.stop(when + d + 0.08); o2.stop(when + d + 0.08)
      return
    }
    if (inst === 'synthLead') {
      const o = ctx.createOscillator()
      const o2 = ctx.createOscillator()
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'
      f.frequency.setValueAtTime(2800, when)
      f.frequency.exponentialRampToValueAtTime(1100, when + d)
      const g = env(v * 0.19, 0.012, d)
      o.type = 'sawtooth'; o.frequency.setValueAtTime(hz, when)
      o2.type = 'triangle'; o2.frequency.setValueAtTime(hz * 1.004, when)
      o.connect(f); o2.connect(f); f.connect(g); g.connect(bgmGain); g.connect(reverbSend)
      o.start(when); o2.start(when); o.stop(when + d + 0.08); o2.stop(when + d + 0.08)
      return
    }
    if (inst === 'acousticGuitar') {
      const o = ctx.createOscillator()
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'
      f.frequency.setValueAtTime(2400, when)
      f.frequency.exponentialRampToValueAtTime(680, when + d)
      const g = env(v * 0.24, 0.004, d)
      o.type = 'sawtooth'; o.frequency.setValueAtTime(hz, when)
      o.connect(f); f.connect(g); g.connect(bgmGain); g.connect(reverbSend)
      o.start(when); o.stop(when + d + 0.08)
      return
    }
    if (inst === 'synthBass' || inst === 'uprightBass') {
      const o = ctx.createOscillator()
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = inst === 'synthBass' ? 520 : 380
      const g = env(v * 0.34, 0.006, d)
      o.type = inst === 'synthBass' ? 'sawtooth' : 'triangle'
      o.frequency.setValueAtTime(hz, when)
      o.connect(f); f.connect(g); g.connect(bgmGain)
      o.start(when); o.stop(when + d + 0.06)
      return
    }
    if (inst === 'pad') {
      const o = ctx.createOscillator()
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 950
      const g = env(v * 0.14, 0.18, Math.max(0.4, d))
      o.type = 'sawtooth'; o.frequency.setValueAtTime(hz, when)
      o.connect(f); f.connect(g); g.connect(bgmGain)
      o.start(when); o.stop(when + d + 0.25)
    }
  }

  function pumpScheduler() {
    if (!playing || paused || !activeSong || !ctx) return
    if (ctx.state !== 'running') return
    const lookAheadSec = 0.14
    const elapsedSongMs = getSongTimeMs()
    // Keep audio clock locked if ctx resumed late after mobile unlock
    const expectedCtxStart = ctx.currentTime - (elapsedSongMs / 1000) / speed
    if (Math.abs(expectedCtxStart - songStartCtxTime) > 0.18) {
      songStartCtxTime = expectedCtxStart
    }
    const horizonMs = elapsedSongMs + lookAheadSec * 1000 * speed
    const evs = activeSong.musicEvents || []
    while (nextEventIdx < evs.length && evs[nextEventIdx].t <= horizonMs) {
      const ev = evs[nextEventIdx++]
      if (ev.t < elapsedSongMs - 45) continue
      const when = songStartCtxTime + (ev.t / 1000) / speed
      if (when >= ctx.currentTime - 0.01) scheduleEvent(ev, Math.max(ctx.currentTime, when))
    }
  }

  async function loadExternalAudio(url) {
    if (!url || !ctx) return null
    if (externalCache[url]) return externalCache[url]
    try {
      const res = await fetch(url)
      if (!res.ok) return null
      const buf = await res.arrayBuffer()
      const decoded = await ctx.decodeAudioData(buf)
      externalCache[url] = decoded
      return decoded
    } catch {
      return null
    }
  }

  function startSong(song, options = {}) {
    stopSong()
    const c = ensureCtx()
    activeSong = song
    speed = Number(options.speed) || 1.0
    playing = true
    paused = false
    nextEventIdx = 0
    pauseElapsedSec = 0
    songStartPerfMs = performance.now() + 80
    songStartCtxTime = c ? c.currentTime + 0.08 : 0

    // Optional external audio support (e.g. drop in lyria-4 MP3 via song.audioUrl)
    if (song.audioUrl && c) {
      loadExternalAudio(song.audioUrl).then(decoded => {
        if (decoded && playing && !paused) {
          const src = c.createBufferSource()
          src.buffer = decoded
          src.playbackRate.value = speed
          src.connect(bgmGain)
          songStartCtxTime = c.currentTime + 0.08
          songStartPerfMs = performance.now() + 80
          src.start(songStartCtxTime)
          externalSource = src
        }
      })
      return true
    }

    if (c) {
      schedulerId = setInterval(pumpScheduler, 24)
      pumpScheduler()
    }
    return true
  }

  function pauseSong() {
    if (!playing || paused) return
    paused = true
    pauseElapsedSec = Math.max(0, getSongTimeMs() / 1000 / speed)
    if (schedulerId) { clearInterval(schedulerId); schedulerId = null }
    if (externalSource) {
      try { externalSource.stop() } catch {}
      externalSource = null
    }
  }

  function resumeSong() {
    if (!playing || !paused || !activeSong) return
    const c = ensureCtx()
    paused = false
    songStartPerfMs = performance.now() - pauseElapsedSec * 1000
    songStartCtxTime = c ? c.currentTime - pauseElapsedSec : 0
    if (activeSong.audioUrl && c && externalCache[activeSong.audioUrl]) {
      const src = c.createBufferSource()
      src.buffer = externalCache[activeSong.audioUrl]
      src.playbackRate.value = speed
      src.connect(bgmGain)
      src.start(c.currentTime, pauseElapsedSec * speed)
      externalSource = src
      return
    }
    const elapsedSongMs = pauseElapsedSec * 1000 * speed
    const evs = activeSong.musicEvents || []
    nextEventIdx = 0
    while (nextEventIdx < evs.length && evs[nextEventIdx].t < elapsedSongMs - 10) nextEventIdx++
    if (c) {
      schedulerId = setInterval(pumpScheduler, 24)
      pumpScheduler()
    }
  }

  function stopSong() {
    playing = false
    paused = false
    if (schedulerId) { clearInterval(schedulerId); schedulerId = null }
    if (externalSource) {
      try { externalSource.stop() } catch {}
      externalSource = null
    }
    activeSong = null
  }

  function getSongTimeMs() {
    if (!playing) return 0
    if (paused) return pauseElapsedSec * 1000 * speed
    // Dual-clock fallback: never freeze at 0ms if mobile AudioContext is suspended
    if (ctx && ctx.state === 'running') {
      const ctxMs = (ctx.currentTime - songStartCtxTime) * 1000 * speed
      const perfMs = (performance.now() - songStartPerfMs) * speed
      // Keep wall-clock synced to authoritative audio clock when audio is running smoothly
      if (Math.abs(ctxMs - perfMs) > 250) {
        songStartPerfMs = performance.now() - ctxMs / speed
      }
      return ctxMs
    }
    return (performance.now() - songStartPerfMs) * speed
  }

  function setVolumes(bgm, sfx) {
    if (bgm != null) {
      bgmVol = Math.max(0, Math.min(1, bgm))
      if (bgmGain) bgmGain.gain.value = bgmVol
    }
    if (sfx != null) {
      sfxVol = Math.max(0, Math.min(1, sfx))
      if (sfxGain) sfxGain.gain.value = sfxVol
    }
  }

  window.BunsAudio = {
    unlock: ensureCtx,
    playHit,
    playCue,
    startSong,
    pauseSong,
    resumeSong,
    stopSong,
    getSongTimeMs,
    setVolumes,
    getVolumes: () => ({ bgm: bgmVol, sfx: sfxVol })
  }
})()
