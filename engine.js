'use strict'
;((root, factory) => {
  if (typeof module === 'object' && module.exports) module.exports = factory()
  else root.BunsEngine = factory()
})(typeof globalThis !== 'undefined' ? globalThis : window, () => {
  const GREAT_MS = 38
  const GOOD_MS = 85
  const MISS_MS = 130
  const DOUBLE_BIG_MS = 45
  const SOUL_PASS = 80

  function isBig(type) {
    return type === 'bigDon' || type === 'bigKa'
  }
  function noteColor(type) {
    return type === 'don' || type === 'bigDon' ? 'don' : type === 'ka' || type === 'bigKa' ? 'ka' : 'roll'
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

  function calcGrade(stats) {
    if (stats.totalNotes > 0 && stats.great === stats.totalNotes) return 'S'
    if (stats.soul >= SOUL_PASS && stats.accuracy >= 95) return 'S'
    if (stats.soul >= SOUL_PASS && stats.accuracy >= 85) return 'A'
    if (stats.soul >= SOUL_PASS) return 'B'
    if (stats.soul >= 55) return 'C'
    return 'D'
  }

  function createSession(song, diffId = 'normal', options = {}) {
    const rawChart = (song.charts && song.charts[diffId]) || []
    const notes = rawChart.map(n => ({
      ...n,
      hit: false,
      missed: false,
      judgment: null,
      doubleHit: false,
      hitTime: null,
      rollHits: 0
    }))
    const singleNotes = notes.filter(n => n.type !== 'roll')
    const totalNotes = singleNotes.length
    const soulPerGreat = totalNotes > 0 ? 112 / totalNotes : 1
    const soulPerGood = soulPerGreat * 0.55
    const soulPerMiss = Math.max(1.2, soulPerGreat * 1.15)

    const offsetMs = Number(options.offsetMs) || 0
    const autoPlay = Boolean(options.autoPlay)

    const state = {
      song,
      diffId,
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
      gogo: false,
      lastJudge: null, // { kind, deltaMs, noteType, t }
      lastMissMs: -99999,
      lastHitMs: -99999,
      finished: false,
      _pendingBig: null, // { note, color, time }
      _lastAutoRollMs: -9999
    }

    function applyJudge(note, kind, deltaMs, songMs, bigBonus = false) {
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
      const mult = comboMultiplier(state.combo) * (gogo ? 1.2 : 1) * (isBig(note.type) ? (bigBonus ? 2 : 1.35) : 1)
      const points = Math.round(base * mult)
      state.score += points
      state.lastHitMs = songMs
      state.lastJudge = { kind, deltaMs, noteType: note.type, t: songMs, bigBonus }
      return { kind, note, points, combo: state.combo, gogo, bigBonus }
    }

    function getActiveRoll(adjMs) {
      for (const note of notes) {
        if (note.type === 'roll' && adjMs >= note.time - 25 && adjMs <= note.endTime + 35) return note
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
        state.soul = Math.min(100, state.soul + 0.35)
        state.lastHitMs = rawSongMs
        return { kind: 'roll', note: roll, points: pts, combo: state.combo, gogo, color }
      }

      // 3. Find earliest unhit single note inside MISS_MS window
      let candidate = null
      let bestDelta = Infinity
      for (const note of notes) {
        if (note.type === 'roll' || note.hit || note.missed) continue
        const d = adjMs - note.time
        if (d < -MISS_MS) break
        if (Math.abs(d) <= MISS_MS) {
          if (Math.abs(d) < Math.abs(bestDelta)) {
            candidate = note
            bestDelta = d
          }
        }
      }
      if (!candidate) return { kind: 'empty', color, points: 0, combo: state.combo, gogo }

      const absD = Math.abs(bestDelta)
      const wantColor = noteColor(candidate.type)
      if (wantColor !== color) {
        return applyJudge(candidate, 'miss', bestDelta, rawSongMs)
      }

      if (absD <= GREAT_MS) {
        const res = applyJudge(candidate, 'great', bestDelta, rawSongMs)
        if (isBig(candidate.type)) state._pendingBig = { note: candidate, color, time: adjMs }
        return res
      }
      if (absD <= GOOD_MS) {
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
            if (adjMs >= note.time && adjMs <= note.endTime && rawSongMs - state._lastAutoRollMs >= 95) {
              state._lastAutoRollMs = rawSongMs
              const r = hit(note.rollHits % 2 === 0 ? 'don' : 'ka', rawSongMs)
              if (r) events.push(r)
            }
            continue
          }
          if (!note.hit && !note.missed && adjMs >= note.time) {
            const col = noteColor(note.type)
            const r = hit(col, note.time + state.offsetMs)
            if (r) events.push(r)
          }
        }
      } else {
        for (const note of notes) {
          if (note.type === 'roll' || note.hit || note.missed) continue
          if (adjMs - note.time > MISS_MS) {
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
      const passed = soul >= SOUL_PASS
      const grade = calcGrade({ totalNotes: state.totalNotes, great: state.great, soul, accuracy })
      return {
        songId: song.id,
        diffId,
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
    GREAT_MS,
    GOOD_MS,
    MISS_MS,
    DOUBLE_BIG_MS,
    SOUL_PASS,
    isBig,
    noteColor,
    isGogo,
    calcGrade,
    createSession
  }
})
