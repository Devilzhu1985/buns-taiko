const Songs=require('./game/songs.js'),Engine=require('./game/engine.js'),assert=require('node:assert/strict')
for(const s of Songs.SONGS){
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
