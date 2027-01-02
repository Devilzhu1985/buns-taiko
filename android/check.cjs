const Songs=require('./app/src/main/assets/songs.js'),Engine=require('./app/src/main/assets/engine.js')
const assert=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path')
const assets=path.join(__dirname,'app/src/main/assets')
const page=fs.readFileSync(path.join(assets,'index.html'),'utf8')
const gradle=fs.readFileSync(path.join(__dirname,'app/build.gradle'),'utf8')
const version=gradle.match(/versionName '([0-9.]+)'/)[1]
assert.ok(page.includes('v'+version))
assert.equal(Number(gradle.match(/versionCode (\d+)/)[1]),version.split('.').reduce((v,n)=>v*100+Number(n),0))
for(const id of ['btn-listen','btn-share','btn-android','btn-settings'])assert.ok(page.includes('id="'+id+'"'))
assert.ok(fs.existsSync(path.join(assets,'docs/play.png')))
assert.equal(Songs.SONGS.length,5)
const window={}
require('node:vm').runInNewContext(fs.readFileSync(path.join(assets,'suno/charts.js'),'utf8'),{window})
assert.ok(page.includes('./suno/encore.js'))
require('node:vm').runInNewContext(fs.readFileSync(path.join(assets,'suno/encore.js'),'utf8'),{window})
assert.ok(page.includes('./suno/voices.js'))
require('node:vm').runInNewContext(fs.readFileSync(path.join(assets,'suno/voices.js'),'utf8'),{window})
assert.ok(page.includes('./suno/blink.js')&&page.includes('./film.js'))
require('node:vm').runInNewContext(fs.readFileSync(path.join(assets,'suno/blink.js'),'utf8'),{window})
require('node:vm').runInNewContext(fs.readFileSync(path.join(assets,'suno/train.js'),'utf8'),{window})
const festival=window.BunsFestival
assert.equal(festival.length,15)
const side=festival.find(s=>s.id==='sidestep')
assert.equal(side.drumKit,'club')
assert.deepEqual(Object.values(side.charts).map(notes=>notes.length),[98,129,138,138])
for(const notes of Object.values(side.charts)){
 assert.ok(notes.every(n=>!n.sway&&n.beat%2===0&&n.time===side.grid[n.beat]))
 assert.ok(notes.every((n,i)=>!i||n.time-notes[i-1].time>470))
 assert.equal(notes[0].time,979)
 assert.equal(notes.at(-1).time,74582)
}
for(const f of ['duel.js','duel.css','sway.js','qr.js']){
 assert.ok(page.includes('./'+f)&&fs.existsSync(path.join(assets,f)))
}
assert.equal(new Set(festival.map(s=>s.id)).size,15)
assert.ok(page.includes("15 首歌曲 · 60 张谱面"))
assert.ok(page.includes('./suno/charts.js'))
assert.equal((page.match(/class="pad-btn /g)||[]).length,3)
const levels=['easy','normal','hard','master']
// Android may expose a block-based currentTime with uneven callback latency.
// Compare projected lane travel with the raw clock across refresh rates and speeds.
for(const hz of [60,90,120])for(const speed of [.75,1])for(const quantum of [10,24,32]){
 const advance=Engine.createLaneClock(),step=1000/hz
 let last,raw,stalls=0,largest=0
 for(let i=0;i<8*hz;i++){
   const frame=i*step,now=frame+[1,4,2,7][i%4]
   const audio=(Math.floor(now/quantum)*quantum-1700)*speed
   const x=advance(frame,now,audio,speed)
   if(raw===audio)stalls++
   if(i>hz){
     assert.ok(x>last,'lane must not stall or move backward')
     largest=Math.max(largest,Math.abs((x-last)/speed-step))
     assert.ok(Math.abs(x/speed-(frame-1700))<quantum*.65+3)
   }
   raw=audio;last=x
 }
 assert.ok(largest<step*.056)
 if(quantum>=24)assert.ok(stalls>0)
 assert.equal(advance(9500,9500,7800*speed,speed),7800*speed)
}
{
 const advance=Engine.createLaneClock()
 for(let i=0;i<90;i++)assert.ok(advance(i*16,i*16,0)<=32,'stopped output must not free-run')
 assert.equal(advance(1500,1500,8000),8000)
}
console.log('Quantized audio, variable callback delay, stalls and resync at 60/90/120 Hz passed.')
assert.deepEqual(Songs.DIFFS.map(d=>d.id),levels)
// Play the real 196/204 ms right-hand return sequence with input calibration.
const riverSong=festival.find(s=>s.id==='river')
for(const diff of ['normal','hard','master']){
 const session=Engine.createSession(riverSong,diff,{touchMode:true,offsetMs:35})
 const run=session.state.notes.filter(n=>n.time>=76462&&n.time<=76862)
 assert.deepEqual(Array.from(run,n=>n.type),['ding','ka','ding'])
 for(const n of run){
   const t=n.time+35
   assert.equal(session.canGlide(n.type==='ka'?'ding':'ka',t),false)
   assert.equal(session.canGlide(n.type,t),true)
   assert.equal(session.hit(n.type,t,'finger').kind,'great')
   assert.equal(session.canGlide(n.type,t),false)
 }
 assert.equal(session.state.combo,3)
}
{
 const s=Engine.createSession(riverSong,'easy',{touchMode:true})
 const notes=s.state.notes
 const play=n=>{for(const k of n.pads||[Engine.noteColor(n.type)])s.hit(k,n.time,'p'+k)
   if(s.state.hold)s.pollHold(n.time+n.holdMs)}
 for(const n of notes.slice(0,14))play(n)
 assert.ok(s.state.sunshine>.9)
 s.update(notes[14].time+s.state.missMs+1)
 assert.ok(s.state.sunshine>.78)
 s.update(notes[19].time+s.state.missMs+1)
 assert.ok(s.state.sunshine<.2)
 play(notes[20]);assert.ok(s.state.sunshine<.3)
 for(const n of notes.slice(21,42))play(n)
 assert.ok(s.state.sunshine>.9)
}
function checkLadder(s){
 assert.deepEqual(Object.keys(s.charts),levels)
 const {easy,normal,hard,master}=s.charts
 const inputs=ns=>ns.reduce((n,v)=>n+(v.pads?.length||1),0)
 assert.ok(inputs(easy)<inputs(normal)&&inputs(normal)<inputs(hard)&&inputs(master)>=1.1*inputs(hard),s.title)
 const times=new Set(master.map(n=>n.time))
 assert.ok(hard.every(n=>times.has(n.time)),s.title+' lost a challenge beat')
}
for(const s of Songs.SONGS.concat(festival)){
 checkLadder(s)
 const {easy}=s.charts
 // Easy climaxes give beginners an uninterrupted, repeatable pulse.
 const patterns=new Set()
 let prevEnd=-1
 for(const [a,b] of s.gogoRanges){
   const start=s.grid.indexOf(a),end=s.grid.indexOf(b)
   assert.ok(a>=prevEnd&&start>=0&&end>start&&start%8===((s.id==='blink'&&a===139936)||(s.id==='train'&&a===126390)?4:0)&&(end-start)%8===0,s.title+' peak boundaries')
   prevEnd=b
   const part=easy.filter(n=>n.time>=a&&n.time<b)
   assert.equal(part.length,(end-start)/2,s.title+' peak density')
   for(let j=0;j<part.length;j++){
     const n=part[j]
     assert.equal(n.time,s.grid[start+2*j],s.title+' easy pulse')
     assert.ok(!n.pads&&['don','ka','ding'].includes(n.type))
     if(j%4===0)patterns.add(part.slice(j,j+4).map(n=>n.type).join('/'))
   }
 }
 assert.equal(patterns.size,s.id==='river'?2:1,s.title+' repeated hook')
 if(s.id==='river'){
   for(const notes of Object.values(s.charts)){
     assert.equal(notes.at(-1).time,78284)
     for(const n of notes.filter(n=>n.type==='ding'||n.pads?.includes('ding'))){
       assert.equal(n.tune,s.dPhrases.some(([a,b])=>a<=n.time&&n.time<b)?-2:0)
     }
     assert.equal(notes.at(-1).type,'bigDon')
     assert.ok(notes.filter(n=>n.time>=68102&&n.time<75662).every(n=>n.type==='ding'))
   }
 }
 let lastStars=0
 if(s.index<5)assert.equal(s.id,Songs.SONGS[s.index].id)
 else{
   assert.equal(s.id,['sidestep','bell','river','rooftop','popbox','ticket','relay','sleeve','blink','train'][s.index-5])
   assert.equal(s.audioUrl,'./suno/'+s.id+'.mp3')
   assert.ok(fs.statSync(path.join(assets,['river','blink','train'].includes(s.id)?'suno/'+s.id+'.webp':'assets/'+s.id+'.svg')).size>1000)
 }
 if(s.edition>=18){
   assert.ok(s.reprises.length>=2 && s.gogoRanges.length===3)
   assert.ok(s.sections.every((p,i)=>p.time>=0 && (!i||p.time>s.sections[i-1].time) && p.time<s.durationMs))
   for(const notes of Object.values(s.charts)){
     assert.ok(notes[0].time>=0 && notes.at(-1).time<=s.durationMs-700)
     assert.ok(notes.every(n=>n.type!=='roll'||n.endTime>n.time))
   }
 }
 assert.ok(s.grid.every((t,i)=>!i||t>s.grid[i-1]))
 assert.ok(s.gogoRanges.every(([start,end])=>start<end && end<=s.durationMs))
 const layers=festival.includes(s)?[s.audioUrl]:[s.audioUrl,s.coreUrl]
 for(const url of layers)assert.ok(fs.statSync(path.join(assets,url)).size>100000)
 for(const d of Songs.DIFFS){
  let a=s.charts[d.id],prev=-999
  assert.ok(a.some(n=>n.type==='ding'))
  for(const right of ['ka','ding'])assert.ok(a.some(n=>n.pads?.[1]===right),s.title+' '+d.id+' '+right)
  for(const big of ['bigDon','bigKa'])assert.ok(a.some(n=>n.type===big),s.title+' '+d.id+' '+big)
  const stars=s.stars[d.id]
  assert.ok(stars>lastStars && stars<=5 && Number.isInteger(stars*2))
  lastStars=stars
  if(festival.includes(s)){
    if(s.id==='blink'){
      assert.equal(s.durationMs,181200)
      assert.equal(s.gogoRanges[2][0],139936)
      assert.equal(a.at(-1).time,179937)
      assert.ok(fs.statSync(path.join(assets,'suno/blink.mp4')).size>30000000)
    }else if(s.id==='train'){
      assert.equal(s.durationMs,147960)
      assert.deepEqual(Array.from(s.gogoRanges,r=>r[0]),[44655,97640,126390])
      assert.equal(a.at(-1).time,144365)
      assert.ok(fs.statSync(path.join(assets,'suno/train.mp4')).size>1000000)
    }else if(s.id==='sleeve'){
      assert.equal(s.durationMs,192280)
      assert.equal(a.at(-1).time,189517)
      assert.ok(a.filter(n=>n.time>=155189&&n.time<158950).every(n=>n.velocity<=58))
    }else assert.ok(s.durationMs>=(['matsuri','rooftop','popbox'].includes(s.id)?60000:75000) && s.durationMs<=95000)
    assert.equal(s.edition===18,['matsuri','odaiko','sidestep','bell'].includes(s.id))
    assert.ok(a.some(n=>n.pads?.length===2))
  }
  for(const n of a){
    if(n.pads){
      assert.equal(n.pads.length,2)
      assert.equal(n.pads[0],'don')
      assert.ok(['ka','ding'].includes(n.pads[1]))
    }
    assert.ok(n.time-prev>=160,s.id+' '+d.id+' '+n.beat)
    const i=Math.floor(n.beat)
    if(!Number.isInteger(n.beat)){
      assert.equal(n.beat-i,.5)
      assert.ok(Math.abs((s.grid[i]+s.grid[i+1])/2-n.time)<=34)
      assert.equal(n.time,s.offbeats[n.beat])
    }else assert.equal(n.time,s.grid[i])
    assert.ok(n.velocity>=40&&n.velocity<=110&&(Math.abs(n.tune)<=4||(s.id==='river'&&n.tune===-5)))
    prev=n.endTime||n.time
  }
  const signatures=s.reprises.map(b=>a.filter(n=>n.beat>=8*b&&n.beat<8*b+16).map(n=>[n.beat-8*b,n.type,n.pads]))
  const variants=new Set(signatures.map(row=>JSON.stringify(row)))
  assert.equal(variants.size,1)
  const session=Engine.createSession(s,d.id,{autoPlay:true})
  for(let t=-(s.leadMs||0);t<=s.durationMs+50;t+=16.7){
    for(const ev of session.update(t))assert.ok(ev.note && ev.kind!=='empty')
  }
  const r=session.getSummary()
  console.log(s.id,d.id,a.length,'signature variations',variants.size,r.miss,r.grade)
  assert.equal(r.miss,0);assert.equal(r.grade,'S')
  const holds=session.state.notes.filter(n=>n.holdMs)
  assert.ok(holds.length>0)
  assert.equal(session.state.bursts,holds.length)
  for(const n of holds){
    const next=a[a.findIndex(m=>m.beat===n.beat)+1]
    assert.ok(n.holdMs>=180&&n.holdMs<=320)
    assert.ok((next?.time||s.durationMs)-n.time-n.holdMs>=200,s.id+' '+d.id+' '+n.time)
    assert.equal(n.hitTime,n.time+n.holdMs)
    assert.ok(!n.pads)
  }
 }
}

function chord(pads=['don','ka']){
 const note={time:500,type:'don',pads,id:1}
 return Engine.createSession({charts:{hard:[note]},durationMs:1500},'hard')
}
for(const color of ['ding','ka']){
 for(const input of [['don',color],[color,'don']]){
  const play=chord(['don',color])
  assert.equal(play.hit(input[0],470).kind,'partial')
  assert.equal(play.hit(input[0],480).kind,'partial')
  assert.equal(play.state.combo,0)
  assert.equal(play.hit(input[1],523).kind,'great')
  assert.equal(play.state.score,1750)
  assert.equal(play.getSummary().great,1)
  assert.equal(play.state.combo,1)
 }
}
const partial=chord()
partial.hit('ka',500)
partial.update(609);partial.update(800)
assert.equal(partial.getSummary().miss,1)
assert.equal(partial.state.score,0)
const wrong=chord(['don','ka'])
wrong.hit('don',495);assert.equal(wrong.hit('ding',502).kind,'miss')
const late=chord(['don','ding'])
late.hit('ding',500);assert.equal(late.hit('don',580).kind,'good')
console.log('Multi-pad scoring and timeouts OK')

function big(type='bigDon',options={}){
 return Engine.createSession({charts:{easy:[{id:1,time:500,type},{id:2,time:960,type:'don'}]},beatMs:500,durationMs:1500},'easy',options)
}
for(const [type,color] of [['bigDon','don'],['bigKa','ka']]){
 const play=big(type,{offsetMs:42})
 assert.equal(play.hit(color,542,'finger-1').kind,'hold')
 assert.equal(play.hit(color,594,'finger-2').kind,'empty')
 assert.equal(play.release('finger-2',602),null)
 assert.equal(play.state.combo,0)
 assert.equal(play.state.score,0)
 assert.deepEqual(play.update(791),[])
 assert.equal(play.update(792)[0].points,2000)
 assert.equal(play.state.lastJudge.deltaMs,0)
 assert.equal(play.state.combo,1)
 assert.equal(play.release('finger-1',869),null)
 assert.equal(play.hit('don',1002).points,1000)
 assert.equal(play.getSummary().fullCombo,true)
 assert.equal(play.state.bursts,1)
 const tap=big(type)
 tap.hit(color,500)
 assert.equal(tap.release(color,564).kind,'miss')
 assert.equal(tap.state.caution,'按住到圈满')
 assert.equal(tap.state.score,0)
 tap.update(853)
 assert.equal(tap.state.miss,1)
 assert.equal(tap.hit('don',960).kind,'great')
 assert.equal(tap.state.combo,1)
 const boundary=big(type)
 boundary.hit(color,598)
 assert.equal(boundary.release(color,848).kind,'good')
 assert.equal(boundary.state.score,1000)
 assert.equal(boundary.state.lastJudge.deltaMs,98)
 assert.equal(big(type).hit('ding',500).kind,'miss')
 const lateFrame=big(type,{autoPlay:true})
 lateFrame.update(1250)
 assert.equal(lateFrame.state.score,3000)
 assert.equal(lateFrame.state.bursts,1)
}
console.log('Hold ownership, early release, tap timing, score and delayed frames OK')

const touch={x:40,y:80,threshold:14}
for(const [type,color] of [['bigDon','don'],['bigKa','ka']]){
 for(const [x,y] of [[54,80],[40,66],[24,80],[40,94],[50,90]]){
  const s=big(type,{offsetMs:42,touchMode:true})
  assert.equal(s.hit(color,542,1,touch).kind,'hold')
  assert.equal(s.slide(2,543,x,y),null)
  assert.equal(s.release(2,548),null)
  assert.equal(s.slide(1,564,48,78),null)
  const r=s.slide(1,591,x,y)
  assert.equal(r.kind,'great')
  assert.equal(r.points,2000)
  assert.equal(s.state.lastJudge.deltaMs,0)
  assert.equal(s.state.hold,null)
  assert.equal(s.slide(1,599,x,y),null)
  assert.equal(s.hit('don',1002,2,touch).kind,'great')
  assert.equal(s.release(1,1080),null)
  assert.equal(s.state.score,3000)
 }
 for(const finish of [s=>s.release(8,550),s=>s.update(850)[0],s=>s.slide(8,832,60,80)]){
  const s=big(type,{touchMode:true})
  s.hit(color,500,8,touch)
  assert.equal(finish(s).kind,'miss')
  assert.equal(s.state.caution,'按下后划一下')
  assert.equal(s.state.bursts,0)
  assert.equal(s.hit('don',960,9,touch).kind,'great')
 }
 const late=big(type,{touchMode:true})
 late.hit(color,630,1,touch)
 assert.equal(late.hit('don',860,2,touch).kind,'good')
 assert.equal(late.slide(1,878,59,78).kind,'good')
 assert.equal(late.state.combo,2)
}
require('node:vm').runInNewContext(fs.readFileSync(path.join(assets,'grooves.js'),'utf8'),{window})
const extra=Array.from(window.BunsGrooves.values())
assert.deepEqual(extra.map(s=>s.id).sort(),['bell','sidestep','ticket'])
for(const song of extra){
 checkLadder(song)
 const old=festival.find(s=>s.id===song.id)
 assert.notEqual(song.charts,old.charts)
 assert.equal(song.audioUrl,old.audioUrl)
 for(const [diff,notes] of Object.entries(song.charts)){
   const turns={sidestep:[8,16,20,24,31],bell:[16,20,28,32],ticket:[17,21,25,28,37]}[song.id]
   for(const bar of turns){
     const last=notes.filter(n=>n.beat>=bar*8+6&&n.beat<bar*8+8)
     assert.equal(last.map(n=>n.type).join(','),'ka,ka')
   }
   if(song.id==='sidestep'&&diff==='easy')assert.equal(notes.filter(n=>n.beat%2).length,5)
   for(const [i,n] of notes.entries()){
     assert.equal(n.id,i+1)
     assert.equal(n.time,song.grid[n.beat])
     assert.ok(i===0||n.time-notes[i-1].time>=205)
     assert.ok(!(n.pads?.includes('ka')&&n.pads?.includes('ding')))
   }
 }
}
console.log('Twelve groove charts share the two-hit cadence. Original and alternate charts independent.')
let count=0
for(const song of Songs.SONGS.concat(festival,extra))for(const {id} of Songs.DIFFS){
 const session=Engine.createSession(song,id,{touchMode:true})
 for(const n of session.state.notes){
  if(n.type==='roll')continue
  const attack=n.time
  session.update(attack)
  for(const col of n.pads||[Engine.noteColor(n.type)])session.hit(col,attack,col,touch)
  if(n.holdMs){
   const key=Engine.noteColor(n.type)
   assert.equal(session.slide(key,attack+65,55,80)?.kind,'great',song.id+' '+id+' '+attack)
   count++
  }
 }
 assert.equal(session.getSummary().fullCombo,true,song.id+' '+id)
 assert.equal(session.state.bursts,session.state.totalBig)
}
console.log('Touch timing, overlaps, contact ownership, timeout and',count,'swipes passed.')

// The break is its own chart even if motion permission is missing.
const dance=window.BunsDance
// Traverse every chart with one persistent right thumb. Alternate which hand
// enters a chord first, include calibrated touch, big swipes and rests.
let glides=0,runs=0
for(const song of Songs.SONGS.concat(festival,extra,dance))for(const diff of levels){
 const offset=diff==='easy'?-38:42
 const play=Engine.createSession(song,diff,{touchMode:true,offsetMs:offset})
 let right=null
 for(const n of play.state.notes){
   if(n.type==='roll'){right=null;continue}
   const at=n.time+offset
   play.update(at)
   const keys=n.pads?[...n.pads]:[Engine.noteColor(n.type)]
   if(n.id%2)keys.reverse()
   for(const key of keys){
     const hand=key==='don'?'left':'right'
     if(hand==='right'){
       const other=key==='ka'?'ding':'ka'
       assert.equal(play.canGlide(other,at),false)
       assert.equal(play.canGlide(key,at),true,song.id+' '+diff+' at '+at)
       if(right===other)glides++
       right=key
     }
     const ev=play.hit(key,at,hand,touch)
     assert.ok(['partial','great','hold'].includes(ev.kind))
     assert.equal(play.canGlide(key,at),false)
     if(ev.kind==='hold')assert.equal(play.slide(hand,at+60,55,80)?.kind,'great')
   }
 }
 assert.equal(play.getSummary().allGreat,true,song.id+' '+diff)
 runs++
}
assert.equal(runs,96)
assert.ok(glides>0)
console.log(runs,'charts with',glides,'blue/gold glides, both chord orders and swipes passed.')
const {ready,moves,countIn,returnAt}=dance.dance
assert.equal(dance.board,'dance2:sidestep')
assert.equal(window.BunsGrooves.get('sidestep').board,'groove2:sidestep')
checkLadder(dance)
const oldHits={easy:103,normal:142,hard:162,master:201}
let previousHits=0
assert.equal(moves.length,8)
assert.equal(countIn.length,4)
assert.ok(returnAt-countIn[0]>=2000)
for(const diff of Object.keys(dance.charts)){
 const list=dance.charts[diff],old=window.BunsGrooves.get('sidestep').charts[diff]
 const hits=list.reduce((sum,n)=>sum+(n.pads?.length||1),0)
 assert.ok(hits>oldHits[diff]&&hits>previousHits)
 previousHits=hits
 // The answer is identical every time, even immediately after the break.
 const answer=bar=>list.filter(n=>n.beat>=bar*8&&n.beat<(bar+1)*8)
   .map(n=>[n.beat%8,n.type,n.pads?.join('+')])
 for(const bar of [18,19,20]){
   assert.deepEqual(answer(bar),answer(bar+4))
   assert.deepEqual(answer(bar),answer(bar+11))
 }
 const i=list.findIndex(n=>n.time>=moves[0])
 assert.equal(list[i].time,returnAt)
 assert.deepEqual(Array.from(list[i].pads),['don','ka'])
 assert.equal(list[i-1].beat,199)
 assert.ok(old.length>list.length)
 assert.equal(old.find(n=>n.time===returnAt).pads,undefined)
 const run=Engine.createSession(dance,diff,{autoPlay:true})
 for(let ms=0;ms<=dance.durationMs+100;ms+=23)run.update(ms)
 assert.ok(run.getSummary().allGreat)
 const manual=Engine.createSession(dance,diff)
 for(const n of list.slice(0,i)){
  manual.update(n.time)
  for(const col of n.pads||[Engine.noteColor(n.type)])manual.hit(col,n.time)
  if(Engine.isBig(n.type))manual.update(n.time+340)
 }
 assert.equal(manual.state.miss,0)
 assert.equal(manual.state.combo,i)
 assert.equal(manual.update(returnAt-1).length,0)
 assert.equal(manual.hit('ka',returnAt).kind,'partial')
 assert.equal(manual.hit('don',returnAt+28).kind,'great')
 assert.equal(manual.state.combo,i+1)
}
async function danceCheck(){
 const listeners={}, el={dataset:{},clientWidth:380,addEventListener(k,f){listeners[k]=f}}
 let time=1000
 const tracking=[]
 const win={BunsPose:{postMessage(msg){tracking.push(msg)}},removeEventListener(){}}
 require('node:vm').runInNewContext(fs.readFileSync(path.join(assets,'sway.js'),'utf8'),{
   window:win,document:{getElementById:()=>el},performance:{now:()=>time}
 })
 const ticks=[],sounds=[]
 const pose=win.createSideStep({countIn:n=>ticks.push(n),echo:n=>sounds.push(n)})
 for(const duel of [false,true]){
   const s=Engine.createSession(dance,'easy').state
   s.duel=duel
   await pose.start(s,true)
   pose.tick(s,ready-1500)
   assert.deepEqual(tracking,[])
   pose.tick(s,ready-1)
   assert.deepEqual(tracking,['start'])
   assert.equal(el.hidden,true)
   pose.tick(s,ready)
   assert.ok(s.danceCue.pre)
   assert.equal(s.danceCue.dir,-1)
   let t=moves[0]
   function swing(value,steps=12){
     for(let i=0;i<steps;i++){
       win.sidePose(value,0,null)
       pose.tick(s,t)
       const left=moves.filter(ms=>t>=ms).length%2===1
       assert.equal(s.danceCue.dir,left?-1:1)
       assert.equal(s.danceCue.heading,left?'向左摇':'向右摇')
       assert.equal(el.dataset.sway,left?'left':'right')
       assert.ok(s.danceCue.phase>=0&&s.danceCue.phase<1)
       time+=30;t+=30
     }
   }
   swing(0);swing(-.11);swing(-.11);swing(.11)
   assert.equal(s.score,0)
   swing(-.11)
   assert.equal(s.danceBonus,675)
   for(let i=0;i<6;i++)swing(i%2?-.11:.11)
   assert.equal(s.danceBonus,1800)
   assert.equal(s.score,duel?0:1800)
   assert.equal(s.great+s.good+s.miss+s.combo,0)
   assert.ok(sounds.length>=7)
   assert.ok(s.danceCue.early)
   for(const [i,mark] of countIn.entries()){
     pose.tick(s,mark)
     pose.tick(s,mark+22)
     assert.equal(s.danceCue.remain,4-i)
     assert.equal(s.danceCue.dir,0)
     if(i===1){pose.stop();await pose.start(s,true);pose.tick(s,mark+40)}
   }
   assert.deepEqual(ticks.splice(0),[4,3,2,1])
   assert.deepEqual(tracking.splice(0),['start','stop'])
   pose.tick(s,returnAt)
   assert.equal(s.danceCue,null)
   assert.equal(el.hidden,true)
   assert.equal(el.dataset.sway,'')
   pose.stop()
 }
 // Motion denied, return guide still visible, drag fallback, no late haptic.
 const s=Engine.createSession(dance,'easy').state
 await pose.start(s,false)
 pose.tick(s,moves[0])
 assert.ok(s.danceCue.fallback)
 for(const [i,t] of moves.entries()){
   pose.tick(s,t)
   assert.equal(s.danceCue.phase,0)
   assert.equal(s.danceCue.heading,i%2?'向右滑':'向左滑')
   pose.tick(s,(moves[i+1]??countIn[0])-1)
   assert.ok(s.danceCue.phase>.99)
 }
 listeners.pointerdown({isPrimary:true,pointerId:3,clientX:70})
 for(const x of [140,65,145]){
   time+=460
   listeners.pointermove({pointerId:3,clientX:x})
   pose.tick(s,moves[0]+1000)
 }
 assert.equal(s.score,675)
 pose.tick(s,countIn[1]+212)
 assert.equal(s.danceCue.remain,3)
 pose.tick(s,countIn[3]+12)
 assert.deepEqual(ticks.splice(0),[1])
 pose.stop()
 const auto=Engine.createSession(dance,'normal',{autoPlay:true}).state
 await pose.start(auto,false)
 for(const t of countIn)pose.tick(auto,t)
 assert.equal(ticks.length,0)
 pose.stop()
 console.log('Side Step dance charts, motion, fallback, four-beat cue, resume, duet and return chord passed.')
}
require('./tests/ladder.cjs')
require('./tests/sync.cjs')
danceCheck().catch(e=>{console.error(e);process.exitCode=1})
