'use strict'
// Side Step uses a measured eighth-note grid. Each character here is
// one quarter note. Leave rests intact instead of shifting orphaned pickups.
const rows=[
 //                easy     light    normal   hard
 /*  1 theme */ ['d.d.', 'dwd.', 'dwdw', 'dwdw'],
 /*  2       */ ['d.w.', 'd.wd', 'dwwd', 'dwwq'],
 /*  3       */ ['d.Y.', 'dwY.', 'dwY.', 'dwYw'],
 /*  4 verse */ ['d.d.', 'dwd.', 'dwdw', 'Dwdw'],
 /*  5       */ ['d.w.', 'd.wd', 'dww.', 'dwXq'],
 /*  6       */ ['d.d.', 'dwd.', 'dwdw', 'dwdw'],
 /*  7       */ ['W.q.', 'W.q.', 'W.qd', 'Wdqd'],
 /*  8       */ ['d.d.', 'dwd.', 'dwdw', 'Dwdw'],
 /*  9       */ ['d.w.', 'd.wd', 'dww.', 'dwXq'],
 /* 10       */ ['d.d.', 'dwd.', 'dwdw', 'dwdw'],
 /* 11       */ ['w.q.', 'W.q.', 'W.qd', 'Wdqd'],
 /* 12       */ ['d.X.', 'dwX.', 'dwXw', 'dwXw'],
 /* 13 rise  */ ['d.w.', 'dqw.', 'dqw.', 'dqXw'],
 /* 14       */ ['D.w.', 'D.wd', 'Dwwd', 'Dwwd'],
 /* 15       */ ['d.w.', 'dqw.', 'dqXw', 'dqXw'],
 /* 16       */ ['d.w.', 'dww.', 'dwwd', 'dwXq'],
 /* 17 hook  */ ['dwdw', 'dwdw', 'Dwdw', 'Xwdw'],
 /* 18       */ ['dwdw', 'dwdq', 'dwXq', 'dwYq'],
 /* 19       */ ['dwdw', 'dwdw', 'dwdw', 'Dwdw'],
 /* 20       */ ['dwdw', 'dwXw', 'qwXw', 'qwXw'],
 /* 21 hook  */ ['dwdw', 'dwdw', 'Dwdw', 'Xwdw'],
 /* 22       */ ['dwdw', 'dwdq', 'dwXq', 'dwYq'],
 /* 23       */ ['dwdw', 'dwdw', 'dwdw', 'Dwdw'],
 /* 24       */ ['dwdw', 'dwXw', 'qwXw', 'qwXw'],
 /* 25       */ ['dwdw', 'dwdq', 'Dwdq', 'YwXq'],
 /* 26 break */ ['w.q.', 'w.q.', 'w.q.', 'w.q.'],
 /* 27       */ ['d.X.', 'd.X.', 'd.Xw', 'dwXq'],
 /* 28 final */ ['dwdw', 'dwdw', 'Dwdw', 'Xwdw'],
 /* 29       */ ['dwdw', 'dwdq', 'dwXq', 'dwYq'],
 /* 30       */ ['dwdw', 'dwdw', 'dwdw', 'Dwdw'],
 /* 31       */ ['dwdw', 'dwXw', 'qwXw', 'qwXw'],
 /* 32       */ ['dwdw', 'dwdq', 'Dwdq', 'YwXq'],
 /* 33 outro */ ['w.q.', 'w.q.', 'w.qd', 'Wdqd'],
 /* 34       */ ['d.w.', 'dww.', 'dwwq', 'dwXq'],
 /* 35       */ ['d..D', 'd.wD', 'd.YD', 'dwYD']
]
const types={d:'don',w:'ka',q:'ding',D:'bigDon',W:'bigKa',X:'don',Y:'don'}
module.exports=function arrange(s,diffs,timing){
 s.drumKit='club';s.drumGain=1.04;s.offbeats={};s.reprises=[17,21,28]
 s.charts={}
 for(const [level,{id}] of diffs.entries()){
   const notes=s.charts[id]=[]
   for(const [index,parts] of rows.entries()){
     const bar=index+1,line=parts[level]
     if(!/^[dwqDWXY.]{4}$/.test(line))throw Error('Side Step bar '+bar)
     for(let i=0;i<4;i++){
       const v=line[i]
       if(v==='.')continue
       const beat=bar*8+i*2,time=s.grid[beat]
       const phrase=s.sections.filter(p=>p.time<=time).at(-1).name
       let tune=(parseInt(timing.bass[beat>>2],12)-10+18)%12-6
       if(tune>3)tune-=5
       if(tune< -3)tune+=7
       const accent=/[DWXY]/.test(v)
       const velocity=(accent?100:[97,79,93,81][i])+(phrase==='final'?3:phrase==='break'?-18:phrase==='verse'?-6:0)
       const note={id:notes.length+1,beat,time,type:types[v],phrase,velocity,tune}
       if(v==='X'||v==='Y')note.pads=['don',v==='X'?'ka':'ding']
       notes.push(note)
     }
   }
   console.log(s.id,id,notes.length,'on pulse')
 }
}
