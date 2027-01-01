// Build by running node android/score/compose.cjs. The original backing, tempo maps,
// section boundaries and artwork belong to the individual song files.
'use strict'
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict')
const {pieces,rolls}=require('./parts.cjs'),timing=require('./timing.json'),relay=require('./relay.json')
const base=path.resolve(__dirname,'../app/src/main/assets')
const {SONGS,DIFFS}=require(base+'/songs.js'),win={}
for(const file of ['charts','encore','voices'])vm.runInNewContext(fs.readFileSync(base+'/suno/'+file+'.js','utf8'),{window:win})
const types={d:'don',w:'ka',q:'ding',D:'bigDon',W:'bigKa',X:'don',Y:'don',r:'roll'}
const lead={matsuri:8,rooftop:12,popbox:12,ticket:12,relay:12}
// Final contact, in eighths from the grid origin. End before the exposed vocal / reverb.
const last={'classic-matsuri':648,'classic-candy':603,'classic-neon':628,'classic-forest':560,
 'classic-odaiko':632,matsuri:256,candy:288,neon:368,forest:304,odaiko:380,sidestep:286,
 bell:286,rooftop:348,popbox:288,ticket:316,relay:304}
const endVoice={forest:'q','classic-forest':'q',ticket:'Y',neon:'Y',candy:'Y',bell:'Y',popbox:'X',relay:'d'}
const chorus=require('./chorus.cjs'),writeRiver=require('./river.cjs')
const pulse={theme:.92,verse:.87,answer:.91,rise:.97,break:.75,peak:1,peak2:1,final:1.04,end:.91,return:.94}
function handWrite(line){
 assert.match(line,/^[dwqXYDW.:]{8}$/)
 return Array.from(line).flatMap((v,i)=>types[v]?[{v,pos:i+(line[i+1]===':'?.5:0)}]:[])
}
function arrange(s,classic){
 if(s.id==='sidestep')return require('./sidestep.cjs')(s,DIFFS,timing.sidestep)
 if(s.id==='river')return writeRiver(s,DIFFS)
 const slug=(classic?'classic-':'')+s.id
 const [kit,priority,gain,...lines]=pieces[slug]
 const [a,b,c,d,e,f,g,h,j,k,l]=lines.join(' ').split(' ').map(handWrite)
 const {bass,push}=timing[slug],limit=last[slug]
 assert(limit<s.grid.length && s.grid[limit]<=s.durationMs-700)
 s.drumKit=kit;s.drumGain=gain
 const close=endVoice[slug]||'D'
 const parts=s.sections.map(p=>({...p,bar:Math.round(s.grid.findIndex(t=>t>=p.time)/8)}))
 const split={},score=[]
 if(slug==='relay'){
  s.reprises=[19,23]
  // The backing stops at bar 37. Keep the exposed vocal outside the bonus section.
  s.gogoRanges.at(-1)[1]=s.grid[37*8]
 }
 s.reprises=s.reprises.filter(b=>s.gogoRanges.some(([a,z])=>s.grid[8*b]>=a&&s.grid[8*b]<z))
 const byTime=t=>s.sections.filter(p=>p.time<=t).at(-1)?.name||'theme'
 for(let bar=1;bar*8<=limit;bar++){
  const sec=parts.filter(p=>p.bar<=bar).at(-1)||parts[0]
  const next=parts.find(p=>p.bar>bar)
  const phrase=sec.name,age=bar-sec.bar,turn=age%4
  const rep=s.reprises.find(start=>bar===start||bar===start+1)
  let row=({
   theme:[c,d,g,h],verse:[c,d,c,h],return:[g,d,c,h],answer:[g,h,c,d],
   rise:[e,f,e,l],peak:[a,b,g,h],peak2:[g,h,a,b],final:[a,b,g,h],
   break:[j,k,c,k],end:[j,k,g,h]
  }[phrase]||[c,d,g,h])[turn]
  if(!rep && next?.bar===bar+1 && ['rise','peak','peak2','final','end'].includes(next.name))row=l
  if(rep)row=bar===rep?a:b
  if(slug==='relay'){
   const origin=bar===19||bar===20?bar+4:bar
   if(relay[origin]){
    row=relay[origin].map(([step,t,v,level])=>({v,pos:step/2,level,time:origin===bar?t:null}))
    if(bar===22)row=[{v:'d',pos:0,level:70},...row]
   }
  }
  // Preserve the hook across difficulties. Drop ghost strokes first, then offbeat replies.
  let items=row.map(it=>({...it,beat:bar*8+it.pos})).filter(it=>it.beat>=(lead[slug]||8)&&it.beat<=limit)
  if(bar===Math.floor(limit/8)){
   items=items.filter(it=>it.beat<=limit-2)
   items.push({v:close,beat:limit,pos:limit%8,level:slug==='relay'?44:96})
  }
  const weight=i=>{
   const slot=Math.floor(i.pos)
   return priority.indexOf(slot.toString())-(i.v==='D'||i.v==='W'?9:i.v==='Y'||i.v==='X'?2:0)
  }
  const order=[]
  for(const side of [0,1]){
   const group=items.filter(it=>Math.floor(it.pos/4)===side).sort((x,y)=>weight(x)-weight(y))
   if(group.length)order.push(group[0])
  }
  order.push(...items.filter(it=>!order.includes(it)).sort((x,y)=>weight(x)-weight(y)))
  for(const it of items){
   const {beat,pos,v}=it
   if(Number.isInteger(beat)){
    if(it.time!=null){assert(Math.abs(s.grid[beat]-it.time)<31);s.grid[beat]=it.time}
   }else{
    const i=Math.floor(beat)
    split[beat]=it.time??push[i]??Math.round((s.grid[i]+s.grid[i+1])/2)
   }
   const time=split[beat]??s.grid[beat]
   const slot=Math.floor(pos),strong=/[DXYW]/.test(v)
   const level=it.level??Math.round((strong?100:slot===0?99:slot===4?94:pos%2===0?87:slot===7?80:69)*(pulse[phrase]||.91))
   // Reference pitch is Bb. Use the nearest octave of the measured bass or its fifth.
   let root=parseInt(bass[Math.floor(beat/4)],12)
   let shift=(root-10+18)%12-6
   if(shift>3)shift-=5
   if(shift< -3)shift+=7
   const tune=shift
   const rank=order.indexOf(it)
   let min=rank<2?0:rank===2?1:rank===3?2:3
   if(rank===2 && !rep && (phrase==='break'||(phrase==='verse'&&turn===0)))min=2
   if(rank===4 && !rep && ['final','peak2','rise'].includes(phrase)&&turn===3)min=2
   if(rank===2 && classic && turn===2 && !rep)min=0
   if(rank===3 && (turn===0||phrase==='verse'||phrase==='break')&&!rep)min=3
   if(rank===3 && rep && ['bell','forest','classic-forest','candy','sidestep'].includes(slug))min=3
   score.push({beat,time,v,level,tune,min,rep,phrase:byTime(time)})
  }
 }
 // The last exposed line of the rock song is deliberately left to the vocalist.
 s.offbeats=split
 s.charts={}
 for(const [level,{id}] of DIFFS.entries()){
  let list=score.filter(x=>x.min<=level).map(i=>({...i}))
  for(const [bar,pos,len,threshold] of rolls[slug]||[]){
   if(level<threshold)continue
   const beat=bar*8+pos
   list=list.filter(i=>i.beat<beat||i.beat>beat+len)
   list.push({beat,time:s.grid[beat],endTime:s.grid[beat+len],phrase:'fill',v:'r',level:75,tune:0})
  }
  list.sort((a,b)=>a.time-b.time)
  // Easy keeps the pulse, with paired notes at the spacious answers. On Light
  // add them back on the hook. A missing hand never creates a new chord sound.
  if(level<2){
   for(const mark of ['X','Y','W','D']){
    const events=list.filter(x=>x.v===mark)
    const paired=mark==='X'||mark==='Y'
    const keep=new Set()
    let lastTime=-1e6
    for(const x of events){
     if(x.rep)continue
     const gap=paired?(level?10000:14500):(level?5600:9000)
     if(x.time-lastTime>=gap){keep.add(x);lastTime=x.time}
    }
    // Keep the two-bar reprises identical even when they fall in different sections.
    const hook=level===1&&(!paired||mark==='X')||!keep.size
    for(const x of events){
     if(x.rep?hook:keep.has(x))continue
     x.v=paired?(mark==='X'?'w':'q'):mark.toLowerCase()
    }
   }
  }
  s.charts[id]=list.map(({beat,time,v,tune,level:volume,endTime,phrase,rep},index)=>{
   const next=list[index+1]
   if((v==='D'||v==='W')&&(next?.time??s.durationMs)-time<390)v=v.toLowerCase()
   const n={id:index+1,beat,time,type:types[v],phrase,velocity:volume,tune}
   if(v==='X'||v==='Y')n.pads=['don',v==='X'?'ka':'ding']
   if(endTime)n.endTime=endTime
   return n
  })
  s.charts[id]=chorus(s,slug,level,s.charts[id],timing[slug])
 }
 console.log(slug,DIFFS.map(({id})=>s.charts[id].length).join(' / '))
}
for(const s of SONGS)arrange(s,true)
win.BunsFestival=win.BunsFestival.filter(s=>s.id!=='sleeve')
for(const s of win.BunsFestival)arrange(s,false)
win.BunsFestival.push(require('./sleeve.cjs')(DIFFS))
const json=x=>JSON.stringify(x).replaceAll('},{"id":','},\n{"id":')
const save=(file,src)=>{
 if(process.argv.includes('--check'))assert(fs.readFileSync(path.join(base,file),'utf8').replaceAll('\r','')===src,file+' needs rebuilding')
 else fs.writeFileSync(path.join(base,file),src)
}
const wrap=fs.readFileSync(base+'/songs.js','utf8').replaceAll('\r','')
save('songs.js',wrap.slice(0,wrap.indexOf(' const SONGS='))+' const SONGS='+json(SONGS)+'\n'+wrap.slice(wrap.indexOf(' return {SONGS,')))
const sets=win.BunsFestival
save('suno/charts.js','window.BunsFestival='+json(sets.slice(0,7))+';\n')
save('suno/encore.js','window.BunsFestival.push(...'+json(sets.slice(7,9))+')\n')
save('suno/voices.js','window.BunsFestival.push(...'+json(sets.slice(9))+')\n')
