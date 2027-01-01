'use strict'
const assert = require('assert')
const Songs = require('./songs.js')
const Engine = require('./engine.js')

const VALID_TYPES = new Set(['don', 'ka', 'bigDon', 'bigKa', 'roll'])

console.log('=== 1. Validating 5 Songs x 3 Difficulties (15 charts) ===')
assert.strictEqual(Songs.SONGS.length, 5, 'Expected 5 songs')

for (const song of Songs.SONGS) {
  assert.ok(song.bpm >= 90 && song.bpm <= 160, `${song.id} bpm out of range`)
  assert.ok(song.durationMs >= 120000, `${song.id} duration too short`)
  assert.ok(song.audioUrl && song.grid.length > 200 && song.score.length > 200)
  assert.ok(require('fs').statSync(require('path').join(__dirname,song.audioUrl)).size > 100000)
  assert.ok(require('fs').statSync(require('path').join(__dirname,song.coreUrl)).size > 100000)
  const peaks = song.sections.filter(s=>['peak','peak2','final'].includes(s.name))
  assert.equal(peaks.length,3)
  assert.deepStrictEqual(song.gogoRanges.map(([start])=>start),peaks.map(s=>s.time))
  const solo = song.sections.find(s=>s.name==='break')
  assert.ok(solo.time>=song.gogoRanges[1][1] && solo.time<peaks[2].time)
  assert.ok(song.sections.every((s,i)=>!i||s.time>song.sections[i-1].time))
  const music = new Map(song.score.map(n=>[n.beat,n]))
  assert.equal(music.size,song.score.length)
  assert.ok(song.grid.every((ms,i)=>Math.abs(ms-song.origin-i*song.beatMs/2)<.000001))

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
      const event=music.get(note.beat)
      assert.ok(event && event.pitch>0 && event.time===note.time,'Missing melody attack')
      if(note.type!=='roll')assert.equal(Engine.noteColor(note.type),event.rim?'ka':'don')
      if(diff!=='hard'){
        const next=song.charts[diff==='easy'?'normal':'hard']
        assert.ok(next.some(m=>m.time===note.time&&m.type===note.type),'Keep all lower difficulty notes')
      }
      prevTime = note.time
      if (note.type === 'roll') {
        assert.ok(note.endTime > note.time + 200, `Invalid roll duration in ${song.id}:${diff}`)
        assert.ok(note.endTime <= song.durationMs, `Roll exceeds song duration in ${song.id}:${diff}`)
        rollEnd = note.endTime
      }
    }
    const signatures = song.reprises.map(bar=>chart
      .filter(n=>n.beat>=bar*8 && n.beat<bar*8+16)
      .map(n=>[n.beat-bar*8,n.type]))
    assert.ok(signatures.length>=4)
    assert.ok(signatures[0].length>=5)
    for(const cell of signatures.slice(1))assert.deepStrictEqual(cell,signatures[0])
    for(const [i,type] of signatures[0]){
      if(diff==='hard')continue
      const next = song.charts[diff==='easy'?'normal':'hard']
      assert.ok(next.some(n=>n.beat===song.reprises[0]*8+i&&n.type===type),'Keep the signature on harder charts')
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

console.log('\n=== 3. Validating Auto-Play Full AP Clear Across All 5 Songs ===')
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

const practice = {...testSong, beatMs:500, durationMs:30000,
  charts:{normal:Array.from({length:50},(_,i)=>({id:i+1,type:'don',time:(i+1)*500}))}}
const player=Engine.createSession(practice,'normal',{})
player.hit('don',20)
assert.equal(player.state.energy,0)
for(let i=1;i<=40;i++)player.hit('don',500*i)
assert.equal(player.state.energy,1)
player.hit('ka',20500)
const afterSlip=player.state.energy
assert.ok(afterSlip>.85 && afterSlip<1 && player.state.cautionUntil>20500)
player.hit('ka',21000)
const afterTwo=player.state.energy
assert.ok(afterTwo>0 && afterTwo<afterSlip)
player.hit('don',21500)
assert.ok(player.state.cautionUntil<21500 && player.state.energy>afterTwo)
console.log('  OK gradual layers, warning and recovery')
console.log('\nALL TESTS PASSED!')
