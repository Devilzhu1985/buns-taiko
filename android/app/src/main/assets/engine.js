'use strict'
;((root, factory) => {
  if (typeof module === 'object' && module.exports) module.exports = factory()
  else root.BunsEngine = factory()
})(typeof globalThis !== 'undefined' ? globalThis : window, () => {
  const JUDGMENTS = {
    relaxed: {
      id: 'relaxed',
      label: '休闲宽松（推荐）',
      great: 65,
      good: 130,
      miss: 185,
      soulPass: 70,
      missPenaltyFactor: 0.72
    },
    arcade: {
      id: 'arcade',
      label: '街机标准',
      great: 42,
      good: 95,
      miss: 140,
      soulPass: 80,
      missPenaltyFactor: 1.05
    }
  }

  const GREAT_MS = JUDGMENTS.relaxed.great
  const GOOD_MS = JUDGMENTS.relaxed.good
  const MISS_MS = JUDGMENTS.relaxed.miss
  // Leave a lift and retap window, even if the first strike was slightly late.
  function holdDuration(song,n,next){
    const room=(next?.time??song.durationMs)-n.time
    return Math.round(Math.max(180,Math.min(320,(song.beatMs||500)/2,room-205)))
  }
  const SOUL_PASS = JUDGMENTS.relaxed.soulPass

  function isBig(type) {
    return type === 'bigDon' || type === 'bigKa'
  }
  function noteColor(type) {
    if (type === 'ding') return 'ding'
    return type === 'don' || type === 'bigDon' ? 'don' : type === 'ka' || type === 'bigKa' ? 'ka' : 'roll'
  }

  function mediaTime(song,t){
    return song?.loopMs&&t>=song.practiceAt?song.practiceAt+(t-song.practiceAt)%song.loopMs:t
  }
  function isGogo(song, songMs) {
    songMs=mediaTime(song,songMs)
    if (!song || !song.gogoRanges) return false
    for (const [a, b] of song.gogoRanges) {
      if (songMs >= a && songMs <= b) return true
    }
    return false
  }

  function comboMultiplier(combo) {
    if (combo >= 100) return 1.8
    if (combo >= 50) return 1.5
    if (combo >= 30) return 1.3
    if (combo >= 10) return 1.1
    return 1.0
  }

  function calcGrade(stats, soulPass = SOUL_PASS) {
    if (stats.totalNotes > 0 && stats.great === stats.totalNotes) return 'S'
    if (stats.soul >= soulPass && stats.accuracy >= 95) return 'S'
    if (stats.soul >= soulPass && stats.accuracy >= 84) return 'A'
    if (stats.soul >= soulPass) return 'B'
    if (stats.soul >= Math.max(45, soulPass - 25)) return 'C'
    return 'D'
  }

  // The audio clock can advance in blocks while Android draws at 60/90/120 Hz.
  // Project a frame from vsync, slowly trim its phase against the heard sample.
  // This clock is strictly visual: inputs, scoring, interruptions and MV seeks
  // always use the original audio timestamps.
  function createLaneClock(){
    let lastFrame=NaN,position=0
    return function advance(frame,sampledAt,audio,speed=1){
      const dt=frame-lastFrame
      lastFrame=frame
      const target=audio-speed*Math.max(0,Math.min(32,sampledAt-frame))
      const step=dt*speed
      const error=target-(position+step)
      // Re-anchor on start, large jumps and after a long frame, not on a single
      // repeated timestamp. Bound free-running if audio stalls in the foreground.
      if(!Number.isFinite(dt)||dt<0||dt>150||Math.abs(error)>150*speed)return position=target
      const trim=error*(1-Math.exp(-dt/170))
      const limit=step*.055
      const next=position+step+Math.max(-limit,Math.min(limit,trim))
      return position=Math.max(position,Math.min(next,audio+32*speed))
    }
  }

  // Find two adjacent measures with the largest concentration of broken
  // combos. Keep the recorded grid absolute, including rubato and pickups.
  function lessonFor(s){
    const song=s.song, grid=song.grid
    const bars=new Map()
    for(const n of s.notes){
      const loss=n.missed?5:n.judgment==='good'?1:0
      if(!loss)continue
      const b=Math.floor(n.beat/8)
      for(const k of [b,b-1])if(k>=0&&(grid[8*k+15]!=null||k===Math.max(0,b-1)))
        bars.set(k,(bars.get(k)||0)+loss)
    }
    if(!bars.size)return null
    const notes=song.charts[s.diffId]
    let start,score=-1,line
    for(const [bar,loss] of bars){
      const group=notes.filter(n=>n.beat>=bar*8&&n.beat<bar*8+16)
      const value=loss+Math.min(.9,group.length*.04)
      if(value>score){score=value;line=group;start=bar*8}
    }
    const at=grid[start],last=line.at(-1)
    const end=Math.max(last.endTime||last.time,grid[start+16]??song.durationMs)
    return {...song,dance:null,recordingMs:song.durationMs,charts:{[s.diffId]:line},practiceAt:at,
      loopMs:end-at,practiceBeat:start,
      cueAt:at-Math.max(1700,song.beatMs*3),durationMs:Math.max(end+160,last.time+650)}
  }
  function createSession(song, diffId = 'easy', options = {}) {
    const judgeMode = options.judgeMode === 'arcade' ? 'arcade' : 'relaxed'
    const preset = JUDGMENTS[judgeMode]
    const easyBoost = judgeMode!=='arcade'&&diffId==='easy'?15:0
    const greatMs = preset.great + easyBoost
    const goodMs = preset.good + easyBoost
    const missMs = preset.miss + easyBoost
    const soulPass = preset.soulPass
    const anyColorEasy = judgeMode === 'relaxed' && diffId === 'easy'
    const chordMs = judgeMode==='arcade'?65:diffId==='easy'?130:105

    const rawChart = (song.charts && song.charts[diffId]) || []
    const repeating=options.loop&&song.loopMs&&!options.autoPlay
    const copyNotes=(shift=0)=>rawChart.map((n,i) => ({
      ...n,time:n.time+shift,...(n.endTime!=null?{endTime:n.endTime+shift}:{}),
      hit: false,
      pressed: n.pads ? [] : null,
      missed: false,
      judgment: null,
      holdMs: isBig(n.type)?holdDuration(song,n,rawChart[i+1]):0,
      hitTime: null,
      rollHits: 0
    }))
    const notes=copyNotes()
    const singleNotes = notes.filter(n => n.type !== 'roll')
    const rolls=notes.filter(n=>n.type==='roll')
    const totalNotes = singleNotes.length
    const soulPerGreat = totalNotes > 0 ? 118 / totalNotes : 1
    const soulPerGood = soulPerGreat * 0.68
    const soulPerMiss = Math.max(0.8, soulPerGreat * preset.missPenaltyFactor)

    const offsetMs = Number(options.offsetMs) || 0
    const autoPlay = Boolean(options.autoPlay)

    const state = {
      song,
      diffId,
      judgeMode,
      greatMs,
      goodMs,
      missMs,
      soulPass,
      notes,
      firstPending:0,
      labels:{don:'咚',ding:'叮',ka:'咔'},
      totalNotes,
      offsetMs,
      autoPlay,
      touchMode: Boolean(options.touchMode),
      score: 0,
      combo: 0,
      maxCombo: 0,
      great: 0,
      good: 0,
      miss: 0,
      rollHits: 0,
      soul: 0,
      // Arrangement is independent of the pass gauge. A single slip should
      // never mute the groove or erase a whole song's worth of progress.
      energy: 0,
      peakEnergy: 0,
      cleanRun: 0,
      slips: 0,
      sunshine: .48,
      caution: '',
      cautionUntil: -1,
      flourish: 0,
      gogo: false,
      lastJudge: null,
      lastMissMs: -99999,
      lastHitMs: -99999,
      finished: false,
      hold: null,
      bursts: 0,
      totalBig: notes.filter(n=>n.holdMs).length,
      _lastAutoRollMs: -9999
    }

    function react(note, kind, delta, time, wrong) {
      // River weather tracks recent hits even when the player fixes the music mix.
      if(song.id==='river'){
        // A single slip should leave a sunny shot intact. Sustained mistakes
        // move through overcast towards mist, with a gentler recovery.
        const delta=kind==='miss'?(state.slips?-.22:-.11):wrong?-.04:kind==='great'?.058:.035
        state.sunshine=Math.max(0,Math.min(1,state.sunshine+delta))
      }
      if(kind==='miss'){
        state.cleanRun=0
        state.slips++
        state.energy=Math.max(0,state.energy-(state.slips>1?.145:.091))
        const color=noteColor(note.type)
        state.caution=note.releasedEarly?(note.flick?'按下后划一下':'按住到圈满'):note.pads?'同拍一起敲':wrong&&song.id==='river'?({don:'红色敲鼓',ding:'金色拨弦',ka:'蓝色清鼓'})[color]:
          wrong?({don:'红色',ding:'金色',ka:'蓝色'})[color]+'敲'+state.labels[color]:
          delta < 0?'稍慢一点':delta<=missMs?'稍快一点':'跟着光圈敲'
        state.cautionUntil=time+Math.min(1350,(song.beatMs||500)*2.2)
      }else{
        const great=kind==='great'
        state.cleanRun=great?state.cleanRun+1:0
        state.slips=0
        if(great)state.cautionUntil=-1
        if(wrong){
          state.caution=({don:'要敲红鼓',ka:'要敲蓝鼓',ding:'要敲金鼓'})[noteColor(note.type)]
          state.cautionUntil=time+Math.min(950,song.beatMs*1.6)
        }
        // Compensate for the number of taps per phrase on each difficulty.
        const step={easy:.051,normal:.037,hard:.027,master:.023}[diffId]
        const change=great ? 1+Math.min(6,state.cleanRun)*.045 : wrong?-.14:.32
        state.energy=Math.max(0,Math.min(1,state.energy+step*change))
        state.peakEnergy=Math.max(state.energy,state.peakEnergy)
        if(state.energy>=.78)state.flourish++
      }
    }
    // Keep the last unresolved hit and the upcoming pass in one time domain.
    // A chord, early tap or swipe can cross the seam without losing its owner.
    let retired=0
    function appendPass(pass){
      for(const note of copyNotes(pass*song.loopMs)){
        notes.push(note)
        if(note.type==='roll')rolls.push(note)
      }
    }
    if(repeating)appendPass(1)
    function applyJudge(note, kind, deltaMs, songMs, bigBonus = false, wrongColorSoft = false) {
      react(note,kind,deltaMs,songMs,wrongColorSoft)
      note.hit = kind !== 'miss'
      note.missed = kind === 'miss'
      note.judgment = kind
      note.hitTime = songMs
      const gogo = isGogo(song, bigBonus ? note.time : songMs)
      if(bigBonus)state.bursts++

      if (kind === 'miss') {
        state.miss += 1
        state.combo = 0
        state.soul = Math.max(0, state.soul - soulPerMiss)
        state.lastMissMs = songMs
        state.lastJudge = { kind: 'miss', deltaMs, noteType: note.type, t: songMs }
        return { kind: 'miss', note, points: 0, combo: 0, gogo, bigBonus: false }
      }

      state.combo += 1
      if (state.combo > state.maxCombo) state.maxCombo = state.combo
      if (kind === 'great') {
        state.great += 1
        state.soul = Math.min(100, state.soul + soulPerGreat)
      } else {
        state.good += 1
        state.soul = Math.min(100, state.soul + soulPerGood)
      }

      const base = kind === 'great' ? 1000 : 500
      const mult = comboMultiplier(state.combo) * (gogo ? 1.2 : 1) * (note.pads ? 1.75 : bigBonus ? 2 : 1)
      const points = Math.round(base * mult)
      state.score += points
      state.lastHitMs = songMs
      state.lastJudge = { kind, deltaMs, noteType: note.type, t: songMs, bigBonus, wrongColorSoft }
      return { kind, note, points, combo: state.combo, gogo, bigBonus, wrongColorSoft }
    }

    function getActiveRoll(adjMs) {
      for (const note of rolls) {
        if (adjMs >= note.time - 30 && adjMs <= note.endTime + 45) return note
      }
      return null
    }

    // Judge on contact. A touch must move, whereas a physical key uses the
    // original hold. Only the contact that started this note can finish it.
    function resolveHold(time, released=false, swiped=false){
      const h=state.hold
      if(!h)return null
      const full=h.flick?swiped && time<=h.until:time>=h.until
      if(!released&&!full&&time<h.until)return null
      state.hold=null
      h.note.releasedEarly=!full
      const result=applyJudge(h.note,full?h.grade:'miss',h.delta,full&&!h.flick?h.until:time,full)
      result.color=h.color
      if(full&&h.note.flick)result.angle=h.angle??-Math.PI*.32
      return result
    }
    function slide(input,time,x,y){
      const h=state.hold
      if(!h?.flick||input!==h.input||state.autoPlay||time<h.start)return null
      const dx=x-h.flick.x,dy=y-h.flick.y
      const distance=Math.hypot(dx,dy)
      if(!Number.isFinite(distance))return null
      h.progress=Math.min(1,distance/h.flick.threshold)
      h.angle=Math.atan2(dy,dx)
      return resolveHold(time,false,h.progress>=1)
    }
    function release(input,time){
      if(!state.hold||state.hold.input!==input||state.autoPlay)return null
      return resolveHold(time,true)
    }
    function closest(adjMs){
      // 3. Find closest unhit single note inside missMs window
      let candidate = null
      let bestDelta = Infinity
      for(let i=state.firstPending;i<notes.length;i++){
        const note=notes[i]
        if (note.type === 'roll' || note.hit || note.missed || note===state.hold?.note) continue
        const d = adjMs - note.time
        if (d < -missMs) break
        if (Math.abs(d) <= missMs) {
          if (Math.abs(d) < Math.abs(bestDelta)) {
            candidate = note
            bestDelta = d
          }
        }
      }
      return {candidate,bestDelta}
    }
    // Only a physical crossing into the other right pad can call this.
    // Ignore stray travel between notes, with the same timing as a tap.
    function canGlide(color,rawSongMs){
      if(state.finished||state.autoPlay||(color!=='ka'&&color!=='ding'))return false
      const t=rawSongMs-state.offsetMs
      const {candidate:n,bestDelta}=closest(t)
      if(!n||Math.abs(bestDelta)>goodMs||getActiveRoll(t))return false
      if(n.pads)return n.pads[1]===color&&!n.pressed.includes(color)&&(!n.pressed.length||t-n.firstPad<=chordMs)
      return noteColor(n.type)===color
    }
    function hit(color, rawSongMs, input=color, contact=null) {
      if (state.finished) return null
      const adjMs = rawSongMs - state.offsetMs
      const gogo = isGogo(song, rawSongMs)
      if(state.hold && (!state.hold.flick || state.hold.input===input))return {kind:'empty',color,points:0,combo:state.combo,gogo}

      // 2. Check active golden roll
      const roll = getActiveRoll(adjMs)
      if (roll) {
        roll.rollHits += 1
        state.rollHits += 1
        const pts = Math.round(150 * (gogo ? 1.2 : 1))
        state.score += pts
        state.soul = Math.min(100, state.soul + 0.45)
        state.lastHitMs = rawSongMs
        return { kind: 'roll', note: roll, points: pts, combo: state.combo, gogo, color }
      }

      const {candidate,bestDelta}=closest(adjMs)
      if (!candidate || (state.hold && (candidate.holdMs || Math.abs(bestDelta)>goodMs))) return { kind: 'empty', color, points: 0, combo: state.combo, gogo }

      const absD = Math.abs(bestDelta)
      // A stacked symbol is one judgment. Distinct drums can arrive in any order.
      // Judge its least accurate tap so that a spread cannot turn into a perfect hit.
      if(candidate.pads){
        const n=candidate
        if(!n.pads.includes(color) || absD>goodMs || (n.pressed.length && adjMs-n.firstPad>chordMs))
          return applyJudge(n,'miss',bestDelta,rawSongMs,false,true)
        if(!n.pressed.length){n.firstPad=adjMs;n.worst=bestDelta}
        if(!n.pressed.includes(color)){
          n.pressed.push(color)
          if(absD>Math.abs(n.worst))n.worst=bestDelta
        }
        if(n.pressed.length<n.pads.length)return {kind:'partial',note:n,color,points:0}
        return applyJudge(n,Math.abs(n.worst)<=greatMs?'great':'good',n.worst,rawSongMs)
      }
      const wantColor = noteColor(candidate.type)
      if (wantColor !== color) {
        if (!candidate.holdMs && anyColorEasy && absD<=goodMs) {
          // Beginner-friendly relaxed Easy: downgrade wrong drum color to Good instead of breaking combo
          return applyJudge(candidate, 'good', bestDelta, rawSongMs, false, true)
        }
        return applyJudge(candidate, 'miss', bestDelta, rawSongMs, false, true)
      }

      if(absD>goodMs)return applyJudge(candidate,'miss',bestDelta,rawSongMs)
      const grade=absD<=greatMs?'great':'good'
      if(candidate.holdMs){
        const flick=contact && !autoPlay?contact:null
        // Reserve the following beat, even on a late attack. A quick flick
        // commits immediately and never waits for pointerup.
        const next=notes[notes.indexOf(candidate)+1]
        const deadline=next?next.time+state.offsetMs-(isBig(next.type)?goodMs+1:35):song.durationMs-1
        const until=flick?Math.min(rawSongMs+320,deadline):rawSongMs+(state.touchMode&&autoPlay?95:candidate.holdMs)
        candidate.flick=!!flick||state.touchMode&&autoPlay
        state.hold={note:candidate,color,input,grade,delta:bestDelta,start:rawSongMs,until,flick,progress:0}
        return {kind:'hold',note:candidate,color,points:0,combo:state.combo}
      }
      return applyJudge(candidate,grade,bestDelta,rawSongMs)
    }

    function update(rawSongMs) {
      const events = []
      const adjMs = rawSongMs - state.offsetMs
      state.gogo = isGogo(song, rawSongMs)

      const burst=resolveHold(rawSongMs)
      if(burst)events.push(burst)

      if (state.autoPlay) {
        for(let i=state.firstPending;i<notes.length;i++){
          const note=notes[i]
          if(note.time>adjMs)break
          if (note.type === 'roll') {
            const spacing=(song.beatMs||480)/4
            while (adjMs >= note.time+note.rollHits*spacing && note.time+note.rollHits*spacing <= note.endTime+.01) {
              const r = hit(note.rollHits % 2 === 0 ? 'don' : 'ka', note.time+note.rollHits*spacing+state.offsetMs)
              if(r?.kind!=='roll')break
              if (r) events.push(r)
            }
            continue
          }
          if (!note.hit && !note.missed && note!==state.hold?.note && adjMs >= note.time) {
            for (const col of note.pads || [noteColor(note.type)]) {
              const r = hit(col, note.time + state.offsetMs)
              if (r && r.kind!=='partial') events.push(r)
              // A delayed frame can span both attack and completion.
              if(r?.kind==='hold'){
                const done=resolveHold(rawSongMs)
                if(done)events.push(done)
              }
            }
          }
        }
      } else {
        for(let i=state.firstPending;i<notes.length;i++){
          const note=notes[i]
          if(note.time>adjMs+goodMs)break
          if (note.type === 'roll' || note.hit || note.missed || note===state.hold?.note) continue
          if (adjMs - note.time > missMs || (note.pressed?.length && adjMs-note.firstPad>chordMs)) {
            events.push(applyJudge(note, 'miss', adjMs - note.time, rawSongMs))
          }
        }
      }

      // Chart order is chronological. Advance only past resolved notes.
      // An unfinished swipe or chord must remain eligible on the next frame.
      while(state.firstPending<notes.length){
        const n=notes[state.firstPending]
        if(!n.hit&&!n.missed&&!(n.type==='roll'&&adjMs>n.endTime+45))break
        state.firstPending++
      }
      if(repeating){
        const len=rawChart.length
        if(len&&state.firstPending>=len&&rawSongMs>=song.practiceAt+(retired+1)*song.loopMs){
          const done=notes.splice(0,len)
          state.firstPending-=len
          rolls.splice(0,done.filter(n=>n.type==='roll').length)
          state.lastHits=done.filter(n=>n.hit).length+'/'+totalNotes
          state.completed=++retired
          appendPass(retired+1)
        }
      }else if(rawSongMs>=song.durationMs)state.finished=true
      return events
    }

    function getSummary() {
      const total = state.totalNotes || 1
      const accuracy = Math.round(((state.great + state.good * 0.5) / total) * 1000) / 10
      const soul = Math.round(state.soul * 10) / 10
      const fullCombo = state.miss === 0 && state.great + state.good === state.totalNotes && state.totalNotes > 0
      const allGreat = state.great === state.totalNotes && state.totalNotes > 0
      const passed = soul >= soulPass
      const grade = calcGrade({ totalNotes: state.totalNotes, great: state.great, soul, accuracy }, soulPass)
      return {
        songId: song.id,
        diffId,
        judgeMode,
        soulPass,
        score: state.score,
        great: state.great,
        good: state.good,
        miss: state.miss,
        rollHits: state.rollHits,
        maxCombo: state.maxCombo,
        totalNotes: state.totalNotes,
        soul,
        accuracy,
        passed,
        fullCombo,
        allGreat,
        grade
      }
    }

    return { state, hit, canGlide, slide, release, pollHold:time=>resolveHold(time), update, getSummary }
  }

  return {
    JUDGMENTS,
    GREAT_MS,
    GOOD_MS,
    MISS_MS,
    holdDuration,
    SOUL_PASS,
    isBig,
    noteColor,
    isGogo,
    calcGrade,
    createLaneClock,lessonFor,mediaTime,
    createSession
  }
})
