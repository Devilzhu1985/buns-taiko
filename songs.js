'use strict'
;((root, factory) => {
  if (typeof module === 'object' && module.exports) module.exports = factory()
  else root.BunsSongs = factory()
})(typeof globalThis !== 'undefined' ? globalThis : window, () => {
  // MIDI helper: converts MIDI note number to frequency (Hz)
  const midiToHz = m => 440 * Math.pow(2, (m - 69) / 12)

  // Note names to MIDI helper for readable compositions
  const NOTE_BASE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }
  function n(name) {
    if (name == null || name === '-') return null
    const m = /^([A-G])([#b]?)(-?\d)$/.exec(name)
    if (!m) return null
    let v = NOTE_BASE[m[1]] + (Number(m[3]) + 1) * 12
    if (m[2] === '#') v += 1
    if (m[2] === 'b') v -= 1
    return v
  }

  function makeBeatClock(bpm, leadInBars = 2) {
    const beatMs = 60000 / bpm
    const barMs = beatMs * 4
    const leadInMs = Math.round(leadInBars * barMs)
    const t = (bar, beat = 0) => Math.round(leadInMs + (bar * 4 + beat) * beatMs)
    return { beatMs, barMs, leadInMs, t }
  }

  function pushNote(events, t, inst, midi, durSec, vel = 0.7) {
    if (midi == null) return
    events.push({ t, inst, midi, hz: midiToHz(midi), dur: durSec, vel })
  }

  function pushChord(events, t, inst, midis, durSec, vel = 0.35, strumMs = 0) {
    midis.forEach((m, i) => {
      if (m != null) pushNote(events, t + i * strumMs, inst, m, durSec, vel)
    })
  }

  function finalizeChart(notes, songEndMs) {
    // Sort by time, keep rolls separate from single notes where overlapping, deduplicate identical single timestamps
    const sorted = notes
      .filter(x => x && Number.isFinite(x.time) && x.time >= 0 && x.time <= songEndMs - 150)
      .map((x, idx) => ({ ...x, _i: idx }))
      .sort((a, b) => a.time - b.time || a._i - b._i)

    const out = []
    let lastSingleTime = -999
    let activeRollEnd = -999
    let id = 1
    for (const item of sorted) {
      if (item.type === 'roll') {
        if (item.endTime <= item.time + 220) continue
        if (item.time < activeRollEnd + 160) continue
        const end = Math.min(item.endTime, songEndMs - 200)
        out.push({ id: id++, type: 'roll', time: Math.round(item.time), endTime: Math.round(end) })
        activeRollEnd = end
      } else {
        if (item.time < activeRollEnd + 140) continue
        if (item.time - lastSingleTime < 95) continue
        out.push({ id: id++, type: item.type, time: Math.round(item.time) })
        lastSingleTime = item.time
      }
    }
    return out
  }

  function addCountIn(events, clock, leadInBars, woodInst = 'wood', kickInst = 'kick') {
    // Last bar before beat 0: 4 crisp count-in clicks
    const startBar = -leadInBars
    for (let b = 0; b < leadInBars * 4; b++) {
      const time = Math.round(clock.leadInMs + (startBar * 4 + b) * clock.beatMs)
      if (b >= (leadInBars - 1) * 4) {
        const isFirst = b % 4 === 0
        events.push({ t: time, inst: woodInst, midi: isFirst ? 84 : 79, hz: midiToHz(isFirst ? 84 : 79), dur: 0.08, vel: isFirst ? 0.85 : 0.6 })
      } else if (b % 2 === 0) {
        events.push({ t: time, inst: kickInst, midi: 42, hz: midiToHz(42), dur: 0.14, vel: 0.28 })
      }
    }
  }

  function addRoll(list, clock, bar, startBeat, durBeats) {
    list.push({
      type: 'roll',
      time: clock.t(bar, startBeat),
      endTime: clock.t(bar, startBeat + durBeats)
    })
  }

  // Pattern helper: e.g. 'D-K-D-k-' with 0.5 beat steps
  function addPattern(list, clock, bar, pat, stepBeats = 0.5, startBeat = 0) {
    for (let i = 0; i < pat.length; i++) {
      const ch = pat[i]
      if (ch === '-' || ch === ' ' || ch === '.') continue
      const map = { d: 'don', D: 'bigDon', k: 'ka', K: 'bigKa' }
      const type = map[ch]
      if (type) list.push({ type, time: clock.t(bar, startBeat + i * stepBeats) })
    }
  }

  // =========================================================================
  // 1. 夏夜祭典灯笼街 — 《花火太鼓祭》 128 BPM (D major Yo pentatonic)
  // =========================================================================
  function buildMatsuri() {
    const bpm = 128
    const leadInBars = 2
    const totalBars = 32
    const clock = makeBeatClock(bpm, leadInBars)
    const bs = clock.beatMs / 1000
    const events = []
    addCountIn(events, clock, leadInBars, 'wood', 'odaiko')

    // D Yo-scale: D E G A B D5 E5 G5 A5
    const chords = [
      ['D3', 'A3', 'D4'],
      ['G2', 'D3', 'G3'],
      ['A2', 'E3', 'A3'],
      ['D3', 'A3', 'D4']
    ]
    const verseMel = [
      [['D5', 0, 0.5], ['E5', 0.5, 0.5], ['G5', 1, 1], ['E5', 2, 0.5], ['D5', 2.5, 0.5], ['B4', 3, 1]],
      [['A4', 0, 0.5], ['B4', 0.5, 0.5], ['D5', 1, 1], ['B4', 2, 0.5], ['A4', 2.5, 0.5], ['G4', 3, 1]],
      [['E4', 0, 0.5], ['G4', 0.5, 0.5], ['A4', 1, 0.75], ['B4', 2, 0.5], ['D5', 2.5, 0.5], ['E5', 3, 1]],
      [['D5', 0, 1], ['B4', 1, 0.5], ['A4', 1.5, 0.5], ['D5', 2, 1.5]]
    ]
    const chorusMel = [
      [['G5', 0, 0.5], ['A5', 0.5, 0.5], ['G5', 1, 0.5], ['E5', 1.5, 0.5], ['D5', 2, 0.5], ['E5', 2.5, 0.5], ['G5', 3, 1]],
      [['A5', 0, 0.75], ['G5', 1, 0.5], ['E5', 1.5, 0.5], ['D5', 2, 1], ['B4', 3, 0.5], ['D5', 3.5, 0.5]],
      [['E5', 0, 0.5], ['G5', 0.5, 0.5], ['A5', 1, 1], ['B5', 2, 0.5], ['A5', 2.5, 0.5], ['G5', 3, 0.5], ['E5', 3.5, 0.5]],
      [['D5', 0, 0.5], ['E5', 0.5, 0.5], ['G5', 1, 0.5], ['A5', 1.5, 0.5], ['D6', 2, 1.5]]
    ]

    for (let bar = 0; bar < totalBars; bar++) {
      const isIntro = bar < 4
      const isVerse1 = bar >= 4 && bar < 10
      const isBridge = bar >= 10 && bar < 12
      const isChorus1 = bar >= 12 && bar < 18
      const isInterlude = bar >= 18 && bar < 22
      const isChorus2 = bar >= 22 && bar < 30
      const isOutro = bar >= 30

      const ch = chords[bar % 4].map(n)
      const chT = clock.t(bar, 0)

      // Taiko & festival percussion groove
      if (isIntro) {
        events.push({ t: clock.t(bar, 0), inst: 'odaiko', midi: 38, hz: 73, dur: 0.35, vel: 0.85 })
        events.push({ t: clock.t(bar, 2), inst: 'shime', midi: 60, hz: 220, dur: 0.14, vel: 0.55 })
        if (bar % 2 === 1) {
          events.push({ t: clock.t(bar, 3), inst: 'wood', midi: 84, hz: 1046, dur: 0.08, vel: 0.55 })
          events.push({ t: clock.t(bar, 3.5), inst: 'wood', midi: 88, hz: 1318, dur: 0.08, vel: 0.55 })
        }
      } else {
        for (let b = 0; b < 4; b++) {
          const isDown = b === 0 || b === 2
          events.push({
            t: clock.t(bar, b),
            inst: isDown ? 'odaiko' : 'shime',
            midi: isDown ? 38 : 62,
            hz: isDown ? 73 : 240,
            dur: isDown ? 0.34 : 0.13,
            vel: isChorus1 || isChorus2 ? (isDown ? 0.92 : 0.68) : (isDown ? 0.72 : 0.48)
          })
          if (isChorus1 || isChorus2 || (isBridge && b >= 2)) {
            events.push({ t: clock.t(bar, b + 0.5), inst: 'shime', midi: 66, hz: 290, dur: 0.1, vel: 0.42 })
          }
        }
        // Hyoshigi clapper off-beats
        if (!isOutro) {
          events.push({ t: clock.t(bar, 1), inst: 'wood', midi: 86, hz: 1175, dur: 0.07, vel: isChorus1 || isChorus2 ? 0.55 : 0.34 })
          events.push({ t: clock.t(bar, 3), inst: 'wood', midi: 88, hz: 1318, dur: 0.07, vel: isChorus1 || isChorus2 ? 0.58 : 0.38 })
        }
      }

      // Warm drone pad
      pushChord(events, chT, 'pad', ch.slice(0, 2), bs * 3.8, isChorus1 || isChorus2 ? 0.2 : 0.13)

      // Shamisen arpeggio pulse
      if (!isOutro) {
        for (let s = 0; s < 4; s++) {
          const p = ch[s % ch.length] + (s === 3 ? 12 : 0)
          pushNote(events, clock.t(bar, s), 'shamisen', p, bs * 0.65, isIntro ? 0.36 : 0.42)
          if (isChorus1 || isChorus2 || isInterlude) {
            pushNote(events, clock.t(bar, s + 0.5), 'shamisen', ch[(s + 1) % ch.length] + 12, bs * 0.4, 0.28)
          }
        }
      }

      // Main melodies
      if (isIntro && bar >= 2) {
        const phrase = verseMel[bar % 4]
        for (const [note, beat, dur] of phrase) pushNote(events, clock.t(bar, beat), 'flute', n(note), dur * bs * 0.95, 0.42)
      } else if (isVerse1) {
        const phrase = verseMel[bar % 4]
        for (const [note, beat, dur] of phrase) {
          pushNote(events, clock.t(bar, beat), 'shamisen', n(note), dur * bs * 0.9, 0.66)
          if (bar >= 6) pushNote(events, clock.t(bar, beat), 'flute', n(note), dur * bs * 0.95, 0.34)
        }
      } else if (isBridge) {
        const rise = bar === 10 ? [['A4', 0, 1], ['B4', 1, 1], ['D5', 2, 1], ['E5', 3, 1]] : [['G5', 0, 1], ['A5', 1, 1], ['B5', 2, 1], ['D6', 3, 1]]
        for (const [note, beat, dur] of rise) pushNote(events, clock.t(bar, beat), 'flute', n(note), dur * bs, 0.56)
      } else if (isChorus1 || isChorus2) {
        const phrase = chorusMel[bar % 4]
        for (const [note, beat, dur] of phrase) {
          pushNote(events, clock.t(bar, beat), 'flute', n(note), dur * bs * 0.95, 0.56)
          pushNote(events, clock.t(bar, beat), 'shamisen', n(note) - 12, dur * bs * 0.85, 0.52)
        }
      } else if (isInterlude) {
        const phrase = verseMel[(bar + 2) % 4]
        for (const [note, beat, dur] of phrase) pushNote(events, clock.t(bar, beat), 'shamisen', n(note) + 12, dur * bs * 0.8, 0.48)
      } else if (isOutro) {
        if (bar === 30) {
          pushChord(events, chT, 'shamisen', ['D4', 'A4', 'D5'].map(n), bs * 3, 0.62, 35)
          pushNote(events, chT, 'flute', n('D5'), bs * 3.5, 0.55)
        } else {
          pushChord(events, chT, 'pad', ['D3', 'A3', 'D4', 'F#4'].map(n), bs * 4, 0.25)
          pushNote(events, chT, 'odaiko', 38, 0.9, 0.95)
        }
      }
    }

    const gogoRanges = [
      [clock.t(12, 0), clock.t(18, 0)],
      [clock.t(22, 0), clock.t(30, 0)]
    ]
    const barTimesMs = Array.from({ length: totalBars + 1 }, (_, i) => clock.t(i, 0))
    const durationMs = clock.t(totalBars, 2)

    // Charts derived directly from bar structure
    const easy = [], normal = [], hard = []
    for (let bar = 0; bar < totalBars; bar++) {
      if (bar < 4) {
        addPattern(easy, clock, bar, 'd---k---', 0.5)
        addPattern(normal, clock, bar, bar % 2 ? 'd-k-d-k-' : 'D---k-k-', 0.5)
        addPattern(hard, clock, bar, bar === 3 ? 'D-k-d-kk' : 'd-k-d-dk', 0.5)
      } else if (bar < 10) {
        addPattern(easy, clock, bar, bar % 2 === 0 ? 'd-d-k---' : 'd-k-d---', 0.5)
        addPattern(normal, clock, bar, bar % 2 === 0 ? 'd-d-k-d-' : 'ddk-d-k-', 0.5)
        addPattern(hard, clock, bar, bar % 2 === 0 ? 'ddk-ddk-' : 'dkd-kdk-', 0.5)
      } else if (bar === 10) {
        addRoll(easy, clock, bar, 0, 2.5)
        addRoll(normal, clock, bar, 0, 3)
        addRoll(hard, clock, bar, 0, 3.2)
      } else if (bar === 11) {
        addPattern(easy, clock, bar, 'D---K---', 0.5)
        addPattern(normal, clock, bar, 'd-k-D-K-', 0.5)
        addPattern(hard, clock, bar, 'dkdkD-K-', 0.5)
      } else if (bar < 18) {
        const b = bar - 12
        if (b === 5) {
          addRoll(easy, clock, bar, 1, 2)
          addPattern(normal, clock, bar, 'D-k-ddK-', 0.5)
          addPattern(hard, clock, bar, 'ddk-ddk-D-k-ddK-', 0.25)
        } else {
          addPattern(easy, clock, bar, b % 2 === 0 ? 'D-d-K---' : 'd-k-D---', 0.5)
          addPattern(normal, clock, bar, b % 2 === 0 ? 'D-dkd-K-' : 'ddk-ddk-', 0.5)
          addPattern(hard, clock, bar, b % 2 === 0 ? 'D-dkdkD-k-dkD---' : 'ddkkddkkD-k-K---', 0.25)
        }
      } else if (bar < 22) {
        if (bar === 21) {
          addRoll(easy, clock, bar, 0, 2.8)
          addRoll(normal, clock, bar, 0, 3.0)
          addRoll(hard, clock, bar, 0, 3.2)
        } else {
          addPattern(easy, clock, bar, 'd---k---', 0.5)
          addPattern(normal, clock, bar, 'd-kkd-k-', 0.5)
          addPattern(hard, clock, bar, 'dkk-dkd-kkd-k---', 0.25)
        }
      } else if (bar < 30) {
        const b = bar - 22
        if (b === 7) {
          addRoll(easy, clock, bar, 0, 2.5)
          addRoll(normal, clock, bar, 0, 2.8)
          addPattern(hard, clock, bar, 'dkdkddkkD-K-D---', 0.25)
        } else {
          addPattern(easy, clock, bar, b % 2 === 0 ? 'D-d-k-d-' : 'd-K-d-k-', 0.5)
          addPattern(normal, clock, bar, b % 2 === 0 ? 'D-k-ddk-' : 'ddk-D-K-', 0.5)
          addPattern(hard, clock, bar, b % 2 === 0 ? 'D-dkdkk-ddk-K---' : 'ddk-dkd-ddk-D-K-', 0.25)
        }
      } else if (bar === 30) {
        addPattern(easy, clock, bar, 'D-------', 0.5)
        addPattern(normal, clock, bar, 'D---D---', 0.5)
        addPattern(hard, clock, bar, 'D-k-D---', 0.5)
      } else {
        addPattern(easy, clock, bar, 'D-------', 0.5)
        addPattern(normal, clock, bar, 'D-------', 0.5)
        addPattern(hard, clock, bar, 'D-------', 0.5)
      }
    }

    return {
      id: 'matsuri',
      title: '花火太鼓祭',
      subtitle: '夏夜祭典灯笼街',
      genre: '和风祭典 · Taiko Pop',
      bpm,
      durationMs,
      leadInMs: clock.leadInMs,
      barTimesMs,
      gogoRanges,
      accent: '#ff6b4a',
      accent2: '#ffd452',
      bg: './assets/bg-matsuri.webp',
      audioUrl: null,
      offsetMs: 0,
      difficultyStars: { easy: 2, normal: 4, hard: 6 },
      musicEvents: events.sort((a, b) => a.t - b.t),
      charts: {
        easy: finalizeChart(easy, durationMs),
        normal: finalizeChart(normal, durationMs),
        hard: finalizeChart(hard, durationMs)
      }
    }
  }

  // =========================================================================
  // 2. 糖果甜品工坊 — 《糖霜马林巴》 116 BPM (C major bubbly pop)
  // =========================================================================
  function buildCandy() {
    const bpm = 116
    const leadInBars = 2
    const totalBars = 30
    const clock = makeBeatClock(bpm, leadInBars)
    const bs = clock.beatMs / 1000
    const events = []
    addCountIn(events, clock, leadInBars, 'wood', 'kick')

    // C - G - Am - F cheerful pop
    const prog = [
      { bass: 'C3', chord: ['C4', 'E4', 'G4'] },
      { bass: 'G2', chord: ['B3', 'D4', 'G4'] },
      { bass: 'A2', chord: ['C4', 'E4', 'A4'] },
      { bass: 'F2', chord: ['C4', 'F4', 'A4'] }
    ]
    const marimbaA = [
      [['E5', 0, 0.5], ['G5', 0.5, 0.5], ['C6', 1, 0.5], ['G5', 1.5, 0.5], ['E5', 2, 0.5], ['G5', 2.5, 0.5], ['A5', 3, 1]],
      [['G5', 0, 0.5], ['F5', 0.5, 0.5], ['E5', 1, 0.5], ['D5', 1.5, 0.5], ['B4', 2, 1], ['D5', 3, 1]],
      [['C5', 0, 0.5], ['E5', 0.5, 0.5], ['A5', 1, 0.75], ['G5', 2, 0.5], ['E5', 2.5, 0.5], ['C5', 3, 1]],
      [['F5', 0, 0.5], ['A5', 0.5, 0.5], ['C6', 1, 1], ['B5', 2, 0.5], ['A5', 2.5, 0.5], ['G5', 3, 1]]
    ]
    const marimbaB = [
      [['C6', 0, 0.5], ['B5', 0.5, 0.5], ['G5', 1, 0.5], ['E5', 1.5, 0.5], ['G5', 2, 0.5], ['A5', 2.5, 0.5], ['C6', 3, 1]],
      [['B5', 0, 0.5], ['G5', 0.5, 0.5], ['D5', 1, 0.5], ['G5', 1.5, 0.5], ['A5', 2, 0.5], ['B5', 2.5, 0.5], ['D6', 3, 1]],
      [['E6', 0, 0.5], ['C6', 0.5, 0.5], ['A5', 1, 0.5], ['C6', 1.5, 0.5], ['B5', 2, 0.5], ['G5', 2.5, 0.5], ['E5', 3, 1]],
      [['F5', 0, 0.5], ['A5', 0.5, 0.5], ['C6', 1, 0.5], ['D6', 1.5, 0.5], ['E6', 2, 1], ['C6', 3, 1]]
    ]

    for (let bar = 0; bar < totalBars; bar++) {
      const p = prog[bar % 4]
      const ch = p.chord.map(n)
      const isIntro = bar < 4
      const isVerse = bar >= 4 && bar < 10
      const isChorus1 = bar >= 10 && bar < 16
      const isBreak = bar >= 16 && bar < 20
      const isChorus2 = bar >= 20 && bar < 28
      const isOutro = bar >= 28

      // Pop drums
      if (!isOutro) {
        for (let b = 0; b < 4; b++) {
          if (b % 2 === 0 || isChorus1 || isChorus2) {
            events.push({ t: clock.t(bar, b), inst: 'kick', midi: 36, hz: 65, dur: 0.2, vel: isChorus1 || isChorus2 ? 0.72 : 0.55 })
          }
          if (b === 1 || b === 3) {
            events.push({ t: clock.t(bar, b), inst: 'clap', midi: 60, hz: 800, dur: 0.14, vel: isIntro ? 0.35 : 0.56 })
          }
          events.push({ t: clock.t(bar, b + 0.5), inst: 'hihat', midi: 78, hz: 5000, dur: 0.05, vel: isChorus1 || isChorus2 ? 0.38 : 0.25 })
        }
      }

      // Bouncy synth bass
      if (!isOutro) {
        const bMidi = n(p.bass)
        for (let b = 0; b < 4; b++) {
          const oct = b % 2 === 1 && (isChorus1 || isChorus2) ? 12 : 0
          pushNote(events, clock.t(bar, b), 'synthBass', bMidi + oct, bs * 0.65, isIntro ? 0.35 : 0.5)
        }
      }

      // Celesta twinkle arpeggios
      if (!isOutro) {
        for (let s = 0; s < 8; s++) {
          if (isIntro && s % 2 === 1) continue
          const note = ch[s % 3] + (s >= 4 ? 12 : 0)
          pushNote(events, clock.t(bar, s * 0.5), 'celesta', note, bs * 0.45, isChorus1 || isChorus2 ? 0.28 : 0.2)
        }
      }

      // Marimba lead
      if (isIntro && bar >= 2) {
        for (const [note, beat, dur] of marimbaA[bar % 4]) pushNote(events, clock.t(bar, beat), 'marimba', n(note), dur * bs * 0.8, 0.56)
      } else if (isVerse) {
        for (const [note, beat, dur] of marimbaA[bar % 4]) pushNote(events, clock.t(bar, beat), 'marimba', n(note), dur * bs * 0.8, 0.68)
      } else if (isChorus1 || isChorus2) {
        for (const [note, beat, dur] of marimbaB[bar % 4]) {
          pushNote(events, clock.t(bar, beat), 'marimba', n(note), dur * bs * 0.85, 0.72)
          pushNote(events, clock.t(bar, beat), 'celesta', n(note) + 12, dur * bs * 0.6, 0.22)
        }
        pushChord(events, clock.t(bar, 0), 'pad', ch, bs * 3.8, 0.16)
      } else if (isBreak) {
        pushChord(events, clock.t(bar, 0), 'pad', ch, bs * 3.8, 0.18)
        for (const [note, beat, dur] of marimbaA[(bar + 1) % 4]) {
          pushNote(events, clock.t(bar, beat), 'celesta', n(note), dur * bs * 0.75, 0.42)
        }
      } else if (isOutro) {
        if (bar === 28) pushChord(events, clock.t(bar, 0), 'marimba', ['C5', 'E5', 'G5', 'C6'].map(n), bs * 2.5, 0.62, 45)
        else pushChord(events, clock.t(bar, 0), 'celesta', ['C5', 'E5', 'G5', 'C6'].map(n), bs * 3.5, 0.45, 70)
      }
    }

    const gogoRanges = [
      [clock.t(10, 0), clock.t(16, 0)],
      [clock.t(20, 0), clock.t(28, 0)]
    ]
    const barTimesMs = Array.from({ length: totalBars + 1 }, (_, i) => clock.t(i, 0))
    const durationMs = clock.t(totalBars, 2)

    const easy = [], normal = [], hard = []
    for (let bar = 0; bar < totalBars; bar++) {
      if (bar < 4) {
        addPattern(easy, clock, bar, 'd---d---', 0.5)
        addPattern(normal, clock, bar, 'd-k-d---', 0.5)
        addPattern(hard, clock, bar, 'd-k-d-k-', 0.5)
      } else if (bar < 10) {
        if (bar === 9) {
          addRoll(easy, clock, bar, 0, 2.5)
          addRoll(normal, clock, bar, 0, 3)
          addRoll(hard, clock, bar, 0, 3.2)
        } else {
          addPattern(easy, clock, bar, bar % 2 === 0 ? 'd-d-k---' : 'd---k-d-', 0.5)
          addPattern(normal, clock, bar, bar % 2 === 0 ? 'd-k-ddk-' : 'dkd-k-d-', 0.5)
          addPattern(hard, clock, bar, bar % 2 === 0 ? 'ddk-d-k-ddk-----' : 'dkdkd-k-k-d-k---', 0.25)
        }
      } else if (bar < 16) {
        const b = bar - 10
        addPattern(easy, clock, bar, b % 2 === 0 ? 'D-k-d---' : 'd-k-K---', 0.5)
        addPattern(normal, clock, bar, b % 2 === 0 ? 'D-k-ddK-' : 'ddk-d-k-', 0.5)
        addPattern(hard, clock, bar, b % 2 === 0 ? 'D-k-ddk-K-d-ddk-' : 'ddk-dkd-D-k-kdk-', 0.25)
      } else if (bar < 20) {
        if (bar === 19) {
          addRoll(easy, clock, bar, 0, 2.5)
          addRoll(normal, clock, bar, 0, 2.8)
          addRoll(hard, clock, bar, 0, 3.0)
        } else {
          addPattern(easy, clock, bar, 'd---k---', 0.5)
          addPattern(normal, clock, bar, 'd-k-d-k-', 0.5)
          addPattern(hard, clock, bar, 'd-k-ddk-d-k-k---', 0.25)
        }
      } else if (bar < 28) {
        const b = bar - 20
        if (b === 7) {
          addRoll(easy, clock, bar, 0, 2.2)
          addRoll(normal, clock, bar, 0, 2.6)
          addRoll(hard, clock, bar, 0, 2.8)
        } else {
          addPattern(easy, clock, bar, b % 2 === 0 ? 'D-d-K---' : 'd-k-D---', 0.5)
          addPattern(normal, clock, bar, b % 2 === 0 ? 'D-dkd-K-' : 'ddk-D-k-', 0.5)
          addPattern(hard, clock, bar, b % 2 === 0 ? 'D-dkddk-K-dkddk-' : 'dkdkD-k-ddk-D---', 0.25)
        }
      } else {
        addPattern(easy, clock, bar, bar === 28 ? 'D-------' : 'K-------', 0.5)
        addPattern(normal, clock, bar, bar === 28 ? 'D---K---' : 'D-------', 0.5)
        addPattern(hard, clock, bar, bar === 28 ? 'D-k-K---' : 'D-------', 0.5)
      }
    }

    return {
      id: 'candy',
      title: '糖霜马林巴',
      subtitle: '糖果甜品工坊',
      genre: '甜系流行 · Marimba Pop',
      bpm,
      durationMs,
      leadInMs: clock.leadInMs,
      barTimesMs,
      gogoRanges,
      accent: '#ff7ec4',
      accent2: '#7cf2ff',
      bg: './assets/bg-candy.webp',
      audioUrl: null,
      offsetMs: 0,
      difficultyStars: { easy: 1, normal: 3, hard: 5 },
      musicEvents: events.sort((a, b) => a.t - b.t),
      charts: {
        easy: finalizeChart(easy, durationMs),
        normal: finalizeChart(normal, durationMs),
        hard: finalizeChart(hard, durationMs)
      }
    }
  }

  // =========================================================================
  // 3. 霓虹屋顶夏夜 — 《午夜汽水霓虹》 122 BPM (F major City Pop / Synthwave)
  // =========================================================================
  function buildNeon() {
    const bpm = 122
    const leadInBars = 2
    const totalBars = 32
    const clock = makeBeatClock(bpm, leadInBars)
    const bs = clock.beatMs / 1000
    const events = []
    addCountIn(events, clock, leadInBars, 'hihat', 'kick')

    // Royal road City Pop progression: Fmaj7 -> G6 -> Em7 -> Am7
    const prog = [
      { bass: 'F2', chord: ['F3', 'A3', 'C4', 'E4'] },
      { bass: 'G2', chord: ['G3', 'B3', 'D4', 'E4'] },
      { bass: 'E2', chord: ['E3', 'G3', 'B3', 'D4'] },
      { bass: 'A2', chord: ['A3', 'C4', 'E4', 'G4'] }
    ]
    const leadVerse = [
      [['A4', 0, 0.75], ['C5', 1, 0.5], ['E5', 1.5, 1], ['D5', 3, 1]],
      [['B4', 0, 0.75], ['D5', 1, 0.5], ['E5', 1.5, 1], ['G5', 3, 1]],
      [['G5', 0, 0.5], ['E5', 0.5, 0.5], ['D5', 1, 0.75], ['B4', 2, 0.5], ['D5', 2.5, 1]],
      [['C5', 0, 1], ['E5', 1, 0.5], ['G5', 1.5, 0.5], ['A5', 2, 1.5]]
    ]
    const leadChorus = [
      [['C6', 0, 0.5], ['A5', 0.5, 0.5], ['G5', 1, 0.5], ['A5', 1.5, 0.5], ['E5', 2, 1], ['G5', 3, 0.75]],
      [['B5', 0, 0.5], ['G5', 0.5, 0.5], ['E5', 1, 0.5], ['G5', 1.5, 0.5], ['D5', 2, 1], ['B4', 3, 0.75]],
      [['G5', 0, 0.5], ['A5', 0.5, 0.5], ['B5', 1, 0.75], ['D6', 2, 0.5], ['B5', 2.5, 0.5], ['A5', 3, 0.75]],
      [['A5', 0, 0.5], ['G5', 0.5, 0.5], ['E5', 1, 0.5], ['G5', 1.5, 0.5], ['A5', 2, 1.5]]
    ]

    for (let bar = 0; bar < totalBars; bar++) {
      const p = prog[bar % 4]
      const ch = p.chord.map(n)
      const isIntro = bar < 4
      const isVerse = bar >= 4 && bar < 12
      const isChorus1 = bar >= 12 && bar < 18
      const isBridge = bar >= 18 && bar < 22
      const isChorus2 = bar >= 22 && bar < 30
      const isOutro = bar >= 30

      // 80s City Pop drum groove
      if (!isOutro) {
        for (let b = 0; b < 4; b++) {
          events.push({ t: clock.t(bar, b), inst: 'kick', midi: 36, hz: 60, dur: 0.22, vel: isIntro ? 0.48 : 0.78 })
          if (b === 1 || b === 3) {
            events.push({ t: clock.t(bar, b), inst: 'snare', midi: 48, hz: 200, dur: 0.16, vel: isIntro ? 0.3 : 0.62 })
          }
          events.push({ t: clock.t(bar, b), inst: 'hihat', midi: 80, hz: 6500, dur: 0.04, vel: 0.22 })
          events.push({ t: clock.t(bar, b + 0.5), inst: 'hihat', midi: 82, hz: 7000, dur: 0.06, vel: isChorus1 || isChorus2 ? 0.42 : 0.28 })
        }
      }

      // Syncopated synth bassline
      if (!isOutro) {
        const b = n(p.bass)
        const bassBeats = isChorus1 || isChorus2 ? [[0, 0], [0.75, 12], [1.5, 0], [2, 0], [2.5, 12], [3.5, 7]] : [[0, 0], [1.5, 12], [2, 0], [3, 12]]
        for (const [bt, semi] of bassBeats) {
          pushNote(events, clock.t(bar, bt), 'synthBass', b + semi, bs * 0.48, isIntro ? 0.36 : 0.54)
        }
      }

      // Warm electric piano (Rhodes) chords
      if (!isOutro) {
        pushChord(events, clock.t(bar, 0), 'rhodes', ch, bs * 1.8, isChorus1 || isChorus2 ? 0.34 : 0.28, 12)
        if (!isIntro) pushChord(events, clock.t(bar, 2.5), 'rhodes', ch, bs * 1.3, 0.24, 10)
      }

      // Synthwave pad
      if (isChorus1 || isChorus2 || isBridge) {
        pushChord(events, clock.t(bar, 0), 'pad', ch.slice(0, 3), bs * 3.8, 0.18)
      }

      // Lead synth melody
      if (isVerse) {
        for (const [note, beat, dur] of leadVerse[bar % 4]) pushNote(events, clock.t(bar, beat), 'synthLead', n(note), dur * bs * 0.92, 0.5)
      } else if (isChorus1 || isChorus2) {
        for (const [note, beat, dur] of leadChorus[bar % 4]) pushNote(events, clock.t(bar, beat), 'synthLead', n(note), dur * bs * 0.95, 0.58)
      } else if (isBridge) {
        for (const [note, beat, dur] of leadVerse[(bar + 1) % 4]) pushNote(events, clock.t(bar, beat), 'rhodes', n(note) + 12, dur * bs * 0.85, 0.4)
      } else if (isOutro) {
        if (bar === 30) pushChord(events, clock.t(bar, 0), 'rhodes', ['F3', 'A3', 'C4', 'E4', 'G4'].map(n), bs * 4, 0.36, 40)
        else pushChord(events, clock.t(bar, 0), 'pad', ['F3', 'A3', 'C4', 'E4'].map(n), bs * 4, 0.22)
      }
    }

    const gogoRanges = [
      [clock.t(12, 0), clock.t(18, 0)],
      [clock.t(22, 0), clock.t(30, 0)]
    ]
    const barTimesMs = Array.from({ length: totalBars + 1 }, (_, i) => clock.t(i, 0))
    const durationMs = clock.t(totalBars, 2)

    const easy = [], normal = [], hard = []
    for (let bar = 0; bar < totalBars; bar++) {
      if (bar < 4) {
        addPattern(easy, clock, bar, 'd---k---', 0.5)
        addPattern(normal, clock, bar, 'd--kd---', 0.5)
        addPattern(hard, clock, bar, 'd-k-d-k-', 0.5)
      } else if (bar < 12) {
        if (bar === 11) {
          addRoll(easy, clock, bar, 0, 2.5)
          addRoll(normal, clock, bar, 0, 3)
          addRoll(hard, clock, bar, 0, 3.2)
        } else {
          addPattern(easy, clock, bar, bar % 2 === 0 ? 'd---k-d-' : 'd-d-k---', 0.5)
          addPattern(normal, clock, bar, bar % 2 === 0 ? 'd-dkk-d-' : 'dk-kd-k-', 0.5)
          addPattern(hard, clock, bar, bar % 2 === 0 ? 'd-k-ddk-k-d-k-d-' : 'ddk-k-d-dkdkk---', 0.25)
        }
      } else if (bar < 18) {
        const b = bar - 12
        addPattern(easy, clock, bar, b % 2 === 0 ? 'D-k-d---' : 'd-k-K---', 0.5)
        addPattern(normal, clock, bar, b % 2 === 0 ? 'D-dkk-D-' : 'dkdkD-K-', 0.5)
        addPattern(hard, clock, bar, b % 2 === 0 ? 'D-dkk-dkD-k-K-d-' : 'ddkkdkdkD-k-K---', 0.25)
      } else if (bar < 22) {
        if (bar === 21) {
          addRoll(easy, clock, bar, 0, 2.5)
          addRoll(normal, clock, bar, 0, 3)
          addRoll(hard, clock, bar, 0, 3.2)
        } else {
          addPattern(easy, clock, bar, 'd---k---', 0.5)
          addPattern(normal, clock, bar, 'd-k-k-d-', 0.5)
          addPattern(hard, clock, bar, 'd-dkk-dkd-k-k---', 0.25)
        }
      } else if (bar < 30) {
        const b = bar - 22
        if (b === 7) {
          addRoll(easy, clock, bar, 0, 2.5)
          addRoll(normal, clock, bar, 0, 2.8)
          addPattern(hard, clock, bar, 'dkdkddkkD-K-D---', 0.25)
        } else {
          addPattern(easy, clock, bar, b % 2 === 0 ? 'D-d-K---' : 'd-K-d-k-', 0.5)
          addPattern(normal, clock, bar, b % 2 === 0 ? 'D-dkddK-' : 'dkd-D-K-', 0.5)
          addPattern(hard, clock, bar, b % 2 === 0 ? 'D-dkddk-K-dkddk-' : 'ddkkd-dkD-K-dkdk', 0.25)
        }
      } else {
        addPattern(easy, clock, bar, bar === 30 ? 'D-------' : 'K-------', 0.5)
        addPattern(normal, clock, bar, bar === 30 ? 'D---K---' : 'D-------', 0.5)
        addPattern(hard, clock, bar, bar === 30 ? 'D-k-K---' : 'D-------', 0.5)
      }
    }

    return {
      id: 'neon',
      title: '午夜汽水霓虹',
      subtitle: '霓虹屋顶夏夜',
      genre: '都市电子 · City Pop',
      bpm,
      durationMs,
      leadInMs: clock.leadInMs,
      barTimesMs,
      gogoRanges,
      accent: '#39e7ff',
      accent2: '#ff64c8',
      bg: './assets/bg-neon.webp',
      audioUrl: null,
      offsetMs: 0,
      difficultyStars: { easy: 2, normal: 4, hard: 6 },
      musicEvents: events.sort((a, b) => a.t - b.t),
      charts: {
        easy: finalizeChart(easy, durationMs),
        normal: finalizeChart(normal, durationMs),
        hard: finalizeChart(hard, durationMs)
      }
    }
  }

  // =========================================================================
  // 4. 阳光森林树屋 — 《微风树屋谣》 108 BPM (G major acoustic folk)
  // =========================================================================
  function buildForest() {
    const bpm = 108
    const leadInBars = 2
    const totalBars = 28
    const clock = makeBeatClock(bpm, leadInBars)
    const bs = clock.beatMs / 1000
    const events = []
    addCountIn(events, clock, leadInBars, 'wood', 'kick')

    // G - D - Em - C warm acoustic folk
    const prog = [
      { bass: 'G2', chord: ['G3', 'B3', 'D4', 'G4'] },
      { bass: 'D2', chord: ['A3', 'D4', 'F#4', 'A4'] },
      { bass: 'E2', chord: ['G3', 'B3', 'E4', 'G4'] },
      { bass: 'C2', chord: ['G3', 'C4', 'E4', 'G4'] }
    ]
    const kalimbaA = [
      [['B4', 0, 0.5], ['D5', 0.5, 0.5], ['G5', 1, 1], ['F#5', 2, 0.5], ['D5', 2.5, 0.5], ['B4', 3, 1]],
      [['A4', 0, 0.5], ['D5', 0.5, 0.5], ['F#5', 1, 1], ['E5', 2, 0.5], ['D5', 2.5, 0.5], ['A4', 3, 1]],
      [['G4', 0, 0.5], ['B4', 0.5, 0.5], ['E5', 1, 1], ['D5', 2, 0.5], ['B4', 2.5, 0.5], ['G4', 3, 1]],
      [['C5', 0, 0.5], ['E5', 0.5, 0.5], ['G5', 1, 1], ['F#5', 2, 0.5], ['E5', 2.5, 0.5], ['D5', 3, 1]]
    ]
    const kalimbaB = [
      [['G5', 0, 0.5], ['A5', 0.5, 0.5], ['B5', 1, 1], ['A5', 2, 0.5], ['G5', 2.5, 0.5], ['D5', 3, 1]],
      [['F#5', 0, 0.5], ['G5', 0.5, 0.5], ['A5', 1, 1], ['G5', 2, 0.5], ['F#5', 2.5, 0.5], ['D5', 3, 1]],
      [['E5', 0, 0.5], ['F#5', 0.5, 0.5], ['G5', 1, 1], ['B5', 2, 0.5], ['A5', 2.5, 0.5], ['G5', 3, 1]],
      [['C5', 0, 0.5], ['E5', 0.5, 0.5], ['G5', 1, 0.5], ['A5', 1.5, 0.5], ['B5', 2, 1.5]]
    ]

    for (let bar = 0; bar < totalBars; bar++) {
      const p = prog[bar % 4]
      const ch = p.chord.map(n)
      const isIntro = bar < 4
      const isVerse = bar >= 4 && bar < 10
      const isChorus1 = bar >= 10 && bar < 16
      const isBridge = bar >= 16 && bar < 18
      const isChorus2 = bar >= 18 && bar < 26
      const isOutro = bar >= 26

      // Gentle cajon & shaker groove
      if (!isOutro) {
        events.push({ t: clock.t(bar, 0), inst: 'kick', midi: 38, hz: 75, dur: 0.25, vel: isIntro ? 0.36 : 0.6 })
        events.push({ t: clock.t(bar, 2), inst: 'kick', midi: 38, hz: 75, dur: 0.22, vel: 0.48 })
        events.push({ t: clock.t(bar, 1), inst: 'wood', midi: 78, hz: 680, dur: 0.08, vel: isChorus1 || isChorus2 ? 0.42 : 0.28 })
        events.push({ t: clock.t(bar, 3), inst: 'wood', midi: 80, hz: 760, dur: 0.08, vel: isChorus1 || isChorus2 ? 0.44 : 0.3 })
        for (let s = 0; s < 8; s++) {
          events.push({ t: clock.t(bar, s * 0.5), inst: 'shaker', midi: 84, hz: 6000, dur: 0.04, vel: s % 2 === 0 ? 0.22 : 0.14 })
        }
      }

      // Acoustic guitar fingerpicking
      if (!isOutro) {
        const order = [0, 1, 2, 3, 2, 1, 3, 2]
        for (let s = 0; s < 8; s++) {
          pushNote(events, clock.t(bar, s * 0.5), 'acousticGuitar', ch[order[s]], bs * 0.9, s === 0 ? 0.48 : 0.32)
        }
      }

      // Upright bass
      if (!isIntro && !isOutro) {
        pushNote(events, clock.t(bar, 0), 'uprightBass', n(p.bass), bs * 1.8, 0.52)
        pushNote(events, clock.t(bar, 2), 'uprightBass', n(p.bass) + 7, bs * 1.5, 0.38)
      }

      // Kalimba / ocarina melodies
      if (isIntro && bar >= 2) {
        for (const [note, beat, dur] of kalimbaA[bar % 4]) pushNote(events, clock.t(bar, beat), 'kalimba', n(note), dur * bs * 0.9, 0.48)
      } else if (isVerse) {
        for (const [note, beat, dur] of kalimbaA[bar % 4]) pushNote(events, clock.t(bar, beat), 'kalimba', n(note), dur * bs * 0.9, 0.62)
      } else if (isChorus1 || isChorus2) {
        for (const [note, beat, dur] of kalimbaB[bar % 4]) {
          pushNote(events, clock.t(bar, beat), 'kalimba', n(note), dur * bs * 0.9, 0.66)
          pushNote(events, clock.t(bar, beat), 'flute', n(note), dur * bs * 0.95, 0.32)
        }
      } else if (isBridge) {
        for (const [note, beat, dur] of kalimbaA[(bar + 2) % 4]) pushNote(events, clock.t(bar, beat), 'flute', n(note), dur * bs * 0.95, 0.44)
      } else if (isOutro) {
        if (bar === 26) pushChord(events, clock.t(bar, 0), 'acousticGuitar', ['G3', 'B3', 'D4', 'G4', 'B4'].map(n), bs * 3.8, 0.52, 55)
        else pushChord(events, clock.t(bar, 0), 'kalimba', ['G4', 'B4', 'D5', 'G5'].map(n), bs * 4, 0.44, 90)
      }
    }

    const gogoRanges = [
      [clock.t(10, 0), clock.t(16, 0)],
      [clock.t(18, 0), clock.t(26, 0)]
    ]
    const barTimesMs = Array.from({ length: totalBars + 1 }, (_, i) => clock.t(i, 0))
    const durationMs = clock.t(totalBars, 2)

    const easy = [], normal = [], hard = []
    for (let bar = 0; bar < totalBars; bar++) {
      if (bar < 4) {
        addPattern(easy, clock, bar, 'd-------', 0.5)
        addPattern(normal, clock, bar, 'd---k---', 0.5)
        addPattern(hard, clock, bar, 'd-k-d---', 0.5)
      } else if (bar < 10) {
        if (bar === 9) {
          addRoll(easy, clock, bar, 0, 2.5)
          addRoll(normal, clock, bar, 0, 2.8)
          addRoll(hard, clock, bar, 0, 3.0)
        } else {
          addPattern(easy, clock, bar, bar % 2 === 0 ? 'd---k---' : 'd-d-----', 0.5)
          addPattern(normal, clock, bar, bar % 2 === 0 ? 'd-k-d---' : 'd-d-k---', 0.5)
          addPattern(hard, clock, bar, bar % 2 === 0 ? 'd-k-ddk-' : 'dkd-k-d-', 0.5)
        }
      } else if (bar < 16) {
        const b = bar - 10
        addPattern(easy, clock, bar, b % 2 === 0 ? 'D---k---' : 'd---K---', 0.5)
        addPattern(normal, clock, bar, b % 2 === 0 ? 'D-k-d-k-' : 'd-d-K---', 0.5)
        addPattern(hard, clock, bar, b % 2 === 0 ? 'D-k-ddk-' : 'ddk-D-k-', 0.5)
      } else if (bar < 18) {
        if (bar === 17) {
          addRoll(easy, clock, bar, 0, 2.5)
          addRoll(normal, clock, bar, 0, 2.8)
          addRoll(hard, clock, bar, 0, 3.0)
        } else {
          addPattern(easy, clock, bar, 'd---d---', 0.5)
          addPattern(normal, clock, bar, 'd-k-d-k-', 0.5)
          addPattern(hard, clock, bar, 'd-dkk-d-', 0.5)
        }
      } else if (bar < 26) {
        const b = bar - 18
        if (b === 7) {
          addRoll(easy, clock, bar, 0, 2.5)
          addRoll(normal, clock, bar, 0, 2.8)
          addRoll(hard, clock, bar, 0, 3.0)
        } else {
          addPattern(easy, clock, bar, b % 2 === 0 ? 'D-d-k---' : 'd-K-d---', 0.5)
          addPattern(normal, clock, bar, b % 2 === 0 ? 'D-k-ddK-' : 'ddk-d-k-', 0.5)
          addPattern(hard, clock, bar, b % 2 === 0 ? 'D-k-ddk-K-d-ddk-' : 'dkd-k-d-D-K-d---', 0.25)
        }
      } else {
        addPattern(easy, clock, bar, bar === 26 ? 'D-------' : 'K-------', 0.5)
        addPattern(normal, clock, bar, bar === 26 ? 'D---K---' : 'D-------', 0.5)
        addPattern(hard, clock, bar, bar === 26 ? 'D-k-K---' : 'D-------', 0.5)
      }
    }

    return {
      id: 'forest',
      title: '微风树屋谣',
      subtitle: '阳光森林树屋',
      genre: '清新民谣 · Forest Folk',
      bpm,
      durationMs,
      leadInMs: clock.leadInMs,
      barTimesMs,
      gogoRanges,
      accent: '#78ef8c',
      accent2: '#ffe169',
      bg: './assets/bg-forest.webp',
      audioUrl: null,
      offsetMs: 0,
      difficultyStars: { easy: 1, normal: 2, hard: 4 },
      musicEvents: events.sort((a, b) => a.t - b.t),
      charts: {
        easy: finalizeChart(easy, durationMs),
        normal: finalizeChart(normal, durationMs),
        hard: finalizeChart(hard, durationMs)
      }
    }
  }

  const SONGS = [buildMatsuri(), buildCandy(), buildNeon(), buildForest()]

  return {
    SONGS,
    DIFFS: [
      { id: 'easy', label: '松', name: '轻松' },
      { id: 'normal', label: '竹', name: '标准' },
      { id: 'hard', label: '梅', name: '挑战' }
    ],
    getSong: id => SONGS.find(s => s.id === id) || SONGS[0]
  }
})
