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
  const DOUBLE_BIG_MS = 65
  const SOUL_PASS = JUDGMENTS.relaxed.soulPass

  function isBig(type) {
    return type === 'bigDon' || type === 'bigKa'
  }
  function noteColor(type) {
    if (type === 'ding') return 'ding'
    return type === 'don' || type === 'bigDon' ? 'don' : type === 'ka' || type === 'bigKa' ? 'ka' : 'roll'
  }

  // Keep the classic timing and roll lengths. Voice each repeated two-bar phrase the same way.
  function arrangeClassic(song) {
    const charts = {}
    for (const [diff, notes] of Object.entries(song.charts)) {
      charts[diff] = notes.map((note,i) => {
        if (note.type === 'roll') return note
        const slot = (note.beat-8)%16
        const space = note.time-(notes[i-1]?.endTime ?? notes[i-1]?.time ?? -1000)
        const hook=song.reprises.some(bar=>note.beat>=bar*8 && note.beat<bar*8+16)
        const downbeat=slot===0 && space>=245 && !hook
        if (downbeat && (isGogo(song,note.time) || (note.beat%64===40 && note.beat>72))) {
          const pads=diff==='hard' && isGogo(song,note.time)?['don','ding','ka']:['don','ka']
          return {...note,type:pads[0],pads}
        }
        if (slot===12 || (slot===6 && diff!=='easy')) return {...note,type:'ding'}
        return note
      })
    }
    return {...song,charts}
  }

  function isGogo(song, songMs) {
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

  function createSession(song, diffId = 'easy', options = {}) {
    const judgeMode = options.judgeMode === 'arcade' ? 'arcade' : 'relaxed'
    const preset = JUDGMENTS[judgeMode]
    const easyBoost = judgeMode === 'relaxed' && diffId === 'easy' ? 15 : 0
    const greatMs = preset.great + easyBoost
    const goodMs = preset.good + easyBoost
    const missMs = preset.miss + easyBoost
    const soulPass = preset.soulPass
    const anyColorEasy = judgeMode === 'relaxed' && diffId === 'easy'
    const chordMs = judgeMode==='arcade'?65:diffId==='easy'?130:105

    const rawChart = (song.charts && song.charts[diffId]) || []
    const notes = rawChart.map(n => ({
      ...n,
      hit: false,
      pressed: n.pads ? [] : null,
      missed: false,
      judgment: null,
      doubleHit: false,
      hitTime: null,
      rollHits: 0
    }))
    const singleNotes = notes.filter(n => n.type !== 'roll')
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
      totalNotes,
      offsetMs,
      autoPlay,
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
      caution: '',
      cautionUntil: -1,
      flourish: 0,
      gogo: false,
      lastJudge: null,
      lastMissMs: -99999,
      lastHitMs: -99999,
      finished: false,
      _pendingBig: null,
      _lastAutoRollMs: -9999
    }

    function react(note, kind, delta, time, wrong) {
      if(kind==='miss'){
        state.cleanRun=0
        state.slips++
        state.energy=Math.max(0,state.energy-(state.slips>1?.145:.091))
        const color=noteColor(note.type)
        state.caution=note.pads?'同拍一起敲':wrong?(color==='don'?'红色敲咚':color==='ding'?'金色敲叮':'蓝色敲咔'):
          delta < 0?'稍慢一点':delta<=missMs?'稍快一点':'跟着光圈敲'
        state.cautionUntil=time+Math.min(1350,(song.beatMs||500)*2.2)
      }else{
        const great=kind==='great'
        state.cleanRun=great?state.cleanRun+1:0
        state.slips=0
        if(great)state.cautionUntil=-1
        // Compensate for the number of taps per phrase on each difficulty.
        const step=diffId==='easy'?.051:diffId==='normal'?.037:.027
        const change=great ? 1+Math.min(6,state.cleanRun)*.045 : wrong?-.14:.32
        state.energy=Math.max(0,Math.min(1,state.energy+step*change))
        state.peakEnergy=Math.max(state.energy,state.peakEnergy)
        if(state.energy>=.78)state.flourish++
      }
    }
    function applyJudge(note, kind, deltaMs, songMs, bigBonus = false, wrongColorSoft = false) {
      react(note,kind,deltaMs,songMs,wrongColorSoft)
      note.hit = kind !== 'miss'
      note.missed = kind === 'miss'
      note.judgment = kind
      note.hitTime = songMs
      const gogo = isGogo(song, songMs)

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
      const mult = comboMultiplier(state.combo) * (gogo ? 1.2 : 1) * (note.pads ? (note.pads.length===3 ? 2.5 : 1.75) : isBig(note.type) ? (bigBonus ? 2 : 1.35) : 1)
      const points = Math.round(base * mult)
      state.score += points
      state.lastHitMs = songMs
      state.lastJudge = { kind, deltaMs, noteType: note.type, t: songMs, bigBonus, wrongColorSoft }
      return { kind, note, points, combo: state.combo, gogo, bigBonus, wrongColorSoft }
    }

    function getActiveRoll(adjMs) {
      for (const note of notes) {
        if (note.type === 'roll' && adjMs >= note.time - 30 && adjMs <= note.endTime + 45) return note
      }
      return null
    }

    function hit(color, rawSongMs) {
      if (state.finished) return null
      const adjMs = rawSongMs - state.offsetMs
      const gogo = isGogo(song, rawSongMs)

      // 1. Check active double-hit bonus window on a just-hit big note
      if (
        state._pendingBig &&
        state._pendingBig.color === color &&
        !state._pendingBig.note.doubleHit &&
        Math.abs(adjMs - state._pendingBig.time) <= DOUBLE_BIG_MS
      ) {
        const bn = state._pendingBig.note
        bn.doubleHit = true
        const bonus = Math.round(700 * comboMultiplier(state.combo) * (gogo ? 1.2 : 1))
        state.score += bonus
        state._pendingBig = null
        state.lastHitMs = rawSongMs
        state.lastJudge = { kind: 'great', deltaMs: 0, noteType: bn.type, t: rawSongMs, bigBonus: true }
        return { kind: 'bigBonus', note: bn, points: bonus, combo: state.combo, gogo, color }
      }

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

      // 3. Find closest unhit single note inside missMs window
      let candidate = null
      let bestDelta = Infinity
      for (const note of notes) {
        if (note.type === 'roll' || note.hit || note.missed) continue
        const d = adjMs - note.time
        if (d < -missMs) break
        if (Math.abs(d) <= missMs) {
          if (Math.abs(d) < Math.abs(bestDelta)) {
            candidate = note
            bestDelta = d
          }
        }
      }
      if (!candidate) return { kind: 'empty', color, points: 0, combo: state.combo, gogo }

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
        if (anyColorEasy) {
          // Beginner-friendly relaxed Easy: downgrade wrong drum color to Good instead of breaking combo
          return applyJudge(candidate, 'good', bestDelta, rawSongMs, false, true)
        }
        return applyJudge(candidate, 'miss', bestDelta, rawSongMs, false, true)
      }

      if (absD <= greatMs) {
        const res = applyJudge(candidate, 'great', bestDelta, rawSongMs)
        if (isBig(candidate.type)) state._pendingBig = { note: candidate, color, time: adjMs }
        return res
      }
      if (absD <= goodMs) {
        const res = applyJudge(candidate, 'good', bestDelta, rawSongMs)
        if (isBig(candidate.type)) state._pendingBig = { note: candidate, color, time: adjMs }
        return res
      }
      return applyJudge(candidate, 'miss', bestDelta, rawSongMs)
    }

    function update(rawSongMs) {
      const events = []
      const adjMs = rawSongMs - state.offsetMs
      state.gogo = isGogo(song, rawSongMs)

      if (state._pendingBig && adjMs - state._pendingBig.time > DOUBLE_BIG_MS + 10) {
        state._pendingBig = null
      }

      if (state.autoPlay) {
        for (const note of notes) {
          if (note.type === 'roll') {
            const spacing=(song.beatMs||480)/4
            while (adjMs >= note.time+note.rollHits*spacing && note.time+note.rollHits*spacing <= note.endTime+.01) {
              const r = hit(note.rollHits % 2 === 0 ? 'don' : 'ka', note.time+note.rollHits*spacing+state.offsetMs)
              if(r?.kind!=='roll')break
              if (r) events.push(r)
            }
            continue
          }
          if (!note.hit && !note.missed && adjMs >= note.time) {
            for (const col of note.pads || [noteColor(note.type)]) {
              const r = hit(col, note.time + state.offsetMs)
              if (r && r.kind!=='partial') events.push(r)
            }
          }
        }
      } else {
        for (const note of notes) {
          if (note.type === 'roll' || note.hit || note.missed) continue
          if (adjMs - note.time > missMs || (note.pressed?.length && adjMs-note.firstPad>chordMs)) {
            events.push(applyJudge(note, 'miss', adjMs - note.time, rawSongMs))
          }
        }
      }

      if (rawSongMs >= song.durationMs) state.finished = true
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

    return { state, hit, update, getSummary }
  }

  return {
    JUDGMENTS,
    GREAT_MS,
    GOOD_MS,
    MISS_MS,
    DOUBLE_BIG_MS,
    SOUL_PASS,
    isBig,
    noteColor,
    arrangeClassic,
    isGogo,
    calcGrade,
    createSession
  }
})
