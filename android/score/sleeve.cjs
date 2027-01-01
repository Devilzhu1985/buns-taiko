'use strict'
// 多留一寸, full B recording. pulse includes the pre-roll. The first complete
// measure starts at 1.335 s. Keep the ritardando in the last two vocal lines.
const {pulse,bass}=require('./sleeve.json')
const assert=require('node:assert/strict')
// Four readings of a phrase: keep the opening hand and add replies.
// X/Y = two hands, D/W = flick. Each column is one eighth note.
const parts={
 silk:['q.......','q...w...','q...w.q.','q..dw.q.'],
 lamp:['d...q...','d.w.q...','d.w.q.w.','d.wwq.dw'],
 stitch:['d...w...','d...w.d.','d.q.w.d.','d.qww.dd'],
 turn:['w...d...','w.d.d...','w.d.d.w.','w.ddX.w.'],
 snow:['D...w...','D.w.w...','D.w.w.d.','D.wwX.dq'],
 gate:['W...d...','W...d.w.','W.q.d.w.','W.qdY.ww'],
 thread:['Y...w...','Y.w.w...','Y.wwd.w.','Y.wwd.qw'],
 road:['X...q...','X.w.q...','X.w.q.w.','X.dwq.ww'],
 rise:['d...w...','d.w.w...','d.w.w.dw','d.dwX.dw'],
 lift:['d...d...','d.w.d...','d.w.d.ww','d.wdY.ww'],
 breath:['d.......','d...w...','d...w...','d...w.q.'],
 answer:['q.......','q...d...','q...d.w.','q.w.d.w.'],
 hush:['d.......','d.......','d...w...','d...w...'],
 // One singable four-beat refrain. Hard alternates a low unison and a bell answer.
 hook:['d.w.d.q.','d.w.d.q.','D.w.d.q.','D.wwX.dq'],
 reply:['d.w.d.q.','d.wdd.q.','d.wdY.q.','dwwdY.qw'],
 echo:['d.w.d.q.','d.w.d.q.','d.w.d.qw','Y.dwX.qw'],
 carry:['d.w.d.q.','d.w.d.qw','X.w.d.qw','X.dwddqw'],
 sole:['d.w.d.q.','d.w.d.q.','d.w.d.q.','d.wdd.q.'],
 last:['q.......','q.......','q.......','q.......']
}
// First beat, chapter, display name, then one word per bar.
// The last refrain opens on exposed vocals. Leave space before the band re-enters.
const form=[
 [1,'theme','灯花','silk lamp silk stitch lamp turn silk'],
 [8,'verse','缝衣','stitch lamp stitch turn stitch lamp gate breath'],
 [16,'rise','城墙','rise lamp snow turn rise lamp lift rise'],
 [24,'peak','一寸','hook reply echo carry hook reply echo carry hook reply echo carry hook reply'],
 [38,'break','推门','hush answer breath hush silk'],
 [43,'answer','归途','lamp stitch lamp road stitch lamp gate turn'],
 [51,'return','重逢','stitch lamp stitch road stitch lamp turn breath'],
 [59,'rise','拂霜','rise thread snow turn rise lamp lift'],
 [66,'peak2','归程','hook reply echo carry hook reply echo carry'],
 [74,'rise','鬓雪','rise rise snow lift road rise thread lift rise hush'],
 [84,'final','天明','sole sole echo carry hook reply echo carry'],
 [92,'end','动身','breath answer breath silk breath hush silk hush lamp silk last']
]
const colors={d:'don',w:'ka',q:'ding',X:'don',Y:'don',D:'bigDon',W:'bigKa'}
function sleeve(diffs){
 const grid=pulse.flatMap((t,i)=>i+1<pulse.length?[t,Math.round((pulse[i+1]+t)/2)]:[t])
 const s={id:'sleeve',index:12,edition:113,title:'多留一寸',genre:'国风抒情',accent:'#ffa76c',
   bpm:129,beatMs:60000/129,origin:grid[0],leadMs:-grid[0],durationMs:192280,previewMs:grid[24*8],
   audioUrl:'./suno/sleeve.mp3',grid,barTimesMs:grid.filter((_,i)=>i%8===0),
   sections:form.map(([bar,name,label])=>({pair:(bar-1)/2,name,label,time:grid[bar*8]})),
   gogoRanges:[[24,38],[66,74],[84,92]].map(([a,b])=>[grid[a*8],grid[b*8]]),
   reprises:[24,28,32,66,70,88],stars:{easy:1.5,light:2.5,normal:3.5,hard:4},
   drumKit:'felt',drumGain:.89,offbeats:{},charts:{}}
 for(const [level,{id}] of diffs.entries()){
   const list=s.charts[id]=[]
   for(const [j,[first,phrase,,words]] of form.entries()){
     const bars=words.split(' ')
     assert.equal(first+bars.length,form[j+1]?.[0]??103)
     for(const [offset,name] of bars.entries()){
       const bar=first+offset,line=parts[name][level]
       assert.match(line,/^[dwqXYDW.]{8}$/)
       const shade=bar>=92?.64:bar>=84&&bar<88?.58:bar>=38&&bar<43?.65:
         bar===83?.64:bar===37?.73:bar<8?.8:phrase==='verse'?.81:phrase==='return'?.87:1
       for(let p=0;p<8;p++){
         const key=line[p]
         if(key==='.')continue
         const beat=bar*8+p
         const root=parseInt(bass[Math.floor(beat/4)],12)
         let tune=(root-10+18)%12-6
         if(tune>3)tune-=5
         if(tune< -3)tune+=7
         const strength=/[XYDW]/.test(key)?101:[96,62,76,69,90,63,77,68][p]
         const velocity=Math.max(40,Math.round(strength*shade))
         const n={id:list.length+1,beat,time:grid[beat],type:colors[key],phrase,velocity,tune}
         if(key==='X'||key==='Y')n.pads=['don',key==='X'?'ka':'ding']
         list.push(n)
       }
     }
   }
 }
 return s
}
module.exports=sleeve
