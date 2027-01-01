'use strict'
// Side Step: eight columns per bar. L/R are motion beats, played instead
// of a drum. They double as left red / right blue for touch-only play.
// Leave a full beat on both sides of each lean, even at the highest level.
const rows={
 17:['d.w.w.d.','d.wwd.q.','X.wdd.q.','X.wwd.q.'],
 18:['L...R...','L.d.R.w.','L.d.R.w.','L.d.R.w.'],
 19:['w.ddq.d.','w.ddq.d.','w.ddY.dw','wwddYwdw'],
 20:['d.d.w.q.','d.dww.q.','D.dww.q.','D.dwwdq.'],
 21:['R...L...','R.w.L.d.','R.w.L.d.','R.w.L.d.'],
 22:['d.w.d.dd','d.w.d.dw','Y.wdXwdw','YdwwXwdd'],
 23:['d.q.wwd.','d.q.wwd.','d.qwwdX.','ddqwwdX.'],
 24:['L...R...','L.w.R.d.','L.w.R.d.','L.w.R.d.'],
 25:['q.wdd.w.','q.wdd.w.','W.wdd.ww','W.wwdXdw'],
 28:['d.w.w.d.','d.wwd.q.','X.wdd.q.','X.wwd.q.'],
 29:['L...R...','L.d.R.w.','L.d.R.w.','L.d.R.w.'],
 30:['d.wdq.w.','d.wdq.w.','d.wdYdw.','ddwdYdw.'],
 31:['L...R...','L.q.R.d.','L.q.R.d.','L.q.R.d.'],
 32:['d.dqq.d.','d.dqq.d.','D.ddY.d.','D.ddYwdw']
}
const type={L:'don',R:'ka',d:'don',w:'ka',q:'ding',X:'don',Y:'don',D:'bigDon',W:'bigKa'}
module.exports=function arrangeSteps(s){
 s.drumKit='step';s.drumGain=.96
 s.reprises=[17,28]
 for(const [difficulty,id] of ['easy','light','normal','hard'].entries()){
   const old=s.charts[id]
   const list=old.filter(n=>!rows[Math.floor(n.beat/8)])
   for(const [bar,levels] of Object.entries(rows)){
     const line=levels[difficulty]
     if(line.length!==8)throw Error('Invalid step bar '+bar)
     for(let i=0;i<8;i++){
       const key=line[i]
       if(key==='.')continue
       const beat=Number(bar)*8+i,time=s.grid[beat]
       const ref=old.filter(n=>n.beat<=beat).at(-1)
       const note={beat,time,type:type[key],phrase:s.sections.filter(p=>p.time<=time).at(-1).name,
         velocity:/[A-Z]/.test(key)?103:[97,65,82,72,91,68,87,70][i],tune:ref.tune}
       if(key==='X'||key==='Y')note.pads=['don',key==='X'?'ka':'ding']
       if(key==='L'||key==='R')note.sway=key==='L'?-1:1
       list.push(note)
     }
   }
   s.charts[id]=list.sort((a,b)=>a.time-b.time).map((n,index)=>({...n,id:index+1}))
 }
}
