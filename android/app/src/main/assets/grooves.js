'use strict'
// One position per eighth on each song's measured grid. Use the same hand
// sequence for the pickup wherever it returns. A dot is a rest.
;(()=>{
  const notes={d:'don',w:'ka',q:'ding',X:'don',Y:'don',D:'bigDon',W:'bigKa'}
  const walk=['d.w.d.w.','d.w.d.w.','d.w.d.w.','d.w.d.w.']
  const turn=['d.w.d.ww','d.w.d.ww','d.w.X.ww','X.w.d.ww']
  const lift=['d...d.w.','d.w.d.w.','D.w.d.w.','D.wdd.w.']
  function side(put){
    // Keep the old attacks and the two rims at every turnaround. Teach
    // the second-beat answer in pairs, then layer it under the chorus.
    put([4,12],['d...w.d.','d.w.X.ww','d.w.X.ww','d.wdX.ww'])
    put([5,9],['d...w...','d.w.w.d.','d.w.w.d.','d.w.X.dq'])
    put([6,10,14],['d.w.d...','d.w.d.w.','d.w.d.dw','D.w.X.dw'])
    put([7,15],['d.w.d.w.','D.w.d.w.','D.wdX.w.','D.wdX.dw'])
    put([8,16,20,24,31],['d.w.d.ww','d.w.X.ww','d.w.X.ww','X.wdX.ww'])

    // The first beat of 28 is upgraded to red + blue by the dance chart.
    // Keep the next beat clear of pickups so both hands can recover.
    put([17,21,28],['d.w.d.w.','d.w.d.w.','d.wdX.w.','d.wdX.w.'])
    put([18,22,29],['d.w.Y.q.','d.w.Y.q.','D.w.Y.q.','D.w.Y.dq'])
    put([19,23,30],['d.w.d.w.','d.w.d.dw','D.w.X.dw','X.wdX.dw'])
  }
  function ticket(put){
    // Leave the two repeated sung lines space, then answer the sax with
    // the same two rim hits. Let the bell ring out before the turnaround.
    put([1],['......q.','......q.','.....dq.','.....dq.'])
    put([7,11],lift)
    put([8,12],['d.w.d.w.','d.w.d.ww','d.w.X.ww','X.w.d.ww'])
    put([14,16],['w...q...','w.d.q...','W.d.q.d.','W.d.q.dw'])
    put([17,21,25,28,37],turn)
    put([18,20],['d...w.q.','d.w...q.','D.w...q.','D.w.d.q.'])
    put([19],['d.w.d.w.','d.w.d.w.','d.w.d.dw','d.w.X.dw'])
    put([22,26,34],walk)
    put([23,27,35],['q.w.d.q.','q.w.d.q.','Y.w.d.dq','Y.wdd.dq'])
    put([24,36],['d.w.d.q.','d.w.d.dq','D.w.d.dq','D.wdX.dq'])
    put([38],['d.w.d.q.','d.w.d.q.','D.w.d.q.','X.w.d.dq'])
  }
  function bell(put){
    // Bass question, bright answer. Use the low hit and the chime for
    // the two syllables of the title. Resolve on the familiar pickup.
    put([5,9],['d...w...','d.w.d...','d.w.d..w','d.wdd..w'])
    put([6,10],['w...q...','w.d.q...','w.d.q..d','w.ddq..d'])
    put([7,11],lift)
    put([8,12],['d.w.d.w.','d.w.d.ww','d.w.X.ww','X.w.d.ww'])
    put([13,27],['d...w...','d.w.w...','d.w.d.q.','d.wdd.q.'])
    put([15],walk)
    put([16,20,28,32],turn)
    put([17,19,24,26,29,31],['d.q.d.w.','d.q.d.ww','D.q.X.dw','D.qdX.dw'])
    put([18,25,30],['w.d.w.q.','w.d.w.dq','w.d.w.dq','w.ddX.dq'])
  }
  const arrange={sidestep:side,ticket,bell}
  function score(song){
    const charts={}
    for(const [level,[id,original]] of Object.entries(song.charts).entries()){
      const bars=new Map()
      arrange[song.id]((numbers,lines)=>{
        for(const number of numbers)bars.set(number,lines[level])
      })
      const result=original.filter(n=>!bars.has(Math.floor(n.beat/8)))
      for(const [bar,line] of bars){
        const anchors=original.filter(n=>Math.floor(n.beat/8)===bar)
        for(let j=0;j<8;j++){
          const symbol=line[j]
          if(symbol==='.')continue
          const beat=bar*8+j,time=song.grid[beat]
          const ref=anchors.reduce((a,b)=>Math.abs(a.beat-beat)<=Math.abs(b.beat-beat)?a:b)
          const velocity=/[XYDW]/.test(symbol)?101:[100,69,85,72,95,73,87,74][j]
          const note={beat,time,type:notes[symbol],phrase:ref.phrase,tune:ref.tune,velocity}
          if(symbol==='X'||symbol==='Y')note.pads=['don',symbol==='X'?'ka':'ding']
          result.push(note)
        }
      }
      charts[id]=result.sort((a,b)=>a.time-b.time).map((n,i)=>({...n,id:i+1}))
    }
    const sideStep=song.id==='sidestep'
    const stars=sideStep?{easy:1.5,light:2.5,normal:3.5,hard:4.5}:song.stars
    return {...song,charts,stars,groove:true,board:(sideStep?'groove2:':'groove1:')+song.id}
  }
  window.BunsGrooves=new Map(window.BunsFestival.filter(s=>arrange[s.id]).map(s=>[s.id,score(s)]))

  // A separate chart, so turning the dance off restores both the old
  // notes and their scores. Bar 24 keeps its pickup, bar 28 lands on both pads.
  const song=window.BunsGrooves.get('sidestep')
  const quarters=bar=>Array.from({length:4},(_,i)=>song.grid[bar*8+i*2])
  const dance={
    ready:quarters(24)[0], moves:[...quarters(25),...quarters(26)],
    countIn:quarters(27), returnAt:quarters(28)[0]
  }
  const charts={}
  for(const [level,notes] of Object.entries(song.charts)){
    charts[level]=notes.filter(n=>n.time<dance.moves[0]||n.time>=dance.returnAt)
      .map((n,i)=>n.time===dance.returnAt
        ? {...n,id:i+1,type:'don',pads:['don','ka'],velocity:101}
        : {...n,id:i+1})
  }
  window.BunsDance={...song,charts,dance,board:'dance2:'+song.id}
})()
