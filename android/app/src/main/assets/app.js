'use strict'
;(() => {
  const SAVE_KEY = 'bunstaiko-save-1'
  const { SONGS: originals, DIFFS } = window.BunsSongs
  let SONGS=originals, localSongs=null
  const getSong=id=>SONGS.find(s=>s.id===id)||SONGS[0]
  const { createSession, isBig } = window.BunsEngine
  const Audio = window.BunsAudio

  const $ = id => document.getElementById(id)

  const menuScreen = $('menu-screen')
  const songGrid = $('song-grid')
  const diffGroup = $('diff-group')
  const btnAuto = $('btn-auto')
  const listenBtn=$('btn-listen')
  const btnSettings = $('btn-settings')
  const btnPlay = $('btn-play')
  const speedSelect = $('speed-select')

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
  const listenModal=$('listen-modal')
  const resultModal = $('result-modal')

  const stage = window.BunsArt.createStage($('stage'))

  const defaultSave = {
    selectedSong: 'odaiko',
    selectedDiff: 'easy',
    judgeMode: 'relaxed',
    autoPlay: false,
    mix: 'auto',haptic:true,
    bgmVol: 78,
    sfxVol: 92,
    offsetMs: 0,
    reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
    records: {}
  }

  function loadSave() {
    try {
      const raw = localStorage.getItem(SAVE_KEY)
      if (!raw) return { ...defaultSave, records: {} }
      const parsed = JSON.parse(raw)
      return { ...defaultSave, ...parsed, autoPlay:false, records: parsed.records || {} }
    } catch {
      return { ...defaultSave, records: {} }
    }
  }

  function persist() {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify({...save,autoPlay:false})) } catch {}
  }

  const save = loadSave()
  Audio.setVolumes(save.bgmVol / 100, save.sfxVol / 100)
  stage.setReducedMotion(save.reducedMotion)
  document.body.classList.toggle('reduce',save.reducedMotion)
  let previewTimer,noticeTimer,request=0,timings=[],previewing=''
  function message(text){
    clearTimeout(noticeTimer)
    $('notice').textContent=text;$('notice').hidden=false
    noticeTimer=setTimeout(()=>$('notice').hidden=true,3500)
  }
  function stopPreview(){
    clearTimeout(previewTimer)
    previewing=''
    if(phase==='menu') Audio.stopSong()
    for(const el of songGrid.querySelectorAll('.preview.on'))el.classList.remove('on')
  }
  async function preview(s){
    const stop=previewing===s.id
    stopPreview()
    if(stop)return
    save.selectedSong=s.id;previewing=s.id
    persist();renderMenu()
    try{
      if(await Audio.startSong(s,{preview:true})) previewTimer=setTimeout(stopPreview,11100)
    }catch{if(phase==='menu'){stopPreview();message('试听加载失败，请重新打开游戏。')}}
  }
  const padTimers=new WeakMap()
  function tapPad(color,side){
    const pad=document.querySelector('.pad-btn[data-color="'+color+'"]')
    if(!pad)return
    clearTimeout(padTimers.get(pad))
    pad.classList.add('pressed')
    padTimers.set(pad,setTimeout(()=>pad.classList.remove('pressed'),color==='don'?122:74))
  }

  let phase = 'menu' // menu | playing | paused | result
  let session = null
  let rafId = null
  let lastFrameMs = 0
  let partIndex = -1
  const pinned={simple:0,ensemble:.54,grand:1}
  const mixLevel=()=>pinned[save.mix]??session.state.energy
  function updateMusic(){
    const value=mixLevel()
    session.state.arrangement=value
    session.state.adaptive=save.mix==='auto'
    Audio.setEnergy(value)
  }
  function pulse(color){
    if(!save.haptic)return
    try{
      if(window.BunsHaptic?.postMessage)window.BunsHaptic.postMessage(color)
      else if(navigator.vibrate)navigator.vibrate(color==='don'?33:8)
    }catch{}
  }

  function recKey(songId, diffId) {
    return (SONGS===originals?'':'local01:')+`${songId}:${diffId}`
  }

  function renderMenu() {
    const activeSong = getSong(save.selectedSong)
    btnAuto.classList.toggle('active', save.autoPlay)
    btnAuto.setAttribute('aria-pressed',String(save.autoPlay))
    btnPlay.textContent=save.autoPlay?'开始观摩':'开始敲鼓'
    songGrid.innerHTML=''
    for (const s of SONGS) {
      const rec=save.records[recKey(s.id,save.selectedDiff)]
      const selected=s.id===save.selectedSong
      const card=document.createElement('div')
      card.className='song-card'+(selected?' selected':'')
      const pos=s.id==='odaiko'?'center':(s.index%2?'99%':'1%')+' '+(s.index>1?'99%':'1%')
      const dur=Math.round(s.durationMs/1000)
      card.innerHTML=`<button class="song-main" aria-pressed="${selected}">
        <span class="artwork ${s.id}" style="background-position:${pos}"><b>0${s.index+1}</b></span>
        <span class="song-info"><span class="song-title">${s.title}</span>
          <span class="song-meta"><b>${s.bpm} BPM</b> · ${s.genre} · ${Math.floor(dur/60)}:${String(dur%60).padStart(2,'0')}</span>
          ${rec?'<span class="record">'+String(rec.grade).replace(/[^SABCD]/g,'')+(rec.fullCombo?' ★':'')+'<em>　最高 '+Number(rec.score).toLocaleString()+'</em></span>':''}
        </span></button><button class="preview${previewing===s.id?' on':''}" title="试听纯伴奏 / 停止" aria-label="试听纯伴奏 ${s.title}"><i></i></button>`
      card.querySelector('.song-main').onclick=()=>preview(s)
      card.querySelector('.preview').onclick=()=>preview(s)
      songGrid.appendChild(card)
    }

    diffGroup.innerHTML = ''
    for (const d of DIFFS) {
      const btn = document.createElement('button')
      btn.type = 'button'
      btn.className = `diff-btn ${d.id}${save.selectedDiff === d.id ? ' active' : ''}`
      btn.setAttribute('aria-pressed',String(save.selectedDiff===d.id))
      btn.innerHTML = `<span>${d.label} · ${d.name}</span><small>${activeSong.charts[d.id].length} 音符</small>`
      btn.addEventListener('click', () => {
        Audio.unlock()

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
    if(st.lastHUD===st.score+'-'+st.miss)return
    st.lastHUD=st.score+'-'+st.miss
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
    updateMusic()
    if (ev.kind === 'bigBonus') {
      stage.triggerHitVisual(ev.color || colorHint, 'bigBonus', true)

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
      if(!save.autoPlay)timings.push(session.state.lastJudge.deltaMs)
      if(ev.combo===10||ev.combo%25===0)stage.celebrate(ev.combo)
      return
    }
    if (ev.kind === 'miss') {
      stage.triggerHitVisual(colorHint || 'don', 'miss', false)
    }
  }

  function performStrike(color, side, stamp) {
    if (phase !== 'playing' || !session) return
    Audio.unlock()
    tapPad(color,side)
    stage.strike(side,false)
    const songMs=Audio.getSongTimeMs(stamp)
    const ev=save.autoPlay?null:session.hit(color,songMs)
    const isBigHit = ev && ev.note && isBig(ev.note.type)
    if (ev && ev.kind === 'roll') Audio.playHit(color)
    else if (isBigHit || ev?.kind==='bigBonus') Audio.playHit(color === 'ka' ? 'bigKa' : 'bigDon')
    else Audio.playHit(color)

    pulse(color)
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

    const mean=Math.round(timings.reduce((s,v)=>s+v,0)/Math.max(1,timings.length))
    const stats=session.state
    $('performance-summary').textContent=stats.adaptive?'华丽演奏 '+stats.flourish+' 拍 · 最高状态 '+Math.round(stats.peakEnergy*100)+'%':'固定编曲 · '+$('opt-mix').selectedOptions[0].text.split(' · ').pop()
    $('timing-summary').textContent=timings.length?'命中平均偏差 · '+(mean===0?'正拍':(mean>0?'慢 ':'快 ')+Math.abs(mean)+' ms'):''
    resultModal.classList.remove('hidden')
  }

  function loop(now) {
    if (phase !== 'playing') return
    const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameMs) / 1000))
    lastFrameMs = now

    const songMs = Audio.getSongTimeMs()
    const events = session.update(songMs)
    const sections=session.state.song.sections
    while(partIndex+1<sections.length&&songMs>=sections[partIndex+1].time){
      const part=sections[++partIndex]
      session.state.part=part.name
      session.state.partStart=part.time
      session.state.partEnd=sections[partIndex+1]?.time||session.state.song.durationMs
      if(session.state.gogo)stage.celebrate(part.label)
    }

    for (const ev of events) {
      if(save.autoPlay){
        const col=ev.color||window.BunsEngine.noteColor(ev.note.type)
        const side=(session.state.combo+session.state.rollHits)%2?'L':'R'
        tapPad(col,side)
        stage.strike(side,isBig(ev.note.type))
      }
      handleJudgmentEvent(ev, ev.color)

    }
    updateHUD()
    $('progress').style.transform='scaleX('+Math.max(0,songMs/session.state.song.durationMs)+')'
    stage.draw(session.state.song, session.state, songMs, dt, 'playing')

    if (session.state.finished) {
      const result=session.getSummary()
      if(save.reducedMotion){finishSong();return}
      phase='finale'
      const endAt=now+1050
      if(result.passed)stage.celebrate(result.fullCombo?'全连':'过关')
      else stage.triggerHitVisual('don','miss')
      function finale(frame){
        const elapsed=Math.min(.05,(frame-lastFrameMs)/1000)
        stage.draw(session.state.song,session.state,songMs,elapsed)
        lastFrameMs=frame
        if(frame<endAt)rafId=requestAnimationFrame(finale)
        else finishSong()
      }
      rafId=requestAnimationFrame(finale)
      return
    }
    rafId = requestAnimationFrame(loop)
  }

  async function startGame() {
    if(phase==='loading')return
    stopPreview()
    const id=++request
    if(rafId)cancelAnimationFrame(rafId)
    phase='loading'
    menuScreen.inert=true
    pauseModal.inert=true
    resultModal.inert=true
    btnPlay.textContent='乐队准备中…'
    btnPlay.disabled=true
    $('notice').hidden=true
    timings=[]
    const song = getSong(save.selectedSong)
    const speed = Number(speedSelect.value) || 1.0
    session = createSession(song, save.selectedDiff, {
      offsetMs: save.autoPlay?0:save.offsetMs*speed,
      autoPlay: save.autoPlay,
      judgeMode: save.judgeMode
    })
    try{
      const started=await Audio.startSong(song,{speed,chart:save.autoPlay?song.charts[save.selectedDiff]:null})
      if(!started||id!==request)return
    }catch{
      if(id===request){backToMenu();message('音乐未就绪，请再点一次开始。')}
      return
    }finally{
      btnPlay.disabled=false
      menuScreen.inert=pauseModal.inert=resultModal.inert=false
    }
    if(document.hidden){backToMenu();return}
    stage.reset()
    partIndex = -1
    updateMusic()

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
    request++
    if (rafId) { cancelAnimationFrame(rafId); rafId = null }
    Audio.stopSong()
    phase = 'menu'
    pauseModal.classList.add('hidden')
    resultModal.classList.add('hidden')
    gameScreen.classList.add('hidden')
    menuScreen.classList.remove('hidden')
    renderMenu()
  }

  // Hand off to the installed app for sharing and signed updates.
  function nativeAction(action) {
    stopPreview()
    location.href = 'bunstaiko://' + action
  }
  $('btn-share').onclick = () => nativeAction('share-qr')
  $('btn-android').onclick = () => nativeAction('check')

  const library=$('library-modal'), importBtn=$('import-pack')
  function selectLibrary(local){
    const wasLocal=SONGS!==originals
    if(wasLocal!==local){
      save[wasLocal?'localSelection':'originalSelection']=save.selectedSong
      SONGS=local?localSongs:originals
      save.selectedSong=getSong(save[local?'localSelection':'originalSelection']||(local?'matsuri':'odaiko')).id
    }
    save.localLibrary=local
    $('btn-library').classList.toggle('local',local)
    $('btn-library').querySelector('b').textContent=local?'本地':'曲库'
    $('use-original').setAttribute('aria-pressed',String(!local))
    $('use-private').setAttribute('aria-pressed',String(local))
    $('use-private').disabled=!localSongs
    $('use-private').querySelector('small').textContent=localSongs?'已导入 5 首 · 15 张谱面':'待导入 · 5 首完整录音'
    importBtn.textContent=localSongs?'重新导入':'导入曲包'
    persist()
    renderMenu()
  }
  async function readPack(){
    const res=await fetch('./private/songs.json',{cache:'no-store'})
    if(!res.ok)throw new Error('pack')
    const songs=await res.json()
    if(songs!==null && (!Array.isArray(songs) || songs.length!==5 ||
      !songs.every((s,i)=>s.id===originals[i].id && s.audioUrl==='./private/0'+(i+1)+'.mp3' &&
        DIFFS.every(d=>s.charts[d.id].length))))throw new Error('index')
    return songs
  }
  function closeLibrary(){
    if(importBtn.disabled)return
    library.classList.add('hidden')
    menuScreen.inert=false
    $('btn-library').focus()
  }
  $('btn-library').onclick=()=>{
    stopPreview()
    menuScreen.inert=true
    library.classList.remove('hidden')
    $('pack-status').textContent=localSongs?'两套曲库的成绩分开保存。换曲库无需重新导入。':'请选择原始的 Buns-Taiko-Private-01.zip，保留压缩包，无需解压。'
    $('close-library').focus()
  }
  $('close-library').onclick=closeLibrary
  $('use-original').onclick=()=>{if(!importBtn.disabled){selectLibrary(false);closeLibrary()}}
  $('use-private').onclick=()=>{if(!importBtn.disabled&&localSongs){selectLibrary(true);closeLibrary()}}
  importBtn.onclick=()=>{
    importBtn.disabled=true
    $('pack-status').textContent='请选择 ZIP 文件，游戏会校验并保存到本机。'
    nativeAction('import-pack')
  }
  window.onPackResult=async status=>{
    try{
      if(status==='ok'){
        const songs=await readPack()
        if(!songs)throw new Error('missing file')
        localSongs=songs
        if(SONGS!==originals)SONGS=localSongs
        selectLibrary(true)
        importBtn.disabled=false
        closeLibrary()
        message('本地曲包已启用 · 5 首新歌，15 张谱面')
      }else{
        $('pack-status').textContent=status==='cancel'?'已取消，原有曲库保持不变。':status==='picker'?'无法打开文件选择器。':'导入失败。请检查曲包是否完整、可读取，手机空间是否充足。'
      }
    }catch{$('pack-status').textContent='读取失败，请重新导入曲包。'}
    finally{importBtn.disabled=false}
  }

  // Controls binding
  const scrub=$('scrub'), toggle=$('toggle-listen')
  let listener=null, playing=false, seeking=false, position=0, watch=0, serial=0
  const clockText=time=>Math.floor(time/60000)+':'+String(Math.floor(time/1000)%60).padStart(2,'0')
  function meter(ms){
    position=Math.max(0,ms)
    scrub.value=position
    $('elapsed').textContent=clockText(position)
    let part=listener.sections[0]
    for(const p of listener.sections)if(p.time<=position)part=p
    $('listen-section').textContent=(!save.localLibrary&&listener.id==='matsuri'?'祭典原曲':'完整录音')+'  ·  '+listener.bpm+' BPM  ·  '+part.label
    for(const b of $('chapters').children)b.classList.toggle('now',b.dataset.name===part.name)
  }
  function halt(){
    serial++;playing=false;clearInterval(watch);Audio.stopSong()
    toggle.textContent='播放'
  }
  async function playFrom(ms){
    halt();const id=serial
    meter(ms);toggle.textContent='准备中'
    try{
      if(!await Audio.startSong(listener,{preview:true,from:ms})||id!==serial)return
      playing=true;toggle.textContent='暂停'
      watch=setInterval(()=>{
        if(seeking)return
        const at=Audio.getSongTimeMs()
        if(at>=listener.durationMs){halt();meter(0)}
        else meter(at)
      },90)
    }catch{if(id===serial){halt();$('listen-section').textContent='音频加载失败，点播放重试'}}
  }
  function audition(song){
    listener=song
    save.selectedSong=song.id;persist();renderMenu()
    $('listen-song').textContent=song.title
    $('total').textContent=clockText(Math.round(song.durationMs/1000)*1000)
    $('start-listen').textContent=save.autoPlay?'开始观摩':'开始敲鼓'
    const art=document.querySelector('.selected .artwork').cloneNode(true)
    art.querySelector('b').remove()
    document.querySelector('.album').replaceChildren(art)
    scrub.max=song.durationMs
    $('chapters').replaceChildren()
    for(const part of song.sections){
      const label={peak:'首段齐奏',peak2:'再燃',break:'独奏',final:'终章'}[part.name]
      if(save.localLibrary && part.name==='break' && $('chapters').querySelector('[data-name="break"]'))continue
      if(!label)continue
      const b=document.createElement('button')
      b.dataset.name=part.name;b.textContent=save.localLibrary&&part.name==='break'?'间奏':label;b.onclick=()=>playFrom(Math.max(0,part.time-1000))
      $('chapters').appendChild(b)
    }
    seeking=false
    listenModal.classList.remove('hidden')
    playFrom(0)
  }
  function closeListen(){halt();listenModal.classList.add('hidden');listener=null}
  listenBtn.onclick=()=>{stopPreview();audition(getSong(save.selectedSong))}
  $('exit-listen').onclick=closeListen
  $('start-listen').onclick=()=>{closeListen();startGame()}
  $('prev-song').onclick=()=>audition(SONGS[(listener.index+SONGS.length-1)%SONGS.length])
  $('next-song').onclick=()=>audition(SONGS[(listener.index+1)%SONGS.length])
  toggle.onclick=()=>{if(playing)halt();else playFrom(position)}
  scrub.oninput=()=>{seeking=true;meter(+scrub.value)}
  scrub.onchange=()=>{seeking=false;if(playing)playFrom(position)}
  scrub.onpointercancel=()=>{seeking=false}
  window.onBack=()=>{
    if(!library.classList.contains('hidden')){closeLibrary();return true}
    if(listener)closeListen()
    else if(!settingsModal.classList.contains('hidden'))$('btn-close-settings').click()
    else if(phase==='playing')pauseGame()
    else if(phase==='paused')resumeGame()
    else if(phase==='result'||phase==='loading')backToMenu()
    else if(phase==='finale')return true
    else return false
    return true
  }
  btnAuto.addEventListener('click', () => {
    Audio.unlock()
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
    $('opt-mix').value=save.mix
    $('opt-haptic').checked=save.haptic
    if(!navigator.vibrate&&!window.BunsHaptic) $('haptic-state').textContent='此设备无震动接口'
    optBgm.value = save.bgmVol; $('opt-bgm-val').textContent = `${save.bgmVol}%`
    optSfx.value = save.sfxVol; $('opt-sfx-val').textContent = `${save.sfxVol}%`
    optJudge.value = save.judgeMode || 'relaxed'
    optOffset.value = save.offsetMs; $('opt-offset-val').textContent = `${save.offsetMs} ms`
    optReduced.checked = Boolean(save.reducedMotion)
  }
  btnSettings.addEventListener('click', () => {
    Audio.unlock()
    stopPreview()
    syncSettingsUI()
    settingsModal.classList.remove('hidden')
  })
  const calibrate=$('calibrate')
  let clock=null, taps=[], ticking=false, timer=0, generation=0
  function stopCalibration(){
    generation++;clearTimeout(timer);Audio.endCalibration()
    clock=null;ticking=false
    calibrate.textContent='跟拍校准'
  }
  function recordTap(stamp){
    if(!clock)return
    const ms=clock()-Math.min(85,Math.max(0,performance.now()-(stamp||performance.now()))), beat=Math.round(ms/500)
    if(beat<0||beat>15||taps.some(x=>x.beat===beat))return
    if(beat>0)taps.push({beat,delta:ms-500*beat})
    calibrate.textContent='继续跟拍 · '+taps.length+' / 8'
    if(taps.length>=8){
      const delta=taps.map(x=>x.delta).sort((a,b)=>a-b)
      save.offsetMs=Math.max(-220,Math.min(220,Math.round((delta[3]+delta[4])/10)*5))
      stopCalibration();persist();syncSettingsUI()
      calibrate.textContent='已校准 '+save.offsetMs+' ms · 重测'
    }
  }
  // Calibrate the same finger-down edge used in gameplay. Ignore its later click.
  calibrate.onpointerdown=e=>{
    delete calibrate.dataset.pressed
    if(ticking){e.preventDefault();calibrate.dataset.pressed='1';recordTap(e.timeStamp)}
  }
  calibrate.onclick=async e=>{
    if(e.detail>0&&calibrate.dataset.pressed==='1'){delete calibrate.dataset.pressed;return}
    if(ticking){recordTap();return}
    const i=++generation
    ticking=true;taps=[]
    calibrate.textContent='听木击声，跟着点这里'
    try{
      const elapsed=await Audio.calibration()
      if(i!==generation)return
      clock=elapsed;timer=setTimeout(stopCalibration,8700)
    }catch{stopCalibration();calibrate.textContent='音频未就绪 · 重试'}
  }
  $('btn-close-settings').addEventListener('click', () => {
    stopCalibration()
    settingsModal.classList.add('hidden')
    persist()
  })
  $('opt-mix').onchange=e=>{save.mix=e.target.value;persist()}
  $('opt-haptic').onchange=e=>{save.haptic=e.target.checked;if(save.haptic)pulse('don');persist()}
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
    document.body.classList.toggle('reduce',save.reducedMotion)
  })

  // Multi-touch zero-latency drum pads (pointerdown + touchstart fallback for older WebViews)
  document.querySelectorAll('.pad-btn').forEach(btn => {
    if (window.PointerEvent) {
      btn.addEventListener('pointerdown', e => {
        e.preventDefault()
        Audio.unlock()
        performStrike(btn.dataset.color, btn.dataset.side,e.timeStamp)
      })
    } else {
      btn.addEventListener('touchstart', e => {
        e.preventDefault()
        Audio.unlock()
        performStrike(btn.dataset.color, btn.dataset.side,e.timeStamp)
      }, { passive: false })
      btn.addEventListener('mousedown', e => {
        e.preventDefault()
        Audio.unlock()
        performStrike(btn.dataset.color, btn.dataset.side,e.timeStamp)
      })
    }
  })

  // Keyboard support: D/K = ka, F/J = don, Esc = pause
  window.addEventListener('keydown', e => {
    if (e.repeat) return
    const k = e.key.toLowerCase()
    if(ticking && k===' '){e.preventDefault();recordTap();return}
    if (k === 'escape') {
      if (phase === 'playing') pauseGame()
      else if (phase === 'paused') resumeGame()
      else if (!settingsModal.classList.contains('hidden')) $('btn-close-settings').click()
      else if (!listenModal.classList.contains('hidden')) closeListen()
      else if (!library.classList.contains('hidden')) closeLibrary()
      return
    }
    if (phase !== 'playing') return
    if (k === 'd' || k === 'arrowleft') { e.preventDefault(); performStrike('ka', 'L',e.timeStamp) }
    else if (k === 'f' || k === 'arrowdown') { e.preventDefault(); performStrike('don', 'L',e.timeStamp) }
    else if (k === 'j' || k === 'arrowup') { e.preventDefault(); performStrike('don', 'R',e.timeStamp) }
    else if (k === 'k' || k === 'arrowright') { e.preventDefault(); performStrike('ka', 'R',e.timeStamp) }
  })

  window.addEventListener('resize', () => {
    if (phase === 'playing' || phase === 'paused') stage.resize()
  })
  window.addEventListener('orientationchange', () => {
    setTimeout(() => {
      if (phase === 'playing' || phase === 'paused') stage.resize()
    }, 120)
  })
  window.handleBackground=()=>{
    if(phase==='playing')pauseGame()
    if(phase==='menu'){if(listener)halt();stopPreview();stopCalibration()}
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)window.handleBackground()})

  syncSettingsUI()
  menuScreen.inert=true
  readPack().then(songs=>{localSongs=songs}).catch(()=>message('本地曲包读取失败，可在曲库重新导入。'))
    .finally(()=>{
      if(save.localLibrary){
        if(localSongs)SONGS=localSongs
        else save.selectedSong=save.originalSelection||'odaiko'
      }
      selectLibrary(Boolean(localSongs&&save.localLibrary))
      menuScreen.inert=false
    })
})()
