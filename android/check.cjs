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
for(const s of Songs.SONGS.concat(festival)){
 assert.equal(s.id,Songs.SONGS[s.index].id)
 assert.ok(s.grid.every((t,i)=>!i||t>s.grid[i-1]))
 assert.ok(s.gogoRanges.every(([start,end])=>start<end && end<=s.durationMs))
 const layers=festival.includes(s)?[s.audioUrl]:[s.audioUrl,s.coreUrl]
 for(const url of layers)assert.ok(fs.statSync(path.join(assets,url)).size>100000)
 for(const d of Songs.DIFFS){
  let a=s.charts[d.id],prev=-999
  for(const n of a){
    assert.ok(n.time-prev>=160,s.id+' '+d.id+' '+n.beat)
    assert.equal(n.time,s.grid[n.beat]);prev=n.endTime||n.time
  }
  const signatures=s.reprises.map(b=>a.filter(n=>n.beat>=8*b&&n.beat<8*b+16).map(n=>[n.beat-8*b,n.type]))
  const variants=new Set(signatures.map(row=>JSON.stringify(row)))
  assert.equal(variants.size,1)
  const session=Engine.createSession(s,d.id,{autoPlay:true})
  for(let t=-(s.leadMs||0);t<=s.durationMs+50;t+=16.7)session.update(t)
  const r=session.getSummary()
  console.log(s.id,d.id,a.length,'signature variations',variants.size,r.miss,r.grade)
  assert.equal(r.miss,0);assert.equal(r.grade,'S')
 }
}
