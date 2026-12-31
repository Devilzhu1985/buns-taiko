'use strict'
;(() => {
  const SAVE_KEY = 'bunstaiko-save-1'
  const { SONGS, DIFFS, getSong } = window.BunsSongs
  const { createSession, isBig } = window.BunsEngine
  const Audio = window.BunsAudio

  const $ = id => document.getElementById(id)

  const menuScreen = $('menu-screen')
  const menuBg = $('menu-bg')
  const songGrid = $('song-grid')
  const diffGroup = $('diff-group')
  const btnAuto = $('btn-auto')
  const btnShare = $('btn-share')
  const btnAndroid = $('btn-android')
  const btnSettings = $('btn-settings')
  const btnPlay = $('btn-play')
  const speedSelect = $('speed-select')
  const WEB_URL = 'https://devilzhu1985.github.io/buns-taiko/'
  const APK_URL = 'https://github.com/Devilzhu1985/buns-taiko/releases/latest/download/Buns-Taiko.apk'

  const gameScreen = $('game-screen')
  const btnPause = $('btn-pause')
  const hudTitle = $('hud-song-title')
  const hudSub = $('hud-song-sub')
  const hudSoulLabel = $('hud-soul-label')
  const hudSoulPct = $('hud-soul-pct')
  const soulPassLine = $('soul-pass-line')
  const soulFill = $('soul-fill')
  const hudScore = $('hud-score-val')
  const hudAcc = $('hud-acc-val')

  const pauseModal = $('pause-modal')
  const pauseDiffGroup = $('pause-diff-group')
  const settingsModal = $('settings-modal')
  const shareModal = $('share-modal')
  const resultModal = $('result-modal')

  const stage = window.BunsArt.createStage($('stage'))

  const defaultSave = {
    selectedSong: SONGS[0].id,
    selectedDiff: 'easy',
    judgeMode: 'relaxed',
    autoPlay: false,
    bgmVol: 78,
    sfxVol: 92,
    offsetMs: 0,
    reducedMotion: false,
    records: {}
  }

  function loadSave() {
    try {
      const raw = localStorage.getItem(SAVE_KEY)
      if (!raw) return { ...defaultSave, records: {} }
      const parsed = JSON.parse(raw)
      return { ...defaultSave, ...parsed, records: parsed.records || {} }
    } catch {
      return { ...defaultSave, records: {} }
    }
  }

  function persist() {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)) } catch {}
  }

  const save = loadSave()
  Audio.setVolumes(save.bgmVol / 100, save.sfxVol / 100)
  stage.setReducedMotion(save.reducedMotion)

  let phase = 'menu' // menu | playing | paused | result
  let session = null
  let rafId = null
  let lastFrameMs = 0
  let prevGogo = false
  let prevComboMilestone = 0

  function recKey(songId, diffId) {
    return `${songId}:${diffId}`
  }

  function renderMenu() {
    const activeSong = getSong(save.selectedSong)
    menuBg.style.backgroundImage = `url("${activeSong.bg}")`

    btnAuto.textContent = `自动观摩：${save.autoPlay ? '开' : '关'}`
    btnAuto.classList.toggle('active', save.autoPlay)
    btnAndroid.textContent = window.androidVersion ? `检查更新 v${window.androidVersion}` : '下载安卓版'
    btnPlay.textContent = `▶ 开始敲鼓 · ${activeSong.title}`

    songGrid.innerHTML = ''
    for (const s of SONGS) {
      const rec = save.records[recKey(s.id, save.selectedDiff)]
      const isSelected = s.id === save.selectedSong
      const card = document.createElement('button')
      card.type = 'button'
      card.className = `song-card${isSelected ? ' selected' : ''}`
      card.style.setProperty('--card-accent', s.accent)
      card.innerHTML = `
        <img class="song-thumb" src="${s.bg}" alt="${s.subtitle}">
        <span class="song-badge">${s.bpm} BPM</span>
        ${rec ? `<span class="song-grade-pill">${rec.grade}${rec.fullCombo ? ' ★' : ''}</span>` : ''}
        ${isSelected ? `<span class="song-selected-tag">已选</span>` : ''}
        <div class="song-body">
          <div class="song-title">${s.title}</div>
          <div class="song-sub">${s.subtitle} · ${s.genre}</div>
          <div class="song-meta">
            <span>${'★'.repeat(s.difficultyStars[save.selectedDiff] || 2)}</span>
            <span>${rec ? `最高 ${rec.score.toLocaleString()}` : '未挑战'}</span>
          </div>
        </div>
      `
      card.addEventListener('click', () => {
        Audio.unlock()
        Audio.playCue('select')
        save.selectedSong = s.id
        persist()
        renderMenu()
      })
      songGrid.appendChild(card)
    }

    diffGroup.innerHTML = ''
    for (const d of DIFFS) {
      const btn = document.createElement('button')
      btn.type = 'button'
      btn.className = `diff-btn ${d.id}${save.selectedDiff === d.id ? ' active' : ''}`
      btn.innerHTML = `<span>${d.label} · ${d.name}</span><small>${activeSong.charts[d.id].length} 音符</small>`
      btn.addEventListener('click', () => {
        Audio.unlock()
        Audio.playCue('select')
        save.selectedDiff = d.id
        persist()
        renderMenu()
      })
      diffGroup.appendChild(btn)
    }
  }

  function updateHUD() {
    if (!session) return
    const st = session.state
    const done = st.great + st.good + st.miss
    const acc = done > 0 ? ((st.great + st.good * 0.5) / done) * 100 : 100
    hudScore.textContent = st.score.toLocaleString()
    hudAcc.textContent = `${acc.toFixed(1)}%`
    const soulPct = Math.round(st.soul)
    const pass = st.soulPass || 70
    hudSoulPct.textContent = `${soulPct}%`
    hudSoulLabel.textContent = `魂槽 · ${pass}% 及格`
    soulPassLine.style.left = `${pass}%`
    soulFill.style.width = `${Math.min(100, st.soul)}%`
    soulFill.classList.toggle('cleared', st.soul >= pass)
  }

  function handleJudgmentEvent(ev, colorHint) {
    if (!ev) return
    if (ev.kind === 'bigBonus') {
      stage.triggerHitVisual(ev.color || colorHint, 'bigBonus', true)
      Audio.playHit(ev.color === 'ka' ? 'bigKa' : 'bigDon')
      return
    }
    if (ev.kind === 'roll') {
      stage.triggerHitVisual(ev.color || colorHint, 'roll', false)
      return
    }
    if (ev.kind === 'great' || ev.kind === 'good') {
      const big = ev.note && isBig(ev.note.type)
      const col = colorHint || (ev.note && window.BunsEngine.noteColor(ev.note.type)) || 'don'
      stage.triggerHitVisual(col, ev.kind, big)
      if (save.autoPlay) Audio.playHit(big ? (col === 'ka' ? 'bigKa' : 'bigDon') : col)
      const milestone = Math.floor(ev.combo / 25)
      if (milestone > prevComboMilestone && ev.combo >= 25) {
        prevComboMilestone = milestone
        Audio.playCue('combo')
      }
      return
    }
    if (ev.kind === 'miss') {
      stage.triggerHitVisual(colorHint || 'don', 'miss', false)
      prevComboMilestone = 0
    }
  }

  function performStrike(color, side) {
    if (phase !== 'playing' || !session) return
    Audio.unlock()
    const pad = document.querySelector(`.pad-btn[data-color="${color}"][data-side="${side}"]`)
    if (pad) {
      pad.classList.add('pressed')
      setTimeout(() => pad.classList.remove('pressed'), 85)
    }

    const songMs = Audio.getSongTimeMs()
    const ev = session.hit(color, songMs)
    const isBigHit = ev && ev.note && isBig(ev.note.type)
    if (ev && ev.kind === 'roll') Audio.playHit('roll')
    else if (isBigHit) Audio.playHit(color === 'ka' ? 'bigKa' : 'bigDon')
    else Audio.playHit(color)

    try { if (navigator.vibrate) navigator.vibrate(10) } catch {}
    handleJudgmentEvent(ev, color)
    updateHUD()
  }

  function finishSong() {
    phase = 'result'
    Audio.stopSong()
    const sum = session.getSummary()
    Audio.playCue(sum.passed ? 'clear' : 'fail')

    // Save record only when not in auto-play mode
    let isNew = false
    if (!save.autoPlay) {
      const key = recKey(sum.songId, sum.diffId)
      const prev = save.records[key]
      if (!prev || sum.score > prev.score) {
        isNew = true
        save.records[key] = {
          score: sum.score,
          grade: sum.grade,
          accuracy: sum.accuracy,
          maxCombo: sum.maxCombo,
          fullCombo: sum.fullCombo,
          allGreat: sum.allGreat
        }
        persist()
      }
    }

    $('res-title').textContent = save.autoPlay
      ? '观摩演奏结束'
      : sum.passed
      ? isNew ? '🎉 新纪录！演出成功' : '演出成功！'
      : '差一点点，再来一次！'
    $('res-grade').textContent = sum.grade
    $('res-score').textContent = sum.score.toLocaleString()
    $('res-acc').textContent = `${sum.accuracy.toFixed(1)}%`
    $('res-judges').textContent = `${sum.great} / ${sum.good} / ${sum.miss}`
    $('res-combo').textContent = sum.maxCombo
    $('res-soul').textContent = `${sum.soul.toFixed(1)}%`
    $('res-roll').textContent = sum.rollHits

    const crown = $('res-crown')
    if (sum.allGreat) {
      crown.textContent = '全良 AP 👑'
      crown.classList.remove('hidden')
    } else if (sum.fullCombo) {
      crown.textContent = '全连 FC ★'
      crown.classList.remove('hidden')
    } else {
      crown.classList.add('hidden')
    }

    // Buddy expression on result card: cheer (1,1) on pass, cry (2,1) on fail
    const buddy = $('res-buddy')
    buddy.style.backgroundImage = 'url("./assets/cherry-q.webp")'
    buddy.style.backgroundPosition = sum.passed ? '50% 100%' : '100% 100%'

    resultModal.classList.remove('hidden')
  }

  function loop(now) {
    if (phase !== 'playing') return
    const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameMs) / 1000))
    lastFrameMs = now

    const songMs = Audio.getSongTimeMs()
    const events = session.update(songMs)
    if (session.state.gogo && !prevGogo) Audio.playCue('gogo')
    prevGogo = session.state.gogo

    for (const ev of events) {
      handleJudgmentEvent(ev, ev.color)
      if (save.autoPlay && ev.kind === 'roll') Audio.playHit('roll')
    }
    updateHUD()
    stage.draw(session.state.song, session.state, songMs, dt, 'playing')

    if (session.state.finished) {
      finishSong()
      return
    }
    rafId = requestAnimationFrame(loop)
  }

  function startGame() {
    Audio.unlock()
    const song = getSong(save.selectedSong)
    const speed = Number(speedSelect.value) || 1.0
    session = createSession(song, save.selectedDiff, {
      offsetMs: save.offsetMs,
      autoPlay: save.autoPlay,
      judgeMode: save.judgeMode
    })
    prevGogo = false
    prevComboMilestone = 0

    const diffLabel = DIFFS.find(d => d.id === save.selectedDiff).label
    hudTitle.innerHTML = `${song.title}${save.autoPlay ? '<span class="auto-pill">自动观摩</span>' : ''}`
    hudSub.textContent = `${diffLabel} · ${song.bpm} BPM${speed < 1 ? ` · ${speed}×` : ''}`

    menuScreen.classList.add('hidden')
    pauseModal.classList.add('hidden')
    resultModal.classList.add('hidden')
    gameScreen.classList.remove('hidden')
    stage.resize()
    updateHUD()

    phase = 'playing'
    // Start synchronously inside user gesture so iOS Safari / WeChat / WebView unlock cleanly
    Audio.startSong(song, { speed })
    lastFrameMs = performance.now()
    if (rafId) cancelAnimationFrame(rafId)
    rafId = requestAnimationFrame(now => {
      stage.resize()
      loop(now)
    })
  }

  function renderPauseDiffs() {
    if (!pauseDiffGroup) return
    const song = getSong(save.selectedSong)
    pauseDiffGroup.innerHTML = ''
    for (const d of DIFFS) {
      const btn = document.createElement('button')
      btn.type = 'button'
      btn.className = `diff-btn ${d.id}${save.selectedDiff === d.id ? ' active' : ''}`
      btn.innerHTML = `<span>${d.label} · ${d.name}</span><small>${song.charts[d.id].length} 音符</small>`
      btn.addEventListener('click', () => {
        Audio.unlock()
        Audio.playCue('select')
        save.selectedDiff = d.id
        persist()
        startGame()
      })
      pauseDiffGroup.appendChild(btn)
    }
  }

  function pauseGame() {
    if (phase !== 'playing') return
    phase = 'paused'
    if (rafId) { cancelAnimationFrame(rafId); rafId = null }
    Audio.pauseSong()
    renderPauseDiffs()
    pauseModal.classList.remove('hidden')
  }

  function resumeGame() {
    if (phase !== 'paused') return
    pauseModal.classList.add('hidden')
    phase = 'playing'
    Audio.resumeSong()
    lastFrameMs = performance.now()
    rafId = requestAnimationFrame(loop)
  }

  function backToMenu() {
    if (rafId) { cancelAnimationFrame(rafId); rafId = null }
    Audio.stopSong()
    phase = 'menu'
    pauseModal.classList.add('hidden')
    resultModal.classList.add('hidden')
    gameScreen.classList.add('hidden')
    menuScreen.classList.remove('hidden')
    renderMenu()
  }

  // Controls binding
  btnShare.addEventListener('click', () => {
    Audio.unlock()
    if (window.androidVersion) {
      location.href = 'bunstaiko://share-qr'
      return
    }
    shareModal.classList.remove('hidden')
  })
  btnAndroid.addEventListener('click', () => {
    Audio.unlock()
    if (window.androidVersion) location.href = 'bunstaiko://check'
    else window.open(APK_URL, '_blank', 'noopener')
  })
  $('btn-close-share').addEventListener('click', () => shareModal.classList.add('hidden'))
  $('btn-share-apk').addEventListener('click', () => {
    if (window.androidVersion) location.href = 'bunstaiko://check'
    else window.open(APK_URL, '_blank', 'noopener')
  })
  $('btn-copy-link').addEventListener('click', () => {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(WEB_URL).then(() => {
        $('btn-copy-link').textContent = '已复制!'
        setTimeout(() => { $('btn-copy-link').textContent = '复制链接' }, 1400)
      }).catch(() => {})
    }
  })

  btnAuto.addEventListener('click', () => {
    Audio.unlock()
    Audio.playCue('select')
    save.autoPlay = !save.autoPlay
    persist()
    renderMenu()
  })

  btnPlay.addEventListener('click', startGame)
  btnPause.addEventListener('click', pauseGame)
  $('btn-resume').addEventListener('click', resumeGame)
  $('btn-restart').addEventListener('click', startGame)
  $('btn-back-menu').addEventListener('click', backToMenu)
  $('btn-res-retry').addEventListener('click', startGame)
  $('btn-res-menu').addEventListener('click', backToMenu)

  // Settings modal
  const optBgm = $('opt-bgm'), optSfx = $('opt-sfx'), optJudge = $('opt-judge'), optOffset = $('opt-offset'), optReduced = $('opt-reduced')
  function syncSettingsUI() {
    optBgm.value = save.bgmVol; $('opt-bgm-val').textContent = `${save.bgmVol}%`
    optSfx.value = save.sfxVol; $('opt-sfx-val').textContent = `${save.sfxVol}%`
    optJudge.value = save.judgeMode || 'relaxed'
    optOffset.value = save.offsetMs; $('opt-offset-val').textContent = `${save.offsetMs} ms`
    optReduced.checked = Boolean(save.reducedMotion)
  }
  btnSettings.addEventListener('click', () => {
    Audio.unlock()
    syncSettingsUI()
    settingsModal.classList.remove('hidden')
  })
  $('btn-close-settings').addEventListener('click', () => {
    settingsModal.classList.add('hidden')
    persist()
  })
  optBgm.addEventListener('input', () => {
    save.bgmVol = Number(optBgm.value)
    $('opt-bgm-val').textContent = `${save.bgmVol}%`
    Audio.setVolumes(save.bgmVol / 100, null)
  })
  optSfx.addEventListener('input', () => {
    save.sfxVol = Number(optSfx.value)
    $('opt-sfx-val').textContent = `${save.sfxVol}%`
    Audio.setVolumes(null, save.sfxVol / 100)
  })
  optJudge.addEventListener('change', () => {
    save.judgeMode = optJudge.value === 'arcade' ? 'arcade' : 'relaxed'
    persist()
  })
  optOffset.addEventListener('input', () => {
    save.offsetMs = Number(optOffset.value)
    $('opt-offset-val').textContent = `${save.offsetMs} ms`
  })
  optReduced.addEventListener('change', () => {
    save.reducedMotion = optReduced.checked
    stage.setReducedMotion(save.reducedMotion)
  })

  // Multi-touch zero-latency drum pads (pointerdown + touchstart fallback for older WebViews)
  document.querySelectorAll('.pad-btn').forEach(btn => {
    if (window.PointerEvent) {
      btn.addEventListener('pointerdown', e => {
        e.preventDefault()
        Audio.unlock()
        performStrike(btn.dataset.color, btn.dataset.side)
      })
    } else {
      btn.addEventListener('touchstart', e => {
        e.preventDefault()
        Audio.unlock()
        performStrike(btn.dataset.color, btn.dataset.side)
      }, { passive: false })
      btn.addEventListener('mousedown', e => {
        e.preventDefault()
        Audio.unlock()
        performStrike(btn.dataset.color, btn.dataset.side)
      })
    }
  })

  // Keyboard support: D/K = ka, F/J = don, Esc = pause
  window.addEventListener('keydown', e => {
    if (e.repeat) return
    const k = e.key.toLowerCase()
    if (k === 'escape') {
      if (phase === 'playing') pauseGame()
      else if (phase === 'paused') resumeGame()
      else if (!settingsModal.classList.contains('hidden')) settingsModal.classList.add('hidden')
      else if (!shareModal.classList.contains('hidden')) shareModal.classList.add('hidden')
      return
    }
    if (phase !== 'playing') return
    if (k === 'd' || k === 'arrowleft') { e.preventDefault(); performStrike('ka', 'L') }
    else if (k === 'f' || k === 'arrowdown') { e.preventDefault(); performStrike('don', 'L') }
    else if (k === 'j' || k === 'arrowup') { e.preventDefault(); performStrike('don', 'R') }
    else if (k === 'k' || k === 'arrowright') { e.preventDefault(); performStrike('ka', 'R') }
  })

  window.addEventListener('resize', () => {
    if (phase === 'playing' || phase === 'paused') stage.resize()
  })
  window.addEventListener('orientationchange', () => {
    setTimeout(() => {
      if (phase === 'playing' || phase === 'paused') stage.resize()
    }, 120)
  })
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && phase === 'playing') pauseGame()
  })

  // Callback invoked by Android WebView after injecting window.androidVersion
  window.onAndroidReady = () => {
    if (phase === 'menu') renderMenu()
  }

  // Register SW safely only over http/https (never throws on file://)
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('./sw.js').catch(() => {})
  }

  renderMenu()
})()
