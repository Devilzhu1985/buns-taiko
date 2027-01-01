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
assert.equal(festival.length,7)
assert.equal(new Set(festival.map(s=>s.id)).size,7)
assert.ok(page.includes("7 首短曲 · 28 张谱面"))
assert.ok(page.includes('./suno/charts.js'))
assert.equal((page.match(/class="pad-btn /g)||[]).length,3)
assert.deepEqual(Songs.DIFFS.map(d=>d.id),['easy','light','normal','hard'])
for(const s of Songs.SONGS.concat(festival)){
 const {easy,light,normal,hard}=s.charts
 assert.ok(easy.length<light.length && light.length<normal.length && normal.length<hard.length)
 assert.ok(easy.every(n=>light.some(m=>m.time===n.time)))
 let lastStars=0
 if(s.index<5)assert.equal(s.id,Songs.SONGS[s.index].id)
 else{
   assert.equal(s.id,['sidestep','bell'][s.index-5])
   assert.equal(s.audioUrl,'./suno/'+s.id+'.mp3')
   assert.ok(fs.statSync(path.join(assets,'assets',s.id+'.svg')).size>1000)
 }
 if(s.edition===18){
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
  assert.ok(a.some(n=>n.pads))
  const stars=s.stars[d.id]
  assert.ok(stars>lastStars && stars<=5 && Number.isInteger(stars*2))
  lastStars=stars
  if(festival.includes(s)){
    assert.ok(s.durationMs>=(s.id==='matsuri'?60000:75000) && s.durationMs<=95000)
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
