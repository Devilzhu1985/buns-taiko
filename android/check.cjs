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
const festival=window.BunsFestival
assert.equal(festival.length,5)
assert.ok(page.includes('./suno/charts.js'))
assert.equal((page.match(/class="pad-btn /g)||[]).length,3)
for(const s of Songs.SONGS.map(Engine.arrangeClassic).concat(festival)){
 assert.equal(s.id,Songs.SONGS[s.index].id)
 assert.ok(s.grid.every((t,i)=>!i||t>s.grid[i-1]))
 assert.ok(s.gogoRanges.every(([start,end])=>start<end && end<=s.durationMs))
 const layers=festival.includes(s)?[s.audioUrl]:[s.audioUrl,s.coreUrl]
 for(const url of layers)assert.ok(fs.statSync(path.join(assets,url)).size>100000)
 for(const d of Songs.DIFFS){
  let a=s.charts[d.id],prev=-999
  assert.ok(a.some(n=>n.type==='ding'))
  assert.ok(a.some(n=>n.pads?.length===(d.id==='hard'?3:2)))
  if(festival.includes(s)){
    assert.ok(s.durationMs>=75000 && s.durationMs<=95000)
    assert.ok(a.some(n=>n.pads?.length===2))
    assert.equal(a.some(n=>n.pads?.length===3),d.id==='hard')
  }
  for(const n of a){
    assert.ok(n.time-prev>=160,s.id+' '+d.id+' '+n.beat)
    assert.equal(n.time,s.grid[n.beat]);prev=n.endTime||n.time
  }
  const signatures=s.reprises.map(b=>a.filter(n=>n.beat>=8*b&&n.beat<8*b+16).map(n=>[n.beat-8*b,n.type,n.pads]))
  const variants=new Set(signatures.map(row=>JSON.stringify(row)))
  assert.equal(variants.size,1)
  const session=Engine.createSession(s,d.id,{autoPlay:true})
  for(let t=-(s.leadMs||0);t<=s.durationMs+50;t+=16.7)session.update(t)
  const r=session.getSummary()
  console.log(s.id,d.id,a.length,'signature variations',variants.size,r.miss,r.grade)
  assert.equal(r.miss,0);assert.equal(r.grade,'S')
 }
}

function chord(pads=['don','ding','ka']){
 const note={time:500,type:'don',pads,id:1}
 return Engine.createSession({charts:{hard:[note]},durationMs:1500},'hard')
}
for(const input of [['ding','ka','don'],['don','ding','ka'],['ka','don','ding']]){
 const play=chord()
 assert.equal(play.hit(input[0],470).kind,'partial')
 assert.equal(play.hit(input[0],480).kind,'partial')
 assert.equal(play.hit(input[1],500).kind,'partial')
 assert.equal(play.state.combo,0)
 assert.equal(play.hit(input[2],523).kind,'great')
 assert.equal(play.state.score,2500)
 assert.equal(play.getSummary().great,1)
 assert.equal(play.state.combo,1)
}
const partial=chord()
partial.hit('ka',500);partial.hit('don',501)
partial.update(609);partial.update(800)
assert.equal(partial.getSummary().miss,1)
assert.equal(partial.state.score,0)
const wrong=chord(['don','ka'])
wrong.hit('don',495);assert.equal(wrong.hit('ding',502).kind,'miss')
const late=chord(['don','ding'])
late.hit('ding',500);assert.equal(late.hit('don',580).kind,'good')
console.log('Multi-pad scoring and timeouts OK')
