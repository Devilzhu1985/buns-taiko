'use strict'
;(() => {
  const TAU = Math.PI * 2
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v))

  const PALETTES = {
    don: ['#ff7d7b', '#fff2d4', '#ff364c', '#b60636', '#ffba8c'],
    ka: ['#61e8ff', '#e4ffff', '#22b0ff', '#2749bf', '#86fcff'],
    roll: ['#ffdc3a', '#fffed1', '#ffa408', '#da5307', '#fff96a']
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
    roll: { smile: bakeBun('roll', 'smile'), happy: bakeBun('roll', 'happy') }
  }

  function loadImg(src) {
    const img = new Image()
    img.src = src
    return img
  }

  const ASSETS = {
    drummer: loadImg('./assets/drummer-taiko.png'),
    cheer: loadImg('./assets/cherry-cheer.png'),
    buddySheet: loadImg('./assets/cherry-q.webp'),
    bgs: {}
  }

  function getBg(song) {
    if (!song || !song.id) return null
    if (!ASSETS.bgs[song.id]) ASSETS.bgs[song.id] = loadImg(song.bg)
    return ASSETS.bgs[song.id]
  }

  // Buddy 3x2 sheet indices:
  // 0 idle smile | 1 focused | 2 miss scrunch
  // 3 danger/worry | 4 cheer/gogo | 5 fail cry
  function pickBuddyFrame(state, songMs, phase) {
    if (phase === 'result') return state.soul >= 80 ? 4 : 5
    if (phase === 'menu') return 0
    if (songMs - state.lastMissMs < 750) return 2
    if (state.gogo || state.combo >= 20) return 4
    if (state.soul < 40 && songMs > 8000) return 3
    if (state.combo >= 5) return 0
    return 1
  }

  function createStage(canvas) {
    const ctx = canvas.getContext('2d')
    let W = 1280
    let H = 560
    let dpr = 1
    let reducedMotion = false

    const particles = []
    const flyers = []
    const ripples = []
    const popTexts = []
    let hitBounce = 0
    let hitFlashDon = 0
    let hitFlashKa = 0
    let drumPulse = 0
    let cheerHop = 0
    let comboPop = 0

    function resize() {
      const rect = canvas.getBoundingClientRect()
      if (!rect.width || !rect.height) return
      dpr = Math.min(window.devicePixelRatio || 1, 2)
      W = Math.round(rect.width)
      H = Math.round(rect.height)
      canvas.width = Math.round(W * dpr)
      canvas.height = Math.round(H * dpr)
    }

    function getLaneMetrics(diffId) {
      const isCompact = W < 620
      const laneH = Math.round(clamp(H * (isCompact ? 0.30 : 0.285), 96, 152))
      const laneY = Math.round(H * (isCompact ? 0.72 : 0.69))
      const hitX = Math.round(clamp(W * (isCompact ? 0.2 : 0.19), 64, 210))
      const noteR = Math.round(clamp(laneH * 0.34, 24, 42))
      const isEasy = diffId === 'easy'
      const scrollMs = isCompact ? (isEasy ? 2150 : 1950) : (isEasy ? 2400 : 2200)
      return { laneH, laneY, hitX, noteR, scrollMs, isCompact }
    }

    function spawnBurst(x, y, color, count = 14, power = 1) {
      if (reducedMotion) count = Math.min(5, count)
      const cap = 120
      for (let i = 0; i < count && particles.length < cap; i++) {
        const a = Math.random() * TAU
        const sp = (90 + Math.random() * 210) * power
        particles.push({
          x, y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - 45 * power,
          r: 2.5 + Math.random() * 4.5 * power,
          life: 0.4 + Math.random() * 0.28,
          maxLife: 0.68,
          color
        })
      }
    }

    function triggerHitVisual(color, judgeKind, big = false) {
      const m = getLaneMetrics()
      hitBounce = 1
      drumPulse = big ? 1.3 : 0.9
      cheerHop = Math.max(cheerHop, judgeKind === 'great' ? 1 : judgeKind === 'roll' ? 0.65 : 0.4)
      if (color === 'don') hitFlashDon = 1
      else hitFlashKa = 1

      if (judgeKind === 'empty') return
      const ringCol = judgeKind === 'great' ? '#ffe56b' : judgeKind === 'good' ? '#8bf3ff' : judgeKind === 'roll' ? '#ffca3a' : '#ff6b7b'
      ripples.push({ x: m.hitX, y: m.laneY, r: m.noteR * 0.9, maxR: m.noteR * (big ? 2.5 : 1.9), color: ringCol, life: 0.34, maxLife: 0.34 })

      if (judgeKind === 'great' || judgeKind === 'good' || judgeKind === 'roll' || judgeKind === 'bigBonus') {
        const bunKind = judgeKind === 'roll' ? 'roll' : color
        spawnBurst(m.hitX, m.laneY, judgeKind === 'great' || judgeKind === 'bigBonus' ? '#ffe56b' : color === 'don' ? '#ff6f7d' : '#5de3ff', big ? 22 : judgeKind === 'roll' ? 8 : 13, big ? 1.3 : 1)
        if (!reducedMotion && flyers.length < 18) {
          flyers.push({
            kind: bunKind,
            big,
            t: 0,
            dur: 0.56,
            sx: m.hitX, sy: m.laneY,
            cx: m.hitX + W * 0.22 + (Math.random() - 0.5) * 80,
            cy: Math.max(24, m.laneY - H * 0.48),
            ex: W * 0.72, ey: 34
          })
        }
      }

      const labelMap = {
        great: ['良!', '#ffe66d'],
        good: ['可', '#80efff'],
        miss: ['不可', '#ff7b89'],
        bigBonus: ['双击!', '#fff27a']
      }
      if (labelMap[judgeKind]) {
        const [text, col] = labelMap[judgeKind]
        popTexts.push({ text, col, x: m.hitX, y: m.laneY - m.noteR - 14, life: 0.52, maxLife: 0.52, big: judgeKind === 'great' || judgeKind === 'bigBonus' })
      }
      if (judgeKind === 'great' || judgeKind === 'good') comboPop = 1
    }

    function updateFX(dt) {
      hitBounce = Math.max(0, hitBounce - dt * 5.2)
      hitFlashDon = Math.max(0, hitFlashDon - dt * 6.0)
      hitFlashKa = Math.max(0, hitFlashKa - dt * 6.0)
      drumPulse = Math.max(0, drumPulse - dt * 5.0)
      cheerHop = Math.max(0, cheerHop - dt * 3.8)
      comboPop = Math.max(0, comboPop - dt * 5.5)

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i]
        p.life -= dt
        if (p.life <= 0) { particles.splice(i, 1); continue }
        p.vy += 420 * dt
        p.x += p.vx * dt
        p.y += p.vy * dt
      }
      for (let i = flyers.length - 1; i >= 0; i--) {
        const f = flyers[i]
        f.t += dt / f.dur
        if (f.t >= 1) flyers.splice(i, 1)
      }
      for (let i = ripples.length - 1; i >= 0; i--) {
        const r = ripples[i]
        r.life -= dt
        if (r.life <= 0) ripples.splice(i, 1)
      }
      for (let i = popTexts.length - 1; i >= 0; i--) {
        const tx = popTexts[i]
        tx.life -= dt
        tx.y -= 28 * dt
        if (tx.life <= 0) popTexts.splice(i, 1)
      }
    }

    function drawCoverImage(img, x, y, w, h) {
      if (!img || !img.complete || !img.naturalWidth) return false
      const ir = img.naturalWidth / img.naturalHeight
      const rr = w / h
      let dw = w, dh = h, dx = x, dy = y
      if (ir > rr) {
        dw = h * ir
        dx = x + (w - dw) / 2
      } else {
        dh = w / ir
        dy = y + (h - dh) / 2
      }
      ctx.drawImage(img, dx, dy, dw, dh)
      return true
    }

    function drawContainedChar(img, cx, bottomY, size, scaleX = 1, scaleY = 1, rot = 0) {
      if (!img || !img.complete || !img.naturalWidth) return
      const ir = img.naturalWidth / img.naturalHeight
      const h = size
      const w = h * ir
      ctx.save()
      ctx.translate(cx, bottomY)
      ctx.rotate(rot)
      ctx.scale(scaleX, scaleY)
      ctx.drawImage(img, -w / 2, -h, w, h)
      ctx.restore()
    }

    function draw(song, state, songMs, dt, phase = 'playing') {
      // Self-heal canvas size if mobile viewport changed (address bar / rotation / first show)
      const rect = canvas.getBoundingClientRect()
      if (rect.width > 0 && rect.height > 0 && (Math.abs(Math.round(rect.width) - W) > 2 || Math.abs(Math.round(rect.height) - H) > 2)) {
        resize()
      }
      updateFX(dt)
      ctx.save()
      ctx.scale(dpr, dpr)

      const bpm = song ? song.bpm : 120
      const beatPhase = ((songMs / (60000 / bpm)) % 1 + 1) % 1
      const beatPulse = Math.pow(1 - beatPhase, 3)
      const gogo = state && state.gogo
      const m = getLaneMetrics(state && state.diffId)

      // 1. Background plate with subtle BPM breathing
      ctx.fillStyle = '#14172b'
      ctx.fillRect(0, 0, W, H)
      const bgImg = getBg(song)
      const bgScale = reducedMotion ? 1 : 1 + (gogo ? 0.022 : 0.008) * beatPulse
      ctx.save()
      ctx.translate(W / 2, H / 2)
      ctx.scale(bgScale, bgScale)
      drawCoverImage(bgImg, -W / 2, -H / 2, W, H)
      ctx.restore()

      // Go-Go Time radiant overlay
      if (gogo) {
        const g = ctx.createRadialGradient(W * 0.5, m.laneY, 40, W * 0.5, m.laneY, Math.max(W, H) * 0.72)
        g.addColorStop(0, `rgba(255, 210, 92, ${0.14 + beatPulse * 0.08})`)
        g.addColorStop(0.55, `rgba(255, 118, 72, ${0.10 + beatPulse * 0.06})`)
        g.addColorStop(1, 'rgba(255, 72, 132, 0.04)')
        ctx.fillStyle = g
        ctx.fillRect(0, 0, W, H)
      }

      // 2. Stage Characters above the track
      const laneTop = m.laneY - m.laneH / 2
      const stageTop = 58
      const stageAvailH = Math.max(80, laneTop - stageTop + 26)
      const charSize = Math.min(stageAvailH * 1.15, m.isCompact ? 170 : 250)

      // Drummer (left side)
      const drumX = Math.round(clamp(W * (m.isCompact ? 0.24 : 0.22), 78, 280))
      const drumBottom = laneTop + (m.isCompact ? 18 : 26)
      const dBob = reducedMotion ? 0 : Math.sin(songMs / (60000 / bpm) * Math.PI) * 3.5
      const dSquash = 1 + drumPulse * 0.065
      const dStretch = 1 - drumPulse * 0.055
      const dRot = reducedMotion ? 0 : Math.sin(songMs / (120000 / bpm) * Math.PI) * 0.025

      // Soft warm spotlight behind drummer on hits
      if (drumPulse > 0.05 || gogo) {
        const sg = ctx.createRadialGradient(drumX, drumBottom - charSize * 0.45, 10, drumX, drumBottom - charSize * 0.45, charSize * 0.72)
        sg.addColorStop(0, `rgba(255, 224, 128, ${Math.min(0.45, drumPulse * 0.26 + (gogo ? 0.14 : 0))})`)
        sg.addColorStop(1, 'rgba(255, 224, 128, 0)')
        ctx.fillStyle = sg
        ctx.beginPath()
        ctx.arc(drumX, drumBottom - charSize * 0.45, charSize * 0.72, 0, TAU)
        ctx.fill()
      }
      drawContainedChar(ASSETS.drummer, drumX, drumBottom - Math.abs(dBob), charSize, dSquash, dStretch, dRot)

      // Cheer buddy (right side)
      const cheerX = Math.round(clamp(W * (m.isCompact ? 0.78 : 0.78), W - 280, W - 76))
      const cHop = reducedMotion ? 0 : (cheerHop * 16 + (gogo ? beatPulse * 14 : beatPulse * 5))
      const cRot = reducedMotion ? 0 : Math.sin(songMs / (60000 / bpm) * Math.PI) * (gogo ? 0.075 : 0.03)
      const cheerSize = charSize * 0.92
      if (gogo) {
        const cg = ctx.createRadialGradient(cheerX, drumBottom - cheerSize * 0.45, 10, cheerX, drumBottom - cheerSize * 0.45, cheerSize * 0.7)
        cg.addColorStop(0, `rgba(255, 130, 190, ${0.18 + beatPulse * 0.12})`)
        cg.addColorStop(1, 'rgba(255, 130, 190, 0)')
        ctx.fillStyle = cg
        ctx.beginPath()
        ctx.arc(cheerX, drumBottom - cheerSize * 0.45, cheerSize * 0.7, 0, TAU)
        ctx.fill()
      }
      drawContainedChar(ASSETS.cheer, cheerX, drumBottom - cHop, cheerSize, 1 + cheerHop * 0.04, 1 - cheerHop * 0.03, cRot)

      // Dynamic micro-expression bubble using original cherry-q.webp 3x2 sheet!
      if (ASSETS.buddySheet && ASSETS.buddySheet.complete && ASSETS.buddySheet.naturalWidth && !m.isCompact) {
        const frame = pickBuddyFrame(state || { soul: 0, combo: 0, gogo: false, lastMissMs: -9999 }, songMs, phase)
        const col = frame % 3
        const row = Math.floor(frame / 3)
        const sw = ASSETS.buddySheet.naturalWidth / 3
        const sh = ASSETS.buddySheet.naturalHeight / 2
        const br = 30
        const bx = cheerX + cheerSize * 0.36
        const by = Math.max(stageTop + br + 6, drumBottom - cheerSize * 0.86)
        ctx.save()
        ctx.beginPath(); ctx.arc(bx, by, br + 3, 0, TAU)
        ctx.fillStyle = '#fffaf0'; ctx.fill()
        ctx.strokeStyle = gogo ? '#ffd257' : (song && song.accent) || '#ff88a8'
        ctx.lineWidth = 3; ctx.stroke()
        ctx.beginPath(); ctx.arc(bx, by, br, 0, TAU); ctx.clip()
        ctx.fillStyle = '#ffeef2'; ctx.fillRect(bx - br, by - br, br * 2, br * 2)
        ctx.drawImage(ASSETS.buddySheet, col * sw, row * sh, sw, sh, bx - br, by - br, br * 2, br * 2)
        ctx.restore()
      }

      // 3. Note Track Lane (high-contrast dark glass rail)
      const laneGrad = ctx.createLinearGradient(0, laneTop, 0, laneTop + m.laneH)
      laneGrad.addColorStop(0, 'rgba(18, 20, 38, 0.86)')
      laneGrad.addColorStop(0.5, gogo ? 'rgba(42, 24, 38, 0.90)' : 'rgba(22, 25, 44, 0.90)')
      laneGrad.addColorStop(1, 'rgba(14, 16, 30, 0.92)')
      ctx.fillStyle = laneGrad
      ctx.fillRect(0, laneTop, W, m.laneH)

      // Top & bottom glossy rail borders
      ctx.fillStyle = gogo ? '#ffce54' : 'rgba(255, 245, 224, 0.78)'
      ctx.fillRect(0, laneTop, W, 3)
      ctx.fillRect(0, laneTop + m.laneH - 3, W, 3)
      ctx.fillStyle = gogo ? 'rgba(255, 118, 72, 0.55)' : (song ? song.accent + '66' : 'rgba(255,255,255,0.22)')
      ctx.fillRect(0, laneTop + 3, W, 3)
      ctx.fillRect(0, laneTop + m.laneH - 6, W, 3)

      // Track-wide hit glow
      if (hitFlashDon > 0.02 || hitFlashKa > 0.02) {
        const fg = ctx.createLinearGradient(m.hitX - 60, 0, W * 0.65, 0)
        const c = hitFlashDon >= hitFlashKa ? `rgba(255, 92, 102, ${hitFlashDon * 0.34})` : `rgba(80, 214, 255, ${hitFlashKa * 0.34})`
        fg.addColorStop(0, c)
        fg.addColorStop(1, 'rgba(255,255,255,0)')
        ctx.fillStyle = fg
        ctx.fillRect(0, laneTop + 6, W, m.laneH - 12)
      }

      // Measure lines synced to song barTimesMs
      const trackSpan = W - m.hitX + 40
      const msToX = tMs => m.hitX + ((tMs - songMs) / m.scrollMs) * trackSpan
      if (song && song.barTimesMs) {
        ctx.strokeStyle = gogo ? 'rgba(255, 224, 130, 0.35)' : 'rgba(255, 255, 255, 0.22)'
        ctx.lineWidth = 2
        for (const bt of song.barTimesMs) {
          const x = msToX(bt)
          if (x < m.hitX - 24 || x > W + 10) continue
          ctx.beginPath()
          ctx.moveTo(x, laneTop + 8)
          ctx.lineTo(x, laneTop + m.laneH - 8)
          ctx.stroke()
        }
      }

      // Go-Go Time ribbon inside track
      if (song && song.gogoRanges) {
        for (const [ga, gb] of song.gogoRanges) {
          const x1 = Math.max(0, msToX(ga))
          const x2 = Math.min(W, msToX(gb))
          if (x2 <= 0 || x1 >= W) continue
          ctx.fillStyle = 'rgba(255, 198, 66, 0.12)'
          ctx.fillRect(x1, laneTop + 6, x2 - x1, m.laneH - 12)
        }
      }

      // Target hit receptor circle
      const targetScale = 1 + hitBounce * 0.11
      ctx.save()
      ctx.translate(m.hitX, m.laneY)
      ctx.scale(targetScale, targetScale)
      circle(ctx, 0, 0, m.noteR * 1.18, 'rgba(255, 255, 255, 0.1)', 'rgba(255, 248, 228, 0.6)', 2.5)
      circle(ctx, 0, 0, m.noteR * 0.98, 'rgba(16, 18, 34, 0.72)', gogo ? '#ffce54' : 'rgba(255,255,255,0.85)', 3.5)
      if (hitFlashDon > 0.05) circle(ctx, 0, 0, m.noteR * 0.95, `rgba(255, 72, 92, ${hitFlashDon * 0.62})`)
      if (hitFlashKa > 0.05) circle(ctx, 0, 0, m.noteR * 0.95, `rgba(56, 198, 255, ${hitFlashKa * 0.62})`)
      ctx.restore()

      // Hit ripples
      for (const r of ripples) {
        const p = 1 - r.life / r.maxLife
        const rad = r.r + (r.maxR - r.r) * p
        ctx.save()
        ctx.globalAlpha = 1 - p
        circle(ctx, r.x, r.y, rad, null, r.color, 5 * (1 - p * 0.6))
        ctx.restore()
      }

      // 4. Draw Notes (rolls first so heads & singles sit crisply on top)
      if (state && state.notes) {
        // Golden rolls
        for (const note of state.notes) {
          if (note.type !== 'roll') continue
          const x1 = msToX(note.time)
          const x2 = msToX(note.endTime)
          if (x2 < m.hitX - 60 || x1 > W + 60) continue
          const ry = m.laneY
          const rr = m.noteR * 0.88
          const barL = Math.max(-20, x1)
          const barR = Math.min(W + 40, x2)
          if (barR > barL) {
            const bg = ctx.createLinearGradient(0, ry - rr, 0, ry + rr)
            bg.addColorStop(0, '#fff29c')
            bg.addColorStop(0.5, '#ffb703')
            bg.addColorStop(1, '#d96b00')
            ctx.save()
            roundRectPath(ctx, barL, ry - rr * 0.72, barR - barL, rr * 1.44, rr * 0.72)
            ctx.fillStyle = bg; ctx.fill()
            ctx.strokeStyle = '#fff9de'; ctx.lineWidth = 3; ctx.stroke()
            ctx.restore()
          }
          // Roll end cap
          if (x2 > -40 && x2 < W + 40) {
            circle(ctx, x2, ry, rr * 0.62, '#ffd140', '#fff7d4', 3)
          }
          // Roll head bun
          if (x1 > -60 && x1 < W + 60) {
            const sprite = bunSprites.roll.smile
            const size = rr * 2.55
            ctx.drawImage(sprite, x1 - size / 2, ry - size / 2, size, size)
          }
          // Live roll counter label
          if (note.rollHits > 0 && x1 < m.hitX + 40 && x2 > m.hitX - 40) {
            ctx.save()
            ctx.font = '900 22px "Segoe UI", system-ui, sans-serif'
            ctx.textAlign = 'center'
            ctx.strokeStyle = '#2e1600'; ctx.lineWidth = 5
            ctx.strokeText(`${note.rollHits} 连打!`, m.hitX, laneTop - 12)
            ctx.fillStyle = '#ffe55c'
            ctx.fillText(`${note.rollHits} 连打!`, m.hitX, laneTop - 12)
            ctx.restore()
          }
        }

        // Single buns (drawn right-to-left so earlier notes render in front)
        for (let i = state.notes.length - 1; i >= 0; i--) {
          const note = state.notes[i]
          if (note.type === 'roll' || note.hit) continue
          const x = msToX(note.time)
          if (x < -80 || x > W + 80) continue
          const isDon = note.type === 'don' || note.type === 'bigDon'
          const isBigNote = note.type === 'bigDon' || note.type === 'bigKa'
          const r = m.noteR * (isBigNote ? 1.24 : 0.96)
          const size = r * 2.58
          const wobble = reducedMotion ? 0 : Math.sin(songMs * 0.011 + note.id) * 2.4
          const sprite = bunSprites[isDon ? 'don' : 'ka'][gogo ? 'happy' : 'smile']

          ctx.save()
          if (note.missed) ctx.globalAlpha = 0.35
          if (isBigNote) {
            circle(ctx, x, m.laneY + wobble, r * 1.15, isDon ? 'rgba(255, 110, 120, 0.28)' : 'rgba(90, 224, 255, 0.28)')
          }
          ctx.drawImage(sprite, x - size / 2, m.laneY - size / 2 + wobble, size, size)
          ctx.restore()
        }
      }

      // 5. Flying hit buns arcing up into the soul gauge!
      for (const f of flyers) {
        const u = f.t
        const x = (1 - u) * (1 - u) * f.sx + 2 * (1 - u) * u * f.cx + u * u * f.ex
        const y = (1 - u) * (1 - u) * f.sy + 2 * (1 - u) * u * f.cy + u * u * f.ey
        const sc = (f.big ? 1.18 : 0.92) * (1 - u * 0.42)
        const sprite = bunSprites[f.kind].happy
        const size = m.noteR * 2.3 * sc
        ctx.save()
        ctx.translate(x, y)
        ctx.rotate(u * 2.4)
        ctx.globalAlpha = 1 - u * 0.35
        ctx.drawImage(sprite, -size / 2, -size / 2, size, size)
        ctx.restore()
      }

      // 6. Particles
      for (const p of particles) {
        ctx.save()
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife)
        circle(ctx, p.x, p.y, p.r, p.color)
        ctx.restore()
      }

      // 7. Judgment floating texts
      for (const tx of popTexts) {
        const a = clamp(tx.life / tx.maxLife, 0, 1)
        ctx.save()
        ctx.globalAlpha = a
        ctx.font = `${tx.big ? 900 : 800} ${tx.big ? 28 : 23}px "Segoe UI", "Microsoft YaHei", sans-serif`
        ctx.textAlign = 'center'
        ctx.lineWidth = 6
        ctx.strokeStyle = 'rgba(20, 12, 28, 0.9)'
        ctx.strokeText(tx.text, tx.x, tx.y)
        ctx.fillStyle = tx.col
        ctx.fillText(tx.text, tx.x, tx.y)
        ctx.restore()
      }

      // 8. Combo badge on left side above hit circle
      if (state && state.combo >= 3) {
        const cx = m.hitX
        const cy = laneTop - (m.isCompact ? 34 : 44)
        const s = 1 + comboPop * 0.16
        ctx.save()
        ctx.translate(cx, cy)
        ctx.scale(s, s)
        ctx.textAlign = 'center'
        ctx.font = '900 38px "Segoe UI", system-ui, sans-serif'
        ctx.lineWidth = 8
        ctx.strokeStyle = '#24132b'
        ctx.strokeText(String(state.combo), 0, 0)
        ctx.fillStyle = gogo ? '#ffe65b' : '#fff8e8'
        ctx.fillText(String(state.combo), 0, 0)
        ctx.font = '800 12px "Segoe UI", "Microsoft YaHei", sans-serif'
        ctx.lineWidth = 4
        ctx.strokeText('COMBO', 0, 15)
        ctx.fillStyle = gogo ? '#ffbc42' : '#ffcfdf'
        ctx.fillText('COMBO', 0, 15)
        ctx.restore()
      }

      // Go-Go Time floating banner badge
      if (gogo) {
        ctx.save()
        const gx = W / 2
        const gy = laneTop - (m.isCompact ? 22 : 28)
        ctx.font = '900 18px "Segoe UI", system-ui, sans-serif'
        ctx.textAlign = 'center'
        ctx.lineWidth = 5
        ctx.strokeStyle = '#3d1500'
        ctx.strokeText('✨ GO-GO TIME · 1.2× ✨', gx, gy)
        ctx.fillStyle = '#ffe66d'
        ctx.fillText('✨ GO-GO TIME · 1.2× ✨', gx, gy)
        ctx.restore()
      }

      ctx.restore()
    }

    resize()
    return {
      resize,
      draw,
      triggerHitVisual,
      setReducedMotion: v => { reducedMotion = Boolean(v) }
    }
  }

  window.BunsArt = { createStage, bunSprites }
})()
