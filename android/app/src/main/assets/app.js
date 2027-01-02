'use strict'
;(() => {
  const SAVE_KEY = 'bunstaiko-save-1'
  const { DIFFS, SONGS:originals } = window.BunsSongs
  // Show recent releases first without discarding existing score history.
  const festival=window.BunsFestival.slice().sort((a,b)=>
    (b.edition||0)-(a.edition||0)||Number(b.index>=originals.length)-Number(a.index>=originals.length))
  let SONGS=originals
  const grooves=window.BunsGrooves
  const useGroove=id=>SONGS===festival&&save.groove&&grooves.has(id)
  const useDance=id=>id==='sidestep'&&useGroove(id)&&save.sway
  const getSong=id=>useDance(id)?window.BunsDance:useGroove(id)?grooves.get(id):SONGS.find(s=>s.id===id)||SONGS[0]
  const { createSession, createLaneClock, isBig } = window.BunsEngine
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

  const touchMode=navigator.maxTouchPoints>0||matchMedia('(pointer:coarse)').matches
  gameScreen.classList.toggle('touch-mode',touchMode)
  const stage = window.BunsArt.createStage($('stage'))

  const defaultSave = {
    selectedSong: 'odaiko',
    selectedDiff: 'easy',
    judgeMode: 'relaxed',
    autoPlay: false,
    mix: 'auto',haptic:true,
    bgmVol: 78,
    sfxVol: 92,
    offsetMs: 0, output:'auto', btMs:0, btHits:'soft', sway:true,groove:true,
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
  // Keep past scores under their original difficulty. Only migrate the menu.
  if(!DIFFS.some(d=>d.id===save.selectedDiff))save.selectedDiff=save.selectedDiff==='light'?'normal':'easy'
  // A stale forced Bluetooth profile must not survive unplugging the headset.
  if(save.output==='bt')save.output='auto'
  // Anonymous local presets: choosing an output never rewrites speaker timing.
  const freshBT=()=>({ms:0,tap:0,hits:'smart',spread:null,locked:false})
  if(!Array.isArray(save.btSlots)||save.btSlots.length!==3){
    save.btSlots=[freshBT(),freshBT(),freshBT()]
    const ms=Math.max(0,Math.min(500,Number(save.btMs)||0))
    Object.assign(save.btSlots[0],{ms,tap:ms,hits:['full','mute'].includes(save.btHits)?save.btHits:'smart'})
  }
  save.btSlot=[1,2].includes(save.btSlot)?save.btSlot:0
  const headset=()=>save.btSlots[save.btSlot]
  const configure=()=>Audio.configureOutput(save.output,headset().ms,headset().hits)
  function inputOffset(auto,speed){
    if(auto)return 0
    const bt=headset()
    return (Audio.routeInfo().wireless?bt.tap-bt.ms:save.offsetMs)*speed
  }
  configure()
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
  let phase = 'menu' // menu | playing | paused | result
  let session = null
  let rafId = null
  let lastFrameMs = 0
  let laneClock
  let partIndex = -1
  const pinned={simple:0,ensemble:.54,grand:1}
  const mixLevel=()=>pinned[save.mix]??session.state.energy
  function updateMusic(){
    const value=mixLevel()
    session.state.arrangement=value
    session.state.adaptive=save.mix==='auto'
    Audio.setEnergy(value)
  }
  function pulse(color,combo=0){
    if(!save.haptic)return
    const tier=combo>=40?3:combo>=20?2:combo>=8?1:0
    try{
      if(window.BunsHaptic?.postMessage)window.BunsHaptic.postMessage(tier?color+':'+tier:color)
      else if(navigator.vibrate){
        const ms={don:33+2*tier,ka:8+tier,ding:13+tier,burst:[15,18,23+2*tier]}
        navigator.vibrate(ms[color])
      }
    }catch{}
  }

  function legacyChart(songId,diffId){
    if(useGroove(songId))return getSong(songId).board+':'+diffId
    return (SONGS===originals?'classic8:':songId==='sidestep'?'short11:':'short8:')+songId+':'+diffId
  }
  function recKey(songId,diffId){
    return (diffId?'ladder1:':'')+legacyChart(songId,diffId)
  }
  function priorKey(songId, diffId) {
    if(getSong(songId).edition===18)return 'short5:'+songId+':'+diffId
    const changed=diffId==='hard'||(diffId==='normal'&&SONGS===festival)
    const collection=SONGS===originals?'classic':'short'
    return collection+(changed?'4:':'3:')+songId+':'+diffId
  }

  function strikeCount(notes){
    return notes.reduce((n,note)=>n+(note.pads?.length||1),0)
  }
  function rating(stars){
    const points='10 0 13 6.4 20 7.4 15 12.5 16.4 20 10 16.4 3.6 20 5 12.5 0 7.4 7 6.4'
    const icons=Array.from({length:5},(_,i)=>'<polygon transform="translate('+(i*23)+' 0)" points="'+points+'"/>').join('')
    return `<span class="rating" role="img" aria-label="难度 ${stars} 星，满分 5 星">
      <svg viewBox="0 0 112 20" aria-hidden="true">${icons}</svg>
      <span style="clip-path:inset(0 ${100-stars*20}% 0 0)"><svg viewBox="0 0 112 20" aria-hidden="true">${icons}</svg></span>
    </span>`
  }

  function revealSong(){
    if(!songGrid.clientHeight)return
    const card=songGrid.querySelector('.selected')
    if(!card)return
    const box=songGrid.getBoundingClientRect(), row=card.getBoundingClientRect()
    if(row.top<box.top+5)songGrid.scrollTop+=row.top-box.top-5
    else if(row.bottom>box.bottom-5)songGrid.scrollTop+=row.bottom-box.bottom+5
  }

  function renderMenu() {
    const activeSong = getSong(save.selectedSong)
    btnAuto.classList.toggle('active', save.autoPlay)
    btnAuto.setAttribute('aria-pressed',String(save.autoPlay))
    const step=activeSong.id==='sidestep'&&!save.autoPlay
    $('difficulty-caption').hidden=step
    $('sway-switch').hidden=!step||!activeSong.groove
    $('btn-duel').hidden=false
    $('sway-switch').textContent=save.sway?'齐舞开':'齐舞关'
    $('sway-switch').setAttribute('aria-pressed',String(save.sway))
    $('lesson').textContent=({easy:'练稳主拍，试着接住句尾的两连击',normal:'沿用松的节奏，补上弱拍和双鼓',hard:'沿用竹的落点，接上短划和切分',master:'保留梅的落点，完成加花和重音'})[save.selectedDiff]
    btnPlay.textContent=save.autoPlay?'开始观摩':activeSong.dance?'开始敲鼓 · 间奏摇摆':'开始敲鼓'
    const scroll=songGrid.scrollTop
    songGrid.classList.toggle('expanded',SONGS.length>5)
    songGrid.innerHTML=''
    for (const s of SONGS) {
      const current=save.records[recKey(s.id,save.selectedDiff)]
      const legacyKey=(SONGS===originals?'':'suno01:')+s.id+':'+save.selectedDiff
      const prior=(SONGS===originals?'classic3:':'short3:')+s.id+':'+save.selectedDiff
      const previous=s.edition===18&&['normal','hard'].includes(save.selectedDiff)?save.records['short4:'+s.id+':'+save.selectedDiff]:null
      const v7=save.records[(SONGS===originals?'classic7:':'short7:')+s.id+':'+save.selectedDiff]
      const v6=save.records[(SONGS===originals?'classic6:':'short6:')+s.id+':'+save.selectedDiff]
      const v8=s.id==='sidestep'&&(save.records['short10:sidestep:'+save.selectedDiff]||save.records['short9:sidestep:'+save.selectedDiff]||save.records['short8:sidestep:'+save.selectedDiff])
      const rec=current||save.records[legacyChart(s.id,save.selectedDiff)]||(!useGroove(s.id)&&(v8||v7||v6||save.records[priorKey(s.id,save.selectedDiff)]||previous||save.records[prior]||save.records[legacyKey]))
      const selected=s.id===save.selectedSong
      const card=document.createElement('div')
      card.className='song-card'+(selected?' selected':'')
      const pos=s.index>=4?'center':(s.index%2?'99%':'1%')+' '+(s.index>1?'99%':'1%')
      const dur=Math.round(s.durationMs/1000)
      card.innerHTML=`<button class="song-main" aria-pressed="${selected}">
        <span class="artwork ${s.id}" style="background-position:${pos}"><b>${useDance(s.id)?'齐舞':useGroove(s.id)?'律动':s.id==='sidestep'?'原谱':s.edition===127?'NEW':s.edition===18?'新版':String(SONGS.indexOf(s)+1).padStart(2,'0')}</b>${rating(getSong(s.id).stars[save.selectedDiff])}</span>
        <span class="song-info"><span class="song-title">${s.title}</span>
          <span class="song-meta"><b>${s.bpm} BPM</b> · ${s.genre} · ${Math.floor(dur/60)}:${String(dur%60).padStart(2,'0')}</span>
          ${rec?'<span class="record">'+(current?'':'旧谱 ')+String(rec.grade).replace(/[^SABCD]/g,'')+(rec.fullCombo?' ★':'')+'<em>　最高 '+Number(rec.score).toLocaleString()+'</em></span>':''}
        </span></button><button class="preview${previewing===s.id?' on':''}" title="试听 / 停止" aria-label="试听 ${s.title}"><i></i></button>`
      card.querySelector('.song-main').onclick=()=>preview(s)
      card.querySelector('.preview').onclick=()=>preview(s)
      songGrid.appendChild(card)
    }

    songGrid.scrollTop=scroll
    revealSong()
    diffGroup.innerHTML = ''
    for (const d of DIFFS) {
      const btn = document.createElement('button')
      btn.type = 'button'
      btn.className = `diff-btn ${d.id}${save.selectedDiff === d.id ? ' active' : ''}`
      btn.setAttribute('aria-pressed',String(save.selectedDiff===d.id))
      btn.innerHTML = `<span>${d.label} · ${d.name}</span><small>${strikeCount(activeSong.charts[d.id])} 击</small>`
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
    if(st.hudScore===st.score&&st.hudMiss===st.miss)return
    st.hudScore=st.score
    st.hudMiss=st.miss
    const done = st.great + st.good + st.miss
    const acc = done > 0 ? ((st.great + st.good * 0.5) / done) * 100 : 100
    hudScore.textContent = scoreFormatter.format(st.score)
    const precise=acc.toFixed(1)+'%'
    if(hudAcc.textContent!==precise)hudAcc.textContent=precise
    const soulPct = Math.round(st.soul)
    const pass = st.soulPass || 70
    if(st.hudSoul===soulPct)return
    if(st.hudSoul==null){
      hudSoulLabel.textContent = `魂槽 · ${pass}% 及格`
      soulPassLine.style.left = `${pass}%`
    }
    st.hudSoul=soulPct
    hudSoulPct.textContent = `${soulPct}%`
    soulFill.style.width = Math.min(100, soulPct)+'%'
    soulFill.classList.toggle('cleared', st.soul >= pass)
  }

  const scoreFormatter=new Intl.NumberFormat()
  let holdingPad=null
  function markHold(color){
    if(holdingPad)holdingPad.classList.remove('charging','sliding')
    holdingPad=color?padByColor[color]:null
    if(holdingPad)holdingPad.classList.add('charging')
    if(holdingPad&&session?.state.hold?.flick)holdingPad.classList.add('sliding')
  }
  function handleJudgmentEvent(ev, colorHint) {
    if(!ev || ev.kind==='partial' || ev.kind==='empty')return
    if(ev.kind==='hold'){markHold(ev.color);return}
    if(ev.note?.holdMs&&!session.state.hold)markHold(null)
    if(ev.bigBonus){
      if(!session.state.autoPlay)Audio.finishBig(ev.note)
      if(!session.state.autoPlay)pulse('burst',ev.combo)
      stage.strike(ev.color==='ka'?'R':'L',true)
    }
    updateMusic()
    if (ev.kind === 'roll') {
      stage.triggerHitVisual(ev.color || colorHint, 'roll', false)
      return
    }
    if (ev.kind === 'great' || ev.kind === 'good') {
      const big = ev.note && isBig(ev.note.type)
      const col = colorHint || (ev.note && window.BunsEngine.noteColor(ev.note.type)) || 'don'
      stage.triggerHitVisual(col, ev.kind, big || Boolean(ev.note.pads),ev.note.pads,ev.angle)
      if(!session.state.autoPlay&&session.state.song.practiceAt==null)timings.push(session.state.lastJudge.deltaMs)
      if(ev.combo===10||ev.combo%25===0)stage.celebrate(ev.combo)
      return
    }
    if (ev.kind === 'miss') {
      stage.triggerHitVisual(colorHint || 'don', 'miss', false)
    }
  }

  const glideContacts=new Map()
  function performStrike(color, side, stamp, input, contact=null, at=null) {
    if(phase!=='playing'||!session)return
    Audio.unlock()
    const songMs=at??Audio.getSongTimeMs(stamp)
    if(!session.state.autoPlay)handleJudgmentEvent(session.pollHold(songMs))
    const ev=session.state.autoPlay?null:session.hit(color,songMs,input,contact)
    stage.impact(color)
    stage.strike(side,ev?.kind==='hold')
    if(!session.state.autoPlay)Audio.strike(color,ev)
    if(!session.state.autoPlay)pulse(color,ev?.kind==='empty'?0:session.state.combo)
    handleJudgmentEvent(ev,color)
  }
  function releaseInput(input,stamp){
    glideContacts.delete(input)
    if(!session?.state.hold || session.state.autoPlay || (phase!=='playing'&&phase!=='paused'))return
    const ev=session.release(input,Audio.getSongTimeMs(stamp))
    if(ev)handleJudgmentEvent(ev,ev.color)
  }

  const pose=window.createSideStep({
    countIn:remaining=>pulse(remaining===1?'burst':remaining===2?'don':'ding'),
    echo:Audio.danceEcho
  })
  $('sway-switch').onclick=()=>{
    save.sway=!save.sway
    persist();renderMenu()
    message(save.sway?'间奏停鼓摇摆，倒数四拍后红蓝齐敲':'恢复连续敲鼓 · 保留原律动谱成绩')
  }
  function beginPose(permission){
    pose.stop()
    if(session?.state.song.dance)pose.start(session.state,session.state.autoPlay?false:permission)
  }

  let lesson=null
  const practiceButton=$('btn-practice'),lessonCue=$('lesson-cue')
  practiceButton.onclick=()=>{if(lesson&&phase==='result')startGame({lesson,demo:true})}
  function finishSong() {
    pose.stop()
    phase = 'result'
    Audio.stopSong()
    const sum = session.getSummary()
    glideContacts.clear()
    stage.pauseFilm()
    Audio.playCue(sum.passed ? 'clear' : 'fail',session.state.song)

    // Save record only when not in auto-play mode
    let isNew = false
    const practice=session.state.song.practiceAt!=null
    if (!session.state.autoPlay && !duel.playing() && !practice) {
      club.record(sum,session.state.speed)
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

    $('res-title').textContent = practice?(sum.fullCombo?'两小节全连！':'两小节练习结束'):duel.playing()?(duel.coop()?'合奏谢幕':'双人演奏结束'):session.state.autoPlay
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
    $('res-roll').textContent = sum.rollHits+' / '+session.state.bursts+'次'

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
    if(stats.danceBonus)$('performance-summary').textContent+=' · 摇摆 +'+stats.danceBonus
    if(duel.playing())$('btn-res-menu').textContent=duel.guest?'结束演奏':'关闭房间'
    else $('btn-res-menu').textContent='返回选歌'
    lesson=practice?stats.song:duel.playing()||stats.autoPlay?null:window.BunsEngine.lessonFor(stats)
    practiceButton.hidden=!lesson
    if(lesson)practiceButton.textContent='循环练两小节 · '+clockText(Math.max(0,lesson.practiceAt))
    if(practice)$('performance-summary').textContent='分段练习 · 不计入整曲成绩'
    $('res-ranking').hidden=practice
    $('btn-res-retry').textContent=practice?'挑战整首':'再来一局'
    resultModal.classList.remove('hidden')
    resultModal.querySelector('.modal-card').scrollTop=0
  }

  function loop(now) {
    if (phase !== 'playing') return
    const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameMs) / 1000))
    lastFrameMs = now

    const songMs = Audio.getSongTimeMs()
    const laneMs=laneClock(now,performance.now(),songMs,session.state.speed)
    const events = session.update(songMs)
    pose.tick(session.state,songMs)
    duel.update(session.state)
    const sections=session.state.song.sections
    const position=window.BunsEngine.mediaTime(session.state.song,songMs)
    if(position<(session.state.lastPosition??-Infinity))partIndex=-1
    session.state.lastPosition=position
    while(partIndex+1<sections.length&&position>=sections[partIndex+1].time){
      const part=sections[++partIndex]
      session.state.part=part.name
      session.state.partStart=part.time
      session.state.partEnd=sections[partIndex+1]?.time||session.state.song.durationMs
      if(session.state.gogo&&session.state.song.practiceAt==null)stage.celebrate(part.label)
    }

    for (const ev of events) {
      if(session.state.autoPlay){
        const col=ev.color||window.BunsEngine.noteColor(ev.note.type)
        const side=col==='don'?'L':'R'
        for(const pad of ev.note.pads||[col])stage.impact(pad)
        stage.strike(side,isBig(ev.note.type)||Boolean(ev.note.pads))
      }
      handleJudgmentEvent(ev, ev.color)

    }
    updateHUD()
    const song=session.state.song
    if(song.practiceAt!=null){
      const remaining=Math.ceil((song.practiceAt-songMs)/song.beatMs)
      const {autoPlay,round,lastHits,completed=0}=session.state
      const label=autoPlay?'示范一次':'第 '+(round+completed)+' 轮'+(lastHits?' · 上轮 '+lastHits:'')
      const prompt=label+(remaining>0?'　'+remaining:'')
      if(lessonCue.textContent!==prompt)lessonCue.textContent=prompt
    }else if(song.calls){
      const x=song.calls.find(b=>songMs>=song.grid[b-16]-song.beatMs&&songMs<song.grid[b]+song.beatMs)
      const now= x!=null&&(songMs>=song.grid[x-8]-song.beatMs)
      const together=x!=null&&songMs>=song.grid[x]-song.beatMs*.42
      const mine=now===song.soloBacking
      const prompt=together?'合拍！':mine?(now?'接上这句':'你先敲'):'听搭档'
      if(lessonCue.hidden!==(x==null))lessonCue.hidden=x==null
      if(x!=null&&lessonCue.textContent!==prompt){
        lessonCue.textContent=prompt;lessonCue.dataset.turn=mine||together?'you':'listen'
      }
    }
    const origin=song.practiceAt??0
    const progress=Math.floor(Math.min(1,Math.max(0,(position-origin)/(song.loopMs||song.durationMs)))*2000)
    if(progress!==session.state.progress){
      session.state.progress=progress
      $('progress').style.transform='scaleX('+progress/2000+')'
    }
    stage.draw(session.state.song, session.state, songMs, dt, laneMs)

    if (session.state.finished) {
      if(song.practiceAt!=null){
        // Only the demo ends. Manual practice loops on the audio clock.
        startGame({lesson:song,demo:false,round:session.state.round})
        return
      }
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

  async function startGame(match=null) {
    if(phase==='loading')return
    if(!match?.duel&&!match?.lesson)match=null
    stopPreview()
    const id=++request
    pose.stop()
    if(rafId)cancelAnimationFrame(rafId)
    phase='loading'
    markHold(null)
    menuScreen.inert=true
    pauseModal.inert=true
    resultModal.inert=true
    btnPlay.textContent='乐队准备中…'
    btnPlay.disabled=true
    $('notice').hidden=true
    timings=[]
    const song=match?.lesson||match?.song||getSong(save.selectedSong)
    const practice=!!match?.lesson
    const autoPlay=practice?match.demo:save.autoPlay
    gameScreen.classList.toggle('practising',practice)
    lessonCue.hidden=!practice
    lessonCue.dataset.turn=autoPlay?'listen':'you'
    lessonCue.textContent=autoPlay?'先听示范':'轮到你了'
    const difficulty=match?.diff||save.selectedDiff
    const speed = match?.duel?1:Number(speedSelect.value)||1.0
    const river=song.id==='river'
    gameScreen.classList.toggle('river',river)
    const voices=window.BunsDrumProfiles.forSong(song)?.padNames??
      (river?{don:['鼓','低鼓'],ka:['清','清鼓'],ding:['弦','古琴']}:
             {don:['咚','鼓心'],ka:['咔','鼓边'],ding:['叮','金鼓']})
    for(const btn of gameScreen.querySelectorAll('.pad-btn')){
      const [name,detail]=voices[btn.dataset.color]
      btn.querySelector('.pad-label').textContent=name
      btn.querySelector('.pad-name').textContent=detail
      btn.setAttribute('aria-label',name+'，'+detail)
    }
    const lineup=$('pause-voices')
    lineup.hidden=!['blink','train','river'].includes(song.id)||!!song.partRole
    lineup.textContent='红 · '+voices.don[1]+'　蓝 · '+voices.ka[1]+'　金 · '+voices.ding[1]
    gameScreen.classList.toggle('blink',song.id==='blink'||song.id==='train')
    glideContacts.clear()
    stage.startFilm(song.id,speed,autoPlay)
    session = createSession(song, difficulty, {
      offsetMs: inputOffset(autoPlay,speed),
      autoPlay: autoPlay,loop:practice,
      touchMode,
      judgeMode: match?.judge||save.judgeMode
    })
    try{
      beginPose(match?.permission)
      if(practice){
        session.state.round=match.round||1
      }
      session.state.labels={don:voices.don[0],ka:voices.ka[0],ding:voices.ding[0]}
      session.state.duel=!!match?.duel
      session.state.speed=speed
      const started=await Audio.startSong(song,{speed,target:match?.target,chart:autoPlay?song.charts[save.selectedDiff]:null})
      if(!started||id!==request)return
    }catch{
      if(id===request){backToMenu();message('音乐未就绪，请再点一次开始。')}
      return
    }finally{
      btnPlay.disabled=false
      menuScreen.inert=pauseModal.inert=resultModal.inert=false
    }
    if(document.hidden){backToMenu();return}
    session.state.offsetMs=inputOffset(autoPlay,speed)
    stage.reset()
    partIndex = practice?song.sections.filter(x=>x.time<song.cueAt).length-1:-1
    updateMusic()

    const diffLabel = DIFFS.find(d => d.id === difficulty).label+(song.dance?' · 齐舞':song.groove?' · 律动':'')
    hudTitle.innerHTML = `${song.title}${autoPlay ? '<span class="auto-pill">自动观摩</span>' : ''}`
    hudSub.textContent = `${diffLabel} · ${song.bpm} BPM${speed < 1 ? ` · ${speed}×` : ''}`

    menuScreen.classList.add('hidden')
    pauseModal.classList.add('hidden')
    resultModal.classList.add('hidden')
    gameScreen.classList.remove('hidden')
    resizePlayfield()
    updateHUD()

    btnPause.textContent=duel.playing()?'×':'Ⅱ'
    btnPause.setAttribute('aria-label',duel.playing()?'退出双人局':'暂停')
    phase = 'playing'
    lastFrameMs = performance.now()
    laneClock=createLaneClock()
    if (rafId) cancelAnimationFrame(rafId)
    rafId = requestAnimationFrame(now => {
      resizePlayfield()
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
      btn.innerHTML = `<span>${d.label} · ${d.name}</span><small>${strikeCount(song.charts[d.id])} 击</small>`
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
    if(duel.playing()){
      duel.background()
      backToMenu()
      if(!duel.guest)message('已退出双人局，临时房间已关闭')
      return
    }
    phase = 'paused'
    pose.stop()
    if (rafId) { cancelAnimationFrame(rafId); rafId = null }
    Audio.pauseSong()
    glideContacts.clear()
    stage.pauseFilm()
    $('resume-note').hidden=true
    const practice=session.state.song.practiceAt!=null
    pauseDiffGroup.hidden=practice
    $('btn-demo').hidden=!practice||session.state.autoPlay
    $('btn-whole').hidden=!practice
    $('btn-restart').textContent=practice?(session.state.autoPlay?'跳过示范':'本轮重来'):'重新开始'
    if(!practice)renderPauseDiffs()
    pauseModal.classList.remove('hidden')
  }

  async function resumeGame() {
    if(phase!=='paused'||$('btn-resume').disabled)return
    const id=request
    $('btn-resume').disabled=true
    beginPose()
    let resumed=false
    try{resumed=await Audio.resumeSong()}catch{}
    $('btn-resume').disabled=false
    if(phase!=='paused'||id!==request)return
    if(!resumed){
      pose.stop()
      $('resume-note').hidden=false
      $('resume-note').textContent='音频未恢复，请检查媒体音量，再点一次继续。'
      return
    }
    $('resume-note').hidden=true
    pauseModal.classList.add('hidden')
    phase='playing'
    session.state.offsetMs=inputOffset(session.state.autoPlay,session.state.speed)
    laneClock=createLaneClock()
    stage.resumeFilm()
    lastFrameMs=performance.now()
    rafId=requestAnimationFrame(loop)
  }

  function backToMenu() {
    pose.stop()
    glideContacts.clear()
    stage.stopFilm()
    request++
    if (rafId) { cancelAnimationFrame(rafId); rafId = null }
    Audio.stopSong()
    phase = 'menu'
    markHold(null)
    pauseModal.classList.add('hidden')
    resultModal.classList.add('hidden')
    gameScreen.classList.add('hidden')
    menuScreen.classList.remove('hidden')
    if(duel.playing())duel.exit()
    renderMenu()
  }

  // Hand off to the installed app for sharing and signed updates.
  function nativeAction(action) {
    stopPreview()
    location.href = 'bunstaiko://' + action
  }
  $('btn-share').onclick = () => nativeAction('share-qr')
  $('btn-android').onclick = () => nativeAction('check')

  const library=$('library-modal')
  function selectLibrary(useFestival){
    if(SONGS!==(useFestival?festival:originals)){
      save[SONGS===festival?'festivalSelection':'originalSelection']=save.selectedSong
      SONGS=useFestival?festival:originals
      const selection=useFestival?save.festivalSelection:save.originalSelection
      save.selectedSong=getSong(selection||(useFestival?festival[0].id:'odaiko')).id
    }
    save.festival=useFestival
    $('btn-library').classList.toggle('festival',useFestival)
    $('btn-library').querySelector('b').textContent=useFestival?'新曲':'经典'
    $('use-original').setAttribute('aria-pressed',String(!useFestival))
    $('use-festival').setAttribute('aria-pressed',String(useFestival))
    persist()
    renderMenu()
  }
  function closeLibrary(){
    library.classList.add('hidden')
    menuScreen.inert=false
    $('btn-library').focus()
  }
  $('btn-library').onclick=()=>{
    stopPreview()
    menuScreen.inert=true
    library.classList.remove('hidden')
    $('close-library').focus()
  }
  $('close-library').onclick=closeLibrary
  $('use-original').onclick=()=>{selectLibrary(false);closeLibrary()}
  $('use-festival').onclick=()=>{selectLibrary(true);closeLibrary()}

  // Controls binding
  const clockText=time=>Math.floor(time/60000)+':'+String(Math.floor(time/1000)%60).padStart(2,'0')
  const player=window.createBunsPlayer({
    songs:()=>[...festival.map(s=>save.groove&&grooves.has(s.id)?s.id==='sidestep'&&save.sway?window.BunsDance:grooves.get(s.id):s),...originals],
    current:()=>getSong(save.selectedSong),clockText,
    launch(song){
      const fest=!originals.includes(song)
      if(fest!==(SONGS===festival))selectLibrary(fest)
      save.selectedSong=song.id
      persist();renderMenu();startGame()
    }
  })
  const closeListen=()=>player.close()
  listenBtn.onclick=()=>{
    stopPreview()
    $('start-listen').textContent=save.autoPlay?'观摩':'开打'
    player.open()
  }
  window.onBack=()=>{
    if(duel.visible()){$('room-exit').click();return true}
    if(club.close())return true
    if(!library.classList.contains('hidden')){closeLibrary();return true}
    if(player.visible())closeListen()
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
  $('btn-restart').addEventListener('click',()=>startGame(session?.state.song.practiceAt!=null?
    {lesson:session.state.song,demo:false,round:session.state.round+(session.state.completed||0)}:null))
  $('btn-demo').addEventListener('click',()=>startGame({lesson:session.state.song,demo:true,round:session.state.round+(session.state.completed||0)}))
  $('btn-whole').addEventListener('click',()=>startGame())
  $('btn-back-menu').addEventListener('click', backToMenu)
  $('btn-res-retry').addEventListener('click', startGame)
  $('btn-res-menu').addEventListener('click', backToMenu)

  // Settings modal
  const optBgm = $('opt-bgm'), optSfx = $('opt-sfx'), optJudge = $('opt-judge'), optOffset = $('opt-offset'), optReduced = $('opt-reduced')
  function syncRouteUI(){
    const {wireless}=Audio.routeInfo(),bt=headset()
    $('output-type').value=save.output
    $('bt-panel').hidden=$('bt-reset').hidden=!wireless
    $('local-panel').hidden=wireless
    $('bt-slot').value=String(save.btSlot)
    $('bt-delay').value=bt.ms
    $('bt-hits').value=bt.hits
    $('bt-val').textContent=bt.ms?bt.ms+' ms':'自动'
    $('bt-tap-row').hidden=!bt.ms
    $('bt-tap').value=bt.tap
    $('bt-tap-val').textContent=bt.tap+' ms'
    $('bt-explain').textContent=bt.hits==='smart'?
      (!bt.ms?'先跟拍校准。单人延迟达 100 ms 时自动关闭晚到的手打声。':
       bt.ms>=100?'单人用画面和震动反馈，避免晚到的鼓声干扰。':'低延迟，保留手打鼓声。'):
      bt.hits==='mute'?'保留音乐和击打画面。震动需设备支持。':'耳机会延后播放手打声，影响跟拍可改用智能防回声。'
    $('output-status').textContent=wireless?
      (save.output==='bt'?'手选蓝牙仅本次有效':'已识别蓝牙')+(bt.spread==null?'':' · 跟拍波动 '+bt.spread+' ms'):
      '当前使用外放计时。未识别耳机时，请手选蓝牙。'
    $('cal-tip').textContent=wireless?'听木击声点 8 下。手调过的画面会保留。总判慢就增加判定值，总判快就减小。':'跟着木击声点 8 下，校准外放判定。'
  }
  window.onOutputRoute=changed=>{
    if(changed){
      if(ticking||flashing)stopCalibration()
      if(phase==='playing'&&!duel.playing()){
        pauseGame()
        $('resume-note').hidden=false
        $('resume-note').textContent='声音输出已切换，继续时会重新同步。'
      }
    }
    if(!settingsModal.classList.contains('hidden'))syncRouteUI()
  }
  // Only a confirmed change in the Android media route can pause a take.
  // An output estimate, timer delay or absent bridge is never a route change.
  if(window.BunsRoute)setInterval(()=>{
    if(save.output==='auto'&&!document.hidden&&(phase==='playing'||!settingsModal.classList.contains('hidden')))Audio.detectRoute()
  },1800)
  function setRoute(){
    stopCalibration()
    configure()
    syncRouteUI();persist()
  }
  $('reset-sync').onclick=()=>{
    save.output='local';save.offsetMs=0;setRoute();syncSettingsUI()
  }
  $('output-type').onchange=e=>{save.output=e.target.value;setRoute();Audio.detectRoute()}
  $('bt-slot').onchange=e=>{save.btSlot=Number(e.target.value);setRoute()}
  $('bt-reset').onclick=()=>{save.btSlots[save.btSlot]=freshBT();setRoute()}
  $('bt-delay').oninput=e=>{
    if(!flashing)stopCalibration()
    const bt=headset()
    bt.ms=Number(e.target.value)
    bt.locked=bt.ms>0
    if(!bt.ms||bt.spread==null&&!bt.tapManual)bt.tap=bt.ms
    if(!bt.ms){bt.spread=null;bt.tapManual=false}
    configure();syncRouteUI();persist()
  }
  $('bt-tap').oninput=e=>{
    const bt=headset()
    bt.tap=Number(e.target.value);bt.tapManual=true;bt.spread=null
    setRoute()
  }
  $('bt-hits').onchange=e=>{headset().hits=e.target.value;setRoute()}
  function syncSettingsUI() {
    syncRouteUI()
    $('opt-mix').value=save.mix
    $('opt-groove').value=save.groove?'on':'off'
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
    Audio.detectRoute()
    syncSettingsUI()
    settingsModal.classList.remove('hidden')
  })
  $('test-sound').onclick=async()=>{
    const note=$('sound-note')
    if(!save.sfxVol){note.textContent='请先调高鼓声音量';return}
    stopCalibration()
    const ok=await Audio.testSound().catch(()=>false)
    note.textContent=ok?'没听见？调高媒体音量，检查蓝牙输出。':'轻点重试，或在 Safari 重新打开。'
  }
  const calibrate=$('calibrate')
  const flash=$('bt-flash')
  let calibratingBT=false,clock=null,taps=[],ticking=false,flashing=false,frame=0,timer=0,generation=0
  function stopCalibration(){
    generation++;clearTimeout(timer);Audio.endCalibration()
    cancelAnimationFrame(frame);flash.classList.remove('lit')
    flash.querySelector('span').textContent='听声音，对亮点'
    clock=null;ticking=flashing=false
    calibrate.textContent='跟拍校准'
  }
  flash.onclick=async()=>{
    const stop=flashing
    stopCalibration()
    if(stop)return
    if(!save.sfxVol){calibrate.textContent='请先调高鼓声音量';return}
    flashing=true
    const i=generation
    flash.querySelector('span').textContent='停止对拍'
    try{
      const elapsed=await Audio.calibration(true)
      if(generation!==i||!elapsed)return
      function draw(){
        const ms=headset().ms
        const t=ms?elapsed()-ms:elapsed(true)
        if(t>16*720){stopCalibration();return}
        flash.classList.toggle('lit',t>=0&&t%720<95)
        frame=requestAnimationFrame(draw)
      }
      draw()
    }catch{if(generation===i)stopCalibration()}
  }
  function recordTap(stamp){
    if(!clock)return
    const ms=clock()-Audio.eventAge(stamp)
    const span=calibratingBT?720:500
    const beat=Math.round((ms-(calibratingBT?250:0))/span)
    if(beat<0||beat>15||taps.some(x=>x.beat===beat))return
    taps.push({beat,delta:ms-span*beat})
    calibrate.textContent='继续跟拍 · '+taps.length+' / 8'
    if(taps.length>=8){
      const delta=taps.map(x=>x.delta).sort((a,b)=>a-b)
      const median=Math.round((delta[3]+delta[4])/10)*5
      const spread=Math.round(delta[6]-delta[1])
      stopCalibration()
      if(calibratingBT?spread>105||median<5||median>500:spread>155){
        calibrate.textContent='波动较大 · 保留原值，点此重测';return
      }
      if(calibratingBT){
        const bt=headset()
        if(!bt.locked)bt.ms=median
        bt.tap=median;bt.spread=spread;bt.tapManual=false
        configure()
      }else save.offsetMs=Math.max(-220,Math.min(220,median))
      persist();syncSettingsUI()
      calibrate.textContent='已校准 '+(calibratingBT?headset().tap:save.offsetMs)+' ms · 重测'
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
    stopCalibration()
    if(!save.sfxVol){calibrate.textContent='请先调高鼓声音量';return}
    const i=generation
    Audio.unlock()
    await Audio.detectRoute()
    if(i!==generation)return
    ticking=true;taps=[]
    calibrate.textContent='听木击声，跟着点这里'
    try{
      calibratingBT=Audio.routeInfo().wireless
      const elapsed=await Audio.calibration(calibratingBT)
      if(i!==generation)return
      clock=elapsed;timer=setTimeout(stopCalibration,calibratingBT?12400:8700)
    }catch{if(i===generation){stopCalibration();calibrate.textContent='音频未就绪 · 重试'}}
  }
  $('btn-close-settings').addEventListener('click', () => {
    stopCalibration()
    settingsModal.classList.add('hidden')
    persist()
  })
  $('opt-groove').onchange=e=>{save.groove=e.target.value==='on';persist();renderMenu()}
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

  // A brief swipe can be coalesced into pointerup. Read its final position
  // before releasing, but never accept a cancellation as a completed swipe.
  function moveContact(id,stamp,point){
    if(phase!=='playing'||!session)return
    const from=glideContacts.get(id)
    const x=point.clientX,y=point.clientY
    const to=from==='ka'?'ding':'ka'
    const r=from&&glideZones[to]
    // Ignore visual transforms while a big note is charging.
    const entered=r&&((x-r.cx)*r.sx)**2+((y-r.cy)*r.sy)**2<=1
    if(entered)glideContacts.set(id,to)
    const h=session.state.hold
    // A swipe ending inside the other pad consumes that crossing, including
    // a pointerup with the same end coordinates. It cannot also play a note.
    if(h?.flick&&h.input===id){
      const ev=session.slide(id,Audio.getSongTimeMs(stamp),point.clientX,point.clientY)
      if(ev){handleJudgmentEvent(ev,ev.color);updateHUD()}
      return
    }
    if(!entered)return
    const at=Audio.getSongTimeMs(stamp)
    if(session.canGlide(to,at))performStrike(to,'R',stamp,id,{x,y,threshold:swipeThreshold},at)
  }
  const pads=document.querySelectorAll('.pad-btn')
  // A single scalable rim keeps the ring and the tacks crisp on tablets.
  for(const pad of pads){
    const rim=document.createElementNS('http://www.w3.org/2000/svg','svg')
    rim.setAttribute('class','taiko-rim')
    rim.setAttribute('viewBox','0 0 200 200')
    rim.setAttribute('preserveAspectRatio','none')
    rim.setAttribute('aria-hidden','true')
    const tackCount=pad.dataset.color==='ding'?12:16
    rim.innerHTML='<circle cx="100" cy="100" r="92" fill="none" stroke="#16172b" stroke-width="16"/>'+
      '<circle cx="100" cy="100" r="98" fill="none" stroke="currentColor" stroke-width="3"/>'+
      '<circle cx="100" cy="100" r="83" fill="none" stroke="currentColor" stroke-width="3"/>'+
      Array.from({length:tackCount},(_,i)=>'<g transform="rotate('+i*360/tackCount+' 100 100)"><circle cx="100" cy="9.5" r="3.9" fill="#ba875c"/><circle cx="100" cy="8.5" r="3" fill="#ffe5aa"/></g>').join('')
    pad.prepend(rim)
  }
  const padByColor=Object.fromEntries(Array.from(pads,b=>[b.dataset.color,b]))
  const glideZones={}
  let swipeThreshold=14
  function resizePlayfield(){
    stage.resize()
    swipeThreshold=Math.max(12,Math.min(18,Math.min(innerWidth,innerHeight)*.034))
    // Both pads are positioned within the same shell, including iPad table
    // mode. Cache untransformed geometry outside the pointermove hot path.
    const shell=padByColor.ka.offsetParent
    if(!shell)return
    const box=shell.getBoundingClientRect()
    for(const key of ['ka','ding']){
      const btn=padByColor[key],w=btn.offsetWidth,h=btn.offsetHeight
      glideZones[key]=w&&h?{cx:box.left+btn.offsetLeft+w/2,cy:box.top+btn.offsetTop+h/2,
        sx:1/(w*.46),sy:1/(h*.46)}:null
    }
  }
  for(const btn of pads){
    const press=(e,id,point)=>{
      e.preventDefault()
      if(point&&phase==='playing'&&!session.state.autoPlay&&btn.dataset.color!=='don')
        glideContacts.set(id,btn.dataset.color)
      const contact=point?{x:point.clientX,y:point.clientY,threshold:swipeThreshold}:null
      performStrike(btn.dataset.color,btn.dataset.side,e.timeStamp,id,contact)
    }
    if(window.PointerEvent){
      btn.addEventListener('pointerdown',e=>{
        if(e.button!==0)return
        try{btn.setPointerCapture(e.pointerId)}catch{}
        press(e,'p'+e.pointerId,e.pointerType==='mouse'?null:e)
      })
      btn.addEventListener('lostpointercapture',e=>releaseInput('p'+e.pointerId,e.timeStamp))
    }else{
      btn.addEventListener('touchstart',e=>{
        for(const t of e.changedTouches)press(e,'t'+t.identifier,t)
      },{passive:false})
      btn.addEventListener('mousedown',e=>press(e,'mouse'))
    }
    btn.addEventListener('contextmenu',e=>e.preventDefault())
  }
  if(window.PointerEvent){
    window.addEventListener('pointermove',e=>moveContact('p'+e.pointerId,e.timeStamp,e),true)
    window.addEventListener('pointerup',e=>{
      const id='p'+e.pointerId
      moveContact(id,e.timeStamp,e)
      releaseInput(id,e.timeStamp)
    },true)
    window.addEventListener('pointercancel',e=>releaseInput('p'+e.pointerId,e.timeStamp),true)
  }else{
    window.addEventListener('touchmove',e=>{
      for(const t of e.changedTouches)moveContact('t'+t.identifier,e.timeStamp,t)
    },{capture:true,passive:true})
    for(const name of ['touchend','touchcancel'])window.addEventListener(name,e=>{
      for(const t of e.changedTouches){
        if(name==='touchend')moveContact('t'+t.identifier,e.timeStamp,t)
        releaseInput('t'+t.identifier,e.timeStamp)
      }
    },true)
    window.addEventListener('mouseup',e=>releaseInput('mouse',e.timeStamp))
  }
  window.addEventListener('keyup',e=>releaseInput('key:'+(e.code||e.key),e.timeStamp))
  function releaseLostContact(){
    glideContacts.clear()
    if(session?.state.hold)releaseInput(session.state.hold.input)
  }
  window.addEventListener('blur',releaseLostContact)

  // Physical drum order: red, gold, blue.
  window.addEventListener('keydown', e => {
    if(club.visible()){
      if(e.key==='Escape')club.close()
      return
    }
    if(duel.visible()){if(e.key==='Escape')$('room-exit').click();return}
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
    const input='key:'+(e.code||e.key)
    if (k === ' ' || k === 'g' || k === 'h') { e.preventDefault(); performStrike('ding','R',e.timeStamp,input) }
    else if (k === 'd' || k === 'arrowup') { e.preventDefault(); performStrike('ka', 'L',e.timeStamp,input) }
    else if (k === 'f' || k === 'arrowleft') { e.preventDefault(); performStrike('don', 'L',e.timeStamp,input) }
    else if (k === 'j') { e.preventDefault(); performStrike('don', 'R',e.timeStamp,input) }
    else if (k === 'k' || k === 'arrowright') { e.preventDefault(); performStrike('ka', 'R',e.timeStamp,input) }
    else if (k === 'arrowdown') { e.preventDefault(); performStrike('ding','R',e.timeStamp,input) }
  })

  window.addEventListener('resize', () => {
    if(phase==='menu')revealSong()
    if (phase === 'playing' || phase === 'paused') resizePlayfield()
  })
  window.addEventListener('orientationchange', () => {
    setTimeout(() => {
      if (phase === 'playing' || phase === 'paused') resizePlayfield()
    }, 120)
  })
  window.handleBackground=()=>{
    duel.background()
    releaseLostContact()
    if(phase==='playing')pauseGame()
    if(phase==='menu'){if(player.visible())player.halt();stopPreview();stopCalibration()}
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)window.handleBackground()})

  const duel=window.createDuel({
    config:()=>({
      track:window.BunsParts.code(SONGS.find(s=>s.id===save.selectedSong)),
      name:$('player-label').textContent.slice(0,10),diff:save.selectedDiff,judge:save.judgeMode,
      label:DIFFS.find(d=>d.id===save.selectedDiff).name+' · '+(save.judgeMode==='arcade'?'街机':'休闲')
    }),
    warm:async song=>{
      const allowed=song.dance&&save.sway?pose.permission():false
      await Audio.warmDuel(song)
      return await allowed
    },
    play:(options,target,permission)=>{
      save.autoPlay=false
      startGame({...options,duel:true,target,permission})
    },
    onExit:()=>{Audio.stopSong();renderMenu()}
  })
  $('btn-duel').onclick=()=>{stopPreview();duel.open()}
  window.addEventListener('pagehide',()=>duel.background())
  syncSettingsUI()
  const club=createPlayers({
    save,persist,stopPreview,renderMenu,diffs:DIFFS,
    challenge(track,difficulty,mode){
      if(grooves.has(track.id))save.groove=!!track.groove
      if(track.id==='sidestep'&&track.groove)save.sway=!!track.dance
      selectLibrary(!originals.includes(track))
      save.selectedSong=track.id
      save.selectedDiff=difficulty
      save.judgeMode=mode
      save.autoPlay=false
      speedSelect.value='1'
      persist();renderMenu();startGame()
    },
    selected:()=>recKey(save.selectedSong,'').slice(0,-1),
    tracks:[window.BunsDance,...grooves.values(),...festival,...originals].map(song=>{
      if(song.groove)return {song,id:song.board,label:song.title+(song.dance?' · 齐舞':' · 律动')}
      const classic=originals.includes(song)
      return {song,id:(classic?'classic8:':song.id==='sidestep'?'short11:':'short8:')+song.id,label:song.title+(classic?' · 经典':grooves.has(song.id)?' · 原谱':'')}
    })
  })
  if(save.festival!==false && save.lastPremiere!==127){
    save.selectedSong=festival[0].id
    save.festivalSelection=festival[0].id
    save.lastPremiere=127
  }
  if(save.festival===true)SONGS=festival
  selectLibrary(save.festival!==false)
  club.checkLink()
})()
