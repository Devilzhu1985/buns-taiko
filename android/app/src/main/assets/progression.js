'use strict'
// Keep the original measured performances as guides. Work backwards from the
// master take: remove fills, then peel a hand off a chord or simplify a flick.
// Moving an attack, or substituting a different drum on it, is never allowed.
;(()=>{
  const count=a=>a.length+a.filter(n=>n.pads).length
  const basic=n=>n.type==='bigDon'?'don':n.type==='bigKa'?'ka':n.type
  const signature=n=>n.pads?n.pads[1]==='ka'?'X':'Y':n.type
  const guides={
    // Local eighth positions of each repeated answer. The last two taps
    // introduce the pickup before it is combined with the next downbeat.
    matsuri:[4,6,7],candy:[2,4,5],forest:[0,3,4],neon:[2,3,6],odaiko:[0,2,3],
    sidestep:[4,6,7],bell:[0,2,3],river:[2,3,4],rooftop:[0,3,4],popbox:[0,1,4],
    ticket:[4,6,7],relay:[0,2,3],sleeve:[0,3,4],blink:[0,3,4]
  }
  function simplify(s,parent,level,goal){
    const easy=level==='easy',hard=level==='hard'
    const old=new Map(s.charts[level].map(n=>[n.time,n]))
    const core=new Map(s.charts.easy.map(n=>[n.time,n]))
    const group=n=>Math.floor(n.beat/8)
    const bars=new Map(),choices=[]
    const tag=guides[s.id]
    for(const n of parent){
      const bar=group(n)
      if(!bars.has(bar))bars.set(bar,[])
      bars.get(bar).push(n)
    }
    const selected=new Set(),strong=new Set()
    const special=n=>n.pads||n.type.startsWith('big')
    const canKeep=n=>!special(n)||old.has(n.time)&&signature(old.get(n.time))===signature(n)
    // Teach one intact cell at a time. Reuse the same locations in a reprise
    // rather than distributing extra taps at random throughout the song.
    for(const [bar,row] of bars){
      const hook=s.gogoRanges.some(([a,b])=>row[0].time>=a&&row[0].time<b)
      const phrase=s.reprises.find(b=>bar>=b&&bar<b+2)
      const place=phrase==null?bar%4:bar-phrase+2
      const answer=place===0||place===3
      const step=s.id==='sidestep'&&s.groove
      const motif=(easy?place===0:answer)&&row.length>=3&&bar>1
      const keep=(n,full=false)=>{selected.add(n);if(full)strong.add(n)}
      if(!hard){
        keep(row[0])
        if(row.length>=3){
          const reply=row.find(n=>n.beat%8===4)||row.find(n=>n.time-row[0].time>=s.beatMs*1.45)
          if(reply)keep(reply)
        }
        if(motif){
          let best=-Infinity,pick=0
          for(let i=0;i<=row.length-3;i++){
            const line=row.slice(i,i+3)
            const score=line.reduce((sum,n)=>sum+(tag.includes(n.beat%8)?3:0)+(canKeep(n)?1:0),0)
              -(line[2].time-line[0].time<(easy?660:450)?8:0)
            if(score>=best){best=score;pick=i}
          }
          for(const n of row.slice(pick,pick+3)){
            if(easy&&n.beat%2&&row.some(m=>selected.has(m)&&Math.abs(n.time-m.time)<300&&basic(m)!=='don'&&basic(m)!==basic(n)))continue
            keep(n)
          }
        }
      }
      let previousStrong=false
      for(const [i,n] of row.entries()){
        const prev=row[i-1],after=row[i+1],j=n.beat%8
        if(n.type==='roll'||n===parent[0]||n===parent.at(-1)||hard&&old.has(n.time)
           ||s.dance&&n.time===s.dance.returnAt)keep(n)
        if(hard&&!selected.has(n))continue
        if(s.dance&&n.time===s.dance.returnAt)keep(n,true)
        const inherits=canKeep(n)
        const short=prev&&n.time-prev.time<340||after&&after.time-n.time<340
        const lead=step&&[8,16,20,24,31].includes(bar)&&j>=6
        if(lead)keep(n)
        if(special(n)){
          const teach=(easy?place===0&&bar%8===0:answer)&&!short&&(j===0||j===4)&&bar>2
          if((hard&&inherits)||(!hard&&(inherits||teach)&&(!easy||!short)&&!previousStrong)){
            keep(n,true);previousStrong=true
          }
        }
        const priority=(core.has(n.time)?9:0)+(old.has(n.time)?5:0)+(j%2===0?6:0)
          +(hook?3:0)+(tag.includes(j)?3:0)+(answer?1:0)+(j===4?2:0)
          +(inherits?1:0)+(lead?8:0)-(short&&easy&&j%2?2:0)
        choices.push({n,priority})
      }
    }
    // Space out fast pickups and preserve rests left by the arranger.
    let total=selected.size+[...strong].filter(n=>n.pads).length
    choices.sort((a,b)=>b.priority-a.priority||a.n.beat%16-b.n.beat%16)
    if(!hard)for(const {n} of choices){
      if(total>=goal)break
      if(selected.has(n))continue
      if(easy&&n.beat%2){
        const row=bars.get(group(n))
        if(row.some(m=>selected.has(m)&&m.beat%2&&Math.abs(m.beat-n.beat)<4)||
           row.filter(m=>selected.has(m)&&Math.abs(n.time-m.time)<320).length>=2)continue
      }
      selected.add(n);total++
    }
    // Keep examples of both hands and both swipe directions in each level.
    for(const type of ['X','Y','bigKa','bigDon']){
      if([...strong].some(n=>signature(n)===type))continue
      const match=choices.find(({n})=>signature(n)===type&&selected.has(n))||choices.find(({n})=>signature(n)===type)
      if(match){selected.add(match.n);strong.add(match.n)}
    }
    let lastRight=null
    return parent.filter(n=>selected.has(n)).map((n,i)=>{
      const note={...n,id:i+1}
      if(!strong.has(n)&&special(n)){
        const ref=old.get(n.time)||core.get(n.time)
        const right=n.pads?.[1]
        note.type=right?(ref&&basic(ref)===right&&(!lastRight||lastRight.col===right||n.time-lastRight.time>=280)?right:'don'):basic(n)
        delete note.pads
      }
      const col=note.pads?.[1]||basic(note)
      if(col==='ka'||col==='ding')lastRight={time:note.time,col}
      if(s.id==='river')note.tune=col==='ding'&&s.dPhrases.some(([a,b])=>a<=n.time&&n.time<b)?-2:0
      return note
    })
  }
  // Half-open bar spans on the measured grids, including their count-in.
  // Mark quiet vocal phrases by recording, not by a global BPM threshold.
  const spaces={
    'c-matsuri':[5,13,25,33,49,53], 'c-candy':[9,15,25,29,45,55],
    'c-neon':[9,13,45,53], 'c-forest':[9,15,25,33,45,57], 'c-odaiko':[9,15,25,27,45,53],
    matsuri:[1,3], candy:[5,7], neon:[1,3], forest:[1,7], odaiko:[25,29],
    sidestep:[3,5], bell:[1,5,7,9], river:[14,16,38,43],
    rooftop:[1,4], popbox:[1,3], ticket:[5,7,11,13], relay:[9,17],
    sleeve:[1,4,7,15,18,22,38,46,50,54,94,103], blink:[0,4,14,16,20,22,44,46,65,70], train:[0,3,14,16,26,28.5]
  }
  function quiet(song,beat){
    const t=song.grid[Math.floor(beat)]
    if(song.dance&&t===song.dance.returnAt)return false
    const spans=spaces[(window.BunsSongs.SONGS.includes(song)?'c-':'')+song.id]
    const bar=Math.floor(beat/8)
    for(let i=0;i<spans.length;i+=2)if(bar>=spans[i]&&bar<spans[i+1])return true
    let part
    for(const section of song.sections){
      if(section.time>t)break
      part=section.name
    }
    return part==='break'||part==='bridge'||part==='end'
  }
  window.BunsQuiet=quiet
  // Preserve the same attacks in each difficulty. Give a sung phrase a
  // single answer and a clean rest; reopen the full pattern at the lift.
  function breathe(s,charts){
    const allowed=new Set()
    for(const [level,key] of ['easy','normal','hard','master'].entries()){
      const notes=charts[key]
      const bars=new Map()
      for(const n of notes){
        if(n.type==='roll'||n===notes[0]||n===notes.at(-1)||!quiet(s,n.beat)){allowed.add(n.time);continue}
        const bar=Math.floor(n.beat/8)
        if(!bars.has(bar))bars.set(bar,[])
        bars.get(bar).push(n)
      }
      for(const [bar,row] of bars){
        const sparse=bar%2===1
        const cap=(sparse?[1,1,2,3]:[2,2,3,4])[level]
        const rank=n=>allowed.has(n.time)?-1:n.beat%8===0?0:n.beat%8===4?1:n.beat%2===0?2:3
        row.sort((a,b)=>rank(a)-rank(b))
        const chosen=[]
        for(const n of row){
          if(!allowed.has(n.time)&&(chosen.length>=cap||chosen.some(t=>Math.abs(t-n.time)<(level<2?s.beatMs*1.4:s.beatMs*.85))))continue
          allowed.add(n.time);chosen.push(n.time)
        }
      }
      charts[key]=notes.filter(n=>allowed.has(n.time)).map((n,i)=>({...n,id:i+1}))
    }
    return charts
  }
  const songs=[...window.BunsSongs.SONGS,...window.BunsFestival,...window.BunsGrooves.values(),window.BunsDance]
  for(const s of songs){
    if(s.handGraded)continue // Nested 12/8 cells are voiced per difficulty in the score.
    const master=s.charts.master
    const lo=count(s.charts.easy),span=count(s.charts.normal)-lo
    const hard=simplify(s,master,'hard')
    const normal=simplify(s,hard,'normal',Math.round(lo+.83*span))
    const easy=simplify(s,normal,'easy',Math.round(lo+.30*span))
    // In the busiest songs leave a little air before expert fills. Keep every
    // learned onset, signature response, roll and gesture.
    const inherited=new Set(normal.map(n=>n.time))
    const trim=Math.min(Math.floor((count(hard)-count(normal))*0.25),count(hard)-Math.round(count(normal)*1.28))
    const omit=new Set(hard.filter(n=>!inherited.has(n.time)&&!n.pads&&n.type==='don'&&n.beat%2&&
      !s.reprises.some(b=>n.beat>=b*8&&n.beat<b*8+16)).sort((a,b)=>a.velocity-b.velocity).slice(0,Math.max(0,trim)))
    s.charts=breathe(s,{easy,normal,hard:hard.filter(n=>!omit.has(n)),master})
  }
})()
