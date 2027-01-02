'use strict'
// Read eight columns per bar. The lead hand answers the drum on beats 2 and 4.
// Each row holds four nested reductions of the same recorded phrase, not a loop
// of the peak imposed on the exposed string cadenza.
const assert=require('node:assert/strict')
const rows={
  A:['d...q...','d...q.w.','d.w.q.w.','d.w.q.wq'],
  B:['d...w...','d.w.w...','d.w.w.q.','d.w.w.qw'],
  P:['q...w...','q.w.w...','q.w.w.d.','q.wqwd.d'],
  F:['D...q...','D...q.w.','D.w.q.w.','D.w.q.dw'],
  S:['W...d...','W...d.w.','W.q.d.w.','W.qwd.dw'],
  J:['X...q...','X.w.q...','X.w.q.d.','X.w.q.dd'],
  K:['Y...w...','Y...w.d.','Y.w.w.d.','Y.w.w.dd'],
  v:['d...w...','d.w.w...','d.w.w..q','d.w.w.dq'],
  u:['d...q...','d...q.w.','d.w.q.w.','d.w.qw.w'],
  h:['q.......','q.......','q...w...','q...w..q'],
  r:['d...w...','d.w.w...','d.w.w.d.','d.dwX.dd'],
  s:['q...w...','q.w.w...','q.w.w.d.','q.wqW.dd'],
  // First ensemble passage; every quarter can be played by a beginner.
  L:['d.w.d.w.','d.w.d.ww','D.w.d.ww','D.wdX.ww'],
  M:['d.w.d.w.','d.w.d.w.','d.dwX.w.','d.dwX.dw'],
  N:['d.w.d.w.','d.w.d.dw','X.w.d.dw','X.wdd.wd'],
  O:['d.w.d.w.','d.w.d.w.','d.wwd.w.','d.wwd.Xd'],
  // Pull back under the sustained vocal. The stage exits fever here.
  V:['d...w...','d.w.w...','d.w.w.q.','d.w.w..q'],
  Z:['d...q...','d.w.q...','d.w.q.w.','d.w.qw.w'],
  // Pick up the low attacks and lift into the two tremolo calls.
  T:['d.w.d.w.','d.wdd.w.','D.wdd.w.','D.wdX.dw'],
  U:['d.w.d.w.','d.w.d.ww','d.dwX.ww','dwdwX.ww'],
  // Identical questions at 53.09 and 60.36. Two ringing plucks answer each.
  C:['d.w.q.q.','d.wwq.q.','D.wwq.q.','D.wwY.q.'],
  H:['d.w.q.q.','d.w.q.q.','d.wwq.q.','X.wqYwq.'],
  I:['d.w.d.w.','d.w.d.ww','D.w.X.ww','D.wdX.ww'],
  R:['d.w.d.w.','d.w.d.w.','d.wdX.w.','d.dwX.dw']
}
// Index is the measure on the original tempo map, including its count-in.
const form=[
  '-', '-', 'B','A','P','F','B','A','S', // 0–8
  'v','u','v','J','v','h','h', // 9–15
  'r','s','K','P',              // 16–19
  'L','M','N','O','V','Z','Z','P', // 20–27
  'T','U','C','H','I','R','C','H','I','R' // 28–37
]
const types={d:'don',w:'ka',q:'ding',D:'bigDon',W:'bigKa',X:'don',Y:'don'}
// After the last unison the solo drifts away from the metronome. Anchor the
// handful of audible plucks, then follow groups of tremolo attacks to the cut.
// Eighth index, onset ms, articulation, first level, strength.
const coda=[
 [304,67625,'D',0,104],
 [306,68102,'q',2,52],[308,68614,'q',0,69],[310,69174,'q',1,61],
 [313,69693,'q',0,73],[315,70050,'q',2,67],[316,70452,'q',1,70],
 [318,70813,'q',3,59],[320,71212,'q',0,72],[322,71703,'q',2,58],
 [325,72390,'q',0,64],[334,74405,'q',0,68],[336,74664,'q',3,58],
 [338,75282,'q',2,50],[339,75480,'q',3,50],
 [340,75662,'q',0,54],[341,75860,'w',2,44],
 [342,76062,'q',0,60],[343,76260,'w',3,48],
 [344,76462,'q',0,63],[345,76658,'w',2,53],
 [346,76862,'q',0,68],[347,77062,'w',3,56],
 [348,77265,'q',0,72],[349,77490,'w',1,60],
 [350,77739,'w',2,66],[351,78027,'d',1,86],[352,78284,'D',0,109]
]
const dPhrases=[[1900,3820],[9650,11300],[17120,18200],[21000,21800],
 [24000,27050],[43700,45800],[54780,56700],[62020,64000],[69980,73900]]
function writeRiver(s,diffs){
 s.drumGain=.92;s.drumKit='river';s.dPhrases=dPhrases
 s.reprises=[30,34]
 // Sections and stage cues follow the B recording's stops, not the centre
 // of an arbitrary two-bar block.
 s.sections=[[1,'theme','启舟'],[8,'verse','问水'],[16,'rise','催桨'],
 [20,'peak','破雾'],[24,'break','听风'],[27,'rise','起势'],
 [28,'peak2','追光'],[30,'final','渡江'],[38,'break','听弦'],[42,'end','归岸']]
 .map(([b,name,label])=>({pair:(b-1)/2,name,label,time:s.grid[b*8]}))
 s.gogoRanges=[[20,24],[28,30],[30,38]].map(([l,r])=>[s.grid[l*8],s.grid[r*8]])
 for(let i=0;i<coda.length-1;i++){
   const [left,x]=coda[i],[right,y]=coda[i+1]
   for(let t=left;t<right;t++)s.grid[t]=Math.round(x+(y-x)*(t-left)/(right-left))
 }
 const [last,at]=coda.at(-1)
 for(let i=last;i<s.grid.length;i++)s.grid[i]=Math.round(at+(i-last)*s.beatMs/2)
 s.sections.at(-2).time=s.grid[304]
 s.sections.at(-1).time=s.grid[340]
 s.gogoRanges.at(-1)[1]=s.grid[304]
 s.barTimesMs=s.grid.filter((_,i)=>i%8===0)
 s.offbeats={}
 s.charts={}
 for(const {id} of diffs){
   const level={easy:0,light:1,normal:2,hard:3,master:3}[id]
   const notes=s.charts[id]=[]
   function emit(beat,key,velocity){
     const time=s.grid[beat]
     const phrase=s.sections.filter(p=>p.time<=time).at(-1).name
     // The plucked sample rings at E4. Rest on E over C and Em, use D
     // only over the D passages. Keep repeated tremolo attacks on one string.
     const tune=(key==='q'||key==='Y')&&dPhrases.some(([a,b])=>a<=time&&time<b)?-2:0
     const n={id:notes.length+1,beat,time,type:types[key],phrase,velocity,tune}
     if(key==='X'||key==='Y')n.pads=['don',key==='X'?'ka':'ding']
     notes.push(n)
   }
   for(let b=2;b<form.length;b++){
     const line=rows[form[b]][level]
     assert.equal(line.length,8)
     for(let p=0;p<8;p++)if(line[p]!=='.'){
       const key=line[p]
       const dynamic=/[XYDW]/.test(key)?103:[98,62,79,72,96,66,81,68][p]
       const levelBias=(b===14||b===15)?.65:b>=24&&b<=26?.77:b===37?1.04:1
       emit(b*8+p,key,Math.round(dynamic*levelBias))
     }
   }
   for(const [idx,,key,first,velocity] of coda)if(level>=first)emit(idx,key,velocity)
 }
}
module.exports=writeRiver
