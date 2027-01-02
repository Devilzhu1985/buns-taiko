const {strict:assert}=require('node:assert'),vm=require('node:vm'),path=require('node:path'),fs=require('node:fs')
const assets=path.resolve(__dirname,'../app/src/main/assets')
const window={},ctx=vm.createContext({window})
// Evaluate the same scores and post-processing passes, in the same order as the app.
const page=fs.readFileSync(path.join(assets,'index.html'),'utf8')
let pos=0
for(const file of ['songs','suno/charts','suno/encore','suno/voices','suno/blink','suno/train','grooves','progression','arrangements','engine']){
  const idx=page.indexOf('./'+file+'.js')
  assert.ok(idx>pos,file+' load order')
  pos=idx
  vm.runInContext(fs.readFileSync(path.join(assets,file+'.js'),'utf8'),ctx)
  if(file==='songs')window.BunsSongs=ctx.BunsSongs
}
const E=ctx.BunsEngine,Parts=window.BunsParts
const songs=[...window.BunsSongs.SONGS,...window.BunsFestival]
const all=[...songs,...window.BunsGrooves.values(),window.BunsDance]
const hands=n=>n.pads||[E.noteColor(n.type)]
const count=a=>a.reduce((m,n)=>m+hands(n).length,0)
const exact=(a,b)=>a.time===b?.time&&a.type===b.type&&String(a.pads)===String(b.pads)
const diffs=['easy','normal','hard','master']
let checked=0,shared=0
function exercise(song,diff){
  const session=E.createSession(song,diff,{touchMode:true,judgeMode:'arcade'})
  const description=song.id+' '+diff+' '+(song.partRole||'solo')
  const s=session.state
  for(const [i,n] of s.notes.entries()){
    assert(n.time>=song.grid[Math.floor(n.beat)]&&n.time<=song.grid[Math.ceil(n.beat)],description)
    if(i)assert(n.time>s.notes[i-1].time,description)
    assert(!n.pads||n.pads[0]==='don'&&['ka','ding'].includes(n.pads[1]),description)
    if(n.type==='roll')continue
    session.update(n.time)
    for(const color of hands(n))session.hit(color,n.time,color,{x:0,y:0,threshold:14})
    if(n.holdMs)session.slide(E.noteColor(n.type),n.time+65,55,80)
  }
  session.update(song.durationMs)
  assert(session.getSummary().allGreat,description)
  checked++
}
for(const s of all){
  for(const [i,d] of diffs.entries()){
    exercise(s,d)
    const a=s.charts[d]
    if(s.dance)assert(a.find(n=>n.time===s.dance.returnAt)?.pads)
    const bad=a.find(n=>n.type!=='roll'&&n.time>s.durationMs*.48)
    const practice=E.lessonFor({song:s,diffId:d,notes:[{...bad,missed:true}]})
    assert(practice.charts[d].includes(bad)&&practice.cueAt<bad.time-1500)
    assert(practice.charts[d].every(n=>n.time>=practice.practiceAt&&n.time<practice.durationMs))
    exercise(practice,d)
    // Notes are visible one pass ahead. The first hit can be early and the
    // last swipe can cross the cut. Neither should be counted twice.
    for(const target of [bad,a[0],a.at(-1)]){
      const clip=E.lessonFor({song:s,diffId:d,notes:[{...target,missed:true}]})
      assert(clip&&clip.charts[d].includes(target)&&clip.loopMs>0,s.id+'/'+d)
      const run=E.createSession(clip,d,{touchMode:true,loop:true})
      const line=clip.charts[d],st=run.state,per=line.filter(n=>n.type!=='roll').length
      for(let lap=0;lap<6;lap++){
        for(const n of line){
          const t=n.time+lap*clip.loopMs-(n===line[0]?30:0)
          run.update(t)
          if(n.type==='roll')continue
          for(const col of hands(n))run.hit(col,t,col,{x:0,y:0,threshold:14})
          if(E.isBig(n.type))run.slide(E.noteColor(n.type),t+65,55,80)
        }
        assert.equal(st.great,(lap+1)*per,s.id+'/'+d+' lap '+lap)
        assert.equal(st.notes.length,2*line.length)
        assert(!st.finished)
      }
      run.update(clip.practiceAt+6*clip.loopMs+50)
      assert.equal(st.completed,6)
      assert.equal(st.lastHits,per+'/'+per)
    }
    if(!i)continue
    const b=s.charts[diffs[i-1]]
    assert(count(a)>count(b),s.id+' '+d)
    const byTime=new Map(a.map((n,k)=>[n.time,k]))
    let examples=0
    for(const [j,n] of b.entries()){
      const k=byTime.get(n.time)
      assert(k!=null&&hands(n).every(c=>hands(a[k]).includes(c)),s.id+' '+d+' '+n.time)
      if(j>=2&&[0,1,2].every(offset=>exact(b[j-offset],a[k-offset])))examples++
    }
    assert(examples>=10,s.id+' '+d)
    shared+=examples
  }
}
for(const s of songs){
  assert.equal(Parts.source(Parts.code(s)),s)
  const low=Parts.arrange(s,false),high=Parts.arrange(s,true)
  assert(!low.soloBacking&&high.soloBacking)
  assert.notEqual(low.drumKit,high.drumKit)
  assert(low.calls.length>0,s.id)
  for(const diff of diffs){
    const a=low.charts[diff],b=high.charts[diff]
    exercise(low,diff);exercise(high,diff)
    assert.notDeepEqual(a.map(n=>n.time),b.map(n=>n.time))
    for(const part of [a,b])assert.notDeepEqual(part.map(n=>n.time),s.charts[diff].map(n=>n.time))
    for(const at of low.calls){
      for(const part of [a,b])assert(part.some(n=>n.beat===at),s.id+' '+at)
      assert(!a.some(n=>n.beat>=at-8&&n.beat<at))
      assert(!b.some(n=>n.beat>=at-16&&n.beat<at-8))
    }
  }
}
console.log(checked,'mobile charts/lessons/duet parts played,',shared,'matching three-note phrases across neighboring levels')
