'use strict'
// Song-specific one-bar anchors. On Easy the same four strokes repeat on every
// downbeat and backbeat. The next two levels keep them and add pickups/accents.
// The last pair is an idiomatic response for Hard. ':' pushes a note by 1/16.
const hooks={
 'classic-matsuri':['dwdw','D.wdd.dw','X.dwY.ww'],
 'classic-candy':['dqdw','d.qwX.dq','Y.wdd.qw'],
 'classic-neon':['dwdq','d.w:d.dw','Y.dwX.qw'],
 'classic-forest':['dwqw','d.wdq.w.','D.w.Y.dw'],
 'classic-odaiko':['ddww','D.ddw.ww','X.ddW.dw'],
 matsuri:['dqdw','d.qwX.dw','W.dwY.qw'],
 candy:['dwdq','d.wqd.qw','D.wdX.q.'],
 neon:['dwdw','Y.w:d.dw','d.wdX.wq'],
 forest:['dwqw','D.w.q.dw','d.wwY.w.'],
 odaiko:['ddwd','D.ddX.dw','wdd.W.dd'],
 sidestep:['dwwd','d.wwX.dw','Y.w:d.wd'],
 bell:['dwdq','D.w:d.dq','d.wwY.qd'],
 rooftop:['dwdw','X.dwd.ww','d.qwY.dw'],
 popbox:['ddww','dwd.X.ww','d.dwY.ww'],
 ticket:['dwdq','d.w:d.qw','Y.wdX.qw'],
 relay:['dwdw',null,null]
}
const types={d:'don',w:'ka',q:'ding',X:'don',Y:'don',D:'bigDon',W:'bigKa'}
function chorus(s,slug,level,list,timing){
 const main=hooks[slug]
 const sections=s.gogoRanges.map(([start,end])=>[s.grid.indexOf(start)/8,s.grid.indexOf(end)/8])
 const inside=b=>sections.find(([a,z])=>a<=b&&b<z)
 const keepSolo=b=>slug==='relay'&&b>=37
 list=list.filter(n=>!inside(n.beat/8)||keepSolo(n.beat/8)||(level===3&&slug==='relay'))
 if(!(level===3&&slug==='relay')){
   for(const [a,z] of sections)for(let bar=a;bar<z;bar++){
     if(keepSolo(bar))continue
     if(!Number.isInteger(bar)||bar<1)throw Error(s.title+' invalid peak')
     const ref=s.reprises.find(b=>bar===b||bar===b+1)
     const phrase=s.sections.filter(p=>p.time<=s.grid[bar*8]).at(-1).name
     const offset=bar-(ref??a),reply=offset%2
     const line=[...main[0]].flatMap(c=>[c,'.'])
     if(level===1&&reply)line[7]=line[6]==='w'?'d':'w'
     if(level===2){
       if(reply){line[7]='w';line[4]=line[4]==='q'?'Y':'X'}
       else {line[3]='d';if(offset%4===0)line[0]='D'}
     }
     if(level===3){
       line.splice(0,line.length,...main[1+reply])
       if(offset%4===3)line[7]='w'
     }
     for(let i=0;i<8;i++){
       const symbol=line[i]
       if(!types[symbol])continue
       const g=bar*8+i,beat=g+(line[i+1]===':'?.5:0)
       if(beat!==g)s.offbeats[beat]=timing.push[g]??Math.round((s.grid[g]+s.grid[g+1])/2)
       let tune=(parseInt(timing.bass[Math.floor(g/4)],12)-10+18)%12-6
       tune=tune>3?tune-5:tune< -3?tune+7:tune
       const velocity=(/[XYDW]/.test(symbol)?100:[98,68,84,73,95,73,84,75][i])+(phrase==='final'?3:0)
       const note={beat,time:s.offbeats[beat]??s.grid[beat],type:types[symbol],phrase,velocity,tune}
       if(symbol==='X'||symbol==='Y')note.pads=['don',symbol==='X'?'ka':'ding']
       list.push(note)
     }
   }
 }
 list.sort((a,b)=>a.time-b.time)
 // Put any missing gestures at a spacious entrance outside the repeated chorus.
 // Never turn a fast pickup into a swipe or a two-hand chord.
 const available=list.filter((n,i)=>!inside(n.beat/8)&&n.beat%4===0&&!n.pads&&
   (n.type==='don'||n.type==='ka')&&(list[i+1]?.time??s.durationMs)-n.time>=410&&
   n.time-(list[i-1]?.endTime??list[i-1]?.time??-500)>=340)
 for(const code of ['Y','X','D','W']){
    const right=code==='X'?'ka':code==='Y'?'ding':null
    if(list.some(n=>right?n.pads?.[1]===right:n.type===types[code]))continue
    const prefer=code==='W'?'ka':'don'
    const note=available.find(n=>n.type===prefer&&n.beat%8===0)||available.find(n=>n.type===prefer)||available[0]
    if(!note)throw Error(s.title+' no space for '+code)
    available.splice(available.indexOf(note),1)
    note.type=types[code];note.velocity=97
    if(right)note.pads=['don',right]
 }
 return list.map((n,i)=>({...n,id:i+1}))
}
module.exports=chorus
