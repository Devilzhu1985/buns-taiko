'use strict'
const assert = require('assert')
const Songs = require('./songs.js')
const Engine = require('./engine.js')

const VALID_TYPES = new Set(['don', 'ka', 'bigDon', 'bigKa', 'roll'])

console.log('=== 1. Validating 4 Songs x 3 Difficulties (12 charts) ===')
assert.strictEqual(Songs.SONGS.length, 4, 'Expected 4 songs')

for (const song of Songs.SONGS) {
  assert.ok(song.bpm >= 90 && song.bpm <= 160, `${song.id} bpm out of range`)
  assert.ok(song.durationMs >= 45000, `${song.id} duration too short`)
  assert.ok(song.audioUrl && song.grid.length > 200 && song.grid.length === song.strength.length)
  assert.ok(require('fs').statSync(require('path').join(__dirname,song.audioUrl)).size > 100000)
  assert.ok(song.gogoRanges.length === 2, `${song.id} should have 2 Go-Go ranges`)

  const counts = {}
  for (const diff of ['easy', 'normal', 'hard']) {
    const chart = song.charts[diff]
    assert.ok(Array.isArray(chart) && chart.length >= 25, `${song.id}:${diff} chart too small`)
    let prevTime = -1
    let rollEnd = -1
    for (const note of chart) {
      assert.ok(VALID_TYPES.has(note.type), `Invalid note type: ${note.type}`)
      assert.ok(note.time >= 0 && note.time <= song.durationMs, `Note time out of bounds in ${song.id}:${diff}`)
      assert.ok(note.time >= prevTime, `Non-monotonic note time in ${song.id}:${diff}`)
      assert.ok(note.time >= rollEnd, `Note overlaps active roll in ${song.id}:${diff}`)
      assert.ok(note.time - prevTime >= 165, 'Overlapping taps')
      assert.strictEqual(song.grid[note.beat],note.time)
      if(note.type!=='roll') assert.ok(song.strength[note.beat]>0,'Tap in a rest')
      prevTime = note.time
      if (note.type === 'roll') {
        assert.ok(note.endTime > note.time + 200, `Invalid roll duration in ${song.id}:${diff}`)
        assert.ok(note.endTime <= song.durationMs, `Roll exceeds song duration in ${song.id}:${diff}`)
        rollEnd = note.endTime
      }
    }
    counts[diff] = chart.length
  }
  assert.ok(counts.easy < counts.normal && counts.normal < counts.hard, `${song.id} density should increase: ${JSON.stringify(counts)}`)
  console.log(`  OK ${song.id} (${song.title}, ${song.bpm} BPM, ${Math.round(song.durationMs / 1000)}s): easy=${counts.easy}, normal=${counts.normal}, hard=${counts.hard}, grid=${song.grid.length}`)
}

console.log('\n=== 2. Validating Engine Judgment Windows & Scoring ===')
const baseTestNotes = [
  { id: 1, type: 'don', time: 1000 },
  { id: 2, type: 'ka', time: 2000 },
  { id: 3, type: 'don', time: 3000 },
  { id: 4, type: 'bigDon', time: 4500 },
  { id: 5, type: 'ka', time: 5500 },
  { id: 6, type: 'roll', time: 7000, endTime: 8200 }
]
const testSong = {
  id: 'unit',
  bpm: 120,
  durationMs: 10000,
  gogoRanges: [[4000, 6000]],
  charts: {
    easy: baseTestNotes,
    normal: baseTestNotes
  }
}

const s = Engine.createSession(testSong, 'normal', { offsetMs: 0, autoPlay: false, judgeMode: 'relaxed' })
// Relaxed mode: Great within ±65ms, Good within ±130ms
assert.strictEqual(s.hit('don', 1055).kind, 'great')
assert.strictEqual(s.hit('ka', 2115).kind, 'good')
// Wrong color causes miss & breaks combo on normal
const wrong = s.hit('ka', 3000)
assert.strictEqual(wrong.kind, 'miss')
assert.strictEqual(s.state.combo, 0)
// Go-Go big note + double hit bonus
const big1 = s.hit('don', 4500)
assert.strictEqual(big1.kind, 'great')
assert.strictEqual(big1.gogo, true)
const big2 = s.hit('don', 4545)
assert.strictEqual(big2.kind, 'bigBonus')
// Auto-miss past MISS_MS (185ms in relaxed)
const autoMiss = s.update(5720)
assert.strictEqual(autoMiss.length, 1)
assert.strictEqual(autoMiss[0].kind, 'miss')
// Active golden roll taps
assert.strictEqual(s.hit('don', 7200).kind, 'roll')
assert.strictEqual(s.hit('ka', 7400).kind, 'roll')
assert.strictEqual(s.state.rollHits, 2)

// Relaxed EASY mode: wrong drum color downgrades to Good instead of breaking combo
const se = Engine.createSession(testSong, 'normal', { offsetMs: 0, autoPlay: false, judgeMode: 'arcade' })
assert.strictEqual(se.hit('don', 1055).kind, 'good') // 55ms is Good in arcade (great=42)
assert.strictEqual(se.state.soulPass, 80)

const sEasy = Engine.createSession(testSong, 'easy', { offsetMs: 0, autoPlay: false, judgeMode: 'relaxed' })
const soft = sEasy.hit('ka', 1000) // don note hit with ka on easy relaxed
assert.strictEqual(soft.kind, 'good')
assert.strictEqual(soft.wrongColorSoft, true)
assert.strictEqual(sEasy.state.combo, 1)
assert.strictEqual(sEasy.state.soulPass, 70)
console.log('  OK Great/Good/Miss/WrongColor/EasySoft/Arcade/GoGo/BigBonus/Roll all verified')

console.log('\n=== 3. Validating Auto-Play Full AP Clear Across All 4 Songs ===')
for (const song of Songs.SONGS) {
  for (const diff of ['easy','normal','hard']) {
  const auto = Engine.createSession(song, diff, { autoPlay: true })
  for (let t = 0; t <= song.durationMs + 200; t += 20) auto.update(t)
  const sum = auto.getSummary()
  assert.strictEqual(sum.miss, 0, `${song.id} auto-play missed notes`)
  assert.strictEqual(sum.allGreat, true, `${song.id} auto-play should achieve All Great`)
  assert.strictEqual(sum.grade, 'S', `${song.id} auto-play should get S`)
  assert.strictEqual(sum.passed, true, `${song.id} auto-play should pass`)
  console.log(`  OK ${song.id}/${diff}: score=${sum.score}, grade=${sum.grade}, great=${sum.great}/${sum.totalNotes}, rollHits=${sum.rollHits}, soul=${sum.soul}%`)
  }
}

console.log('\nALL TESTS PASSED!')
