'use strict'
// One More Stop. Measure the piano/bass every six triplet pulses.
// An eighth pair is long-short; the inner triplet lives halfway across the long slot.
;(()=>{
  const anchors=[
    120,2320,4520,6720,8970,11205,13415,15610,17850,20065,22285,24460,
    26615,28895,31130,33400,35650,37870,40110,42315,
    44655,46875,49195,51430,53640,55860,58035,60260,62500,64760,67010,69225,
    71435,73565,75705,77890,80085,82265,84420,86580,88730,90960,93145,95365,
    97640,99880,102155,104345,106550,108725,110920,113105,115300,117545,119770,121990,124205,
    126390,128560,130850,133150,135495,137750,139875,142085,144365,146595
  ]
  const grid=[],offbeats={}
  for(let k=0;k<anchors.length-1;k++){
    const a=anchors[k],unit=(anchors[k+1]-a)/6
    for(const j of [0,2,3,5])grid.push(Math.round(a+j*unit))
  }
  grid.push(anchors.at(-1))
  const sections=[
    [0,'theme','夜雨'],[2,'verse','窗上的家'],[6,'verse','冬日列车'],[8,'rise','多坐一站'],
    [10,'peak','One More Stop'],[14,'break','灯影'],[16,'verse','多年以后'],
    [20,'rise','空座位'],[22,'peak2','又见你'],[26,'bridge','两棵树'],
    [28.5,'final','再坐一站'],[32.5,'end','到家']
  ].map(([b,name,label])=>({pair:b/2,name,label,time:grid[b*8]}))
  // The four columns are additive. Keep each learned note on the same hand.
  // One character = a triplet pulse. X/Y are two hands, D/W are swipes.
  const cells={
    hush:['......q.....','d...........','.........d..','.....w......'],
    glass:['d.....q.....','...w........','........d...','..d.......w.'],
    light:['d.....d..w..','...q........','.....w......','..d.....d..q'],
    rail:['X.....d..w..','...w........','.....d..q...','..d....d...w'],
    pull:['W.....d..q..','...d........','........d...','..w..d....w.'],
    turn:['Y.....w.....','.........d..','...d....d...','..d..q.....d'],
    lift:['D.....d..w..','...w........','.....d..q...','..d....w...d'],
    a:['d..w..d..q..','.....d......','X.......w...','..d....d...d'],
    b:['d..w..d..q..','........d...','..w...Y.....','....d..d...w'],
    c:['d..w..d..q..','..d.........','.....w..d...','Y...d......d'],
    e:['d..w..d..q..','.....d......','D.......w...','..d....d...d'],
    breath:['q...........','......d.....','.........q..','.....w......'],
    trees:['d.....','...q..','.....d','..d...'],
    end:['q.....','......','......','......']
  }
  const form=[
    'hush glass glass light glass turn rail glass pull lift',
    'a b c e breath glass',
    'rail light glass turn pull lift',
    'a b c e breath hush trees',
    'a b c e end'
  ].join(' ').split(' ')
  const charts={},types={d:'don',w:'ka',q:'ding',D:'bigDon',W:'bigKa',X:'don',Y:'don'}
  for(const [level,diff] of ['easy','normal','hard','master'].entries()){
    const notes=charts[diff]=[]
    let step=0
    for(const name of form){
      const parts=cells[name]
      for(let j=0;j<parts[0].length;j++,step++){
        let k='.'
        for(let i=0;i<=level;i++)if(parts[i][j]!=='.')k=parts[i][j]
        if(k==='.')continue
        const beat=2*Math.floor(step/3)+[0,.5,1][step%3]
        const time=grid[beat]??(offbeats[beat]=Math.round((grid[Math.floor(beat)]+grid[Math.ceil(beat)])/2))
        const phrase=sections.filter(s=>s.time<=time).at(-1).name
        const velocity=/[XYDW]/.test(k)?88:/bridge|break|end/.test(phrase)?46:j%3?54:j%6?68:82
        const n={id:notes.length+1,time,beat,type:types[k],phrase,velocity,tune:0}
        if(k==='X'||k==='Y')n.pads=['don',k==='X'?'ka':'ding']
        notes.push(n)
      }
    }
  }
  window.BunsFestival.push({
    id:'train',title:'One More Stop',genre:'英文情歌 · MV',index:14,edition:127,accent:'#ffc492',
    bpm:54,beatMs:1108,origin:grid[0],leadMs:2000,durationMs:147960,previewMs:43450,
    audioUrl:'./suno/train.mp3',drumKit:'felt',drumGain:.84,
    grid,barTimesMs:grid.filter((_,i)=>i%8===0),sections,offbeats,charts,handGraded:true,
    gogoRanges:[10,22,28.5].map(i=>[grid[i*8],grid[i*8+32]]),reprises:[10,22,28.5],
    stars:{easy:1,normal:2,hard:3.5,master:4.5}
  })
})()
