'use strict'
// 别眨眼 A · one anchor per eight quarters, in ms on the uncut master.
// Interpolation stays within 2 ms of the full tap map, including the rooftop pickup.
;(()=>{
  const anchors=[944,4943,8948,12951,16950,20949,24949,28949,32949,36949,40950,44950,
    48946,52943,56942,60942,64942,68942,72940,76939,80938,84937,88938,92937,
    96936,100936,104935,108935,112936,116936,120935,124935,128936,132936,
    136936,140936,144935,148935,152935,156935,160936,164936,168936,172935,176934,180938]
  const grid=Array.from({length:721},(_,i)=>{
    const k=Math.floor(i/16)
    return i%16?Math.round(anchors[k]+(anchors[k+1]-anchors[k])*(i%16)/16):anchors[k]
  })
  const sections=[
    [0,'theme','雨点'],[8,'verse','洗衣店'],[16,'verse','错步'],[20,'rise','举起手机'],
    [24,'peak','别眨眼'],[32,'peak','左右换位'],[36,'verse','末班车'],[44,'rise','倒影'],
    [48,'peak2','红幕'],[56,'break','独舞'],[64,'bridge','雨停'],
    [69.5,'final','天台'],[81.5,'end','等一下'],[85.5,'end','这张别删']
  ].map(([b,name,label])=>({pair:b/2,name,label,time:grid[b*8]}))
  // D/W are swipes. X/Y combine red with blue/gold. Each column is an eighth.
  const rows={
    rain:['q.......','q...d...','q...d..d','q..dd..d'],
    step:['d...w...','d.w...w.','d.w..dw.','X.wd.dw.'],
    back:['d...q...','d..dq...','d..dq.w.','d.wdY.dw'],
    turn:['d.w.....','d.w.d...','d.wdd..w','X.wdd.dw'],
    lift:['X...w...','X...w.d.','X.d.w.dd','X.ddw.dd'],
    flash:['Y...q...','Y.w.q...','Y.w.q.d.','Y.dwY.dd'],
    big:['D...q...','D...q.w.','D.w.q.w.','D.wdY.dw'],
    rim:['W...d...','W...d.d.','W.d.d.w.','W.ddX.dw'],
    up:['d.w.d.w.','d.w.d.ww','d.wdd.ww','Xdwdd.Xw'],
    air:['q.......','q.......','q...d...','q...d...'],
    a:['d.w.d.q.','d.w.d.q.','X.w.d.q.','X.wdd.Y.'],
    b:['d.w.d.q.','d.wd..q.','d.wd.dq.','d.Xd.dYd'],
    c:['d.w.d.q.','d.w.d.q.','D.w.d.qd','D.wdX.qd'],
    d:['d.w.d.q.','d.w.d.dq','d.w.d.dq','Xdw.d.dq'],
    e:['d.w.d.q.','X.w.d.q.','X.w.dwq.','X.wddwY.'],
    f:['d.w.d.q.','d.w.d.w.','d.wwd.w.','d.wwX.dw'],
    g:['d.w.d.q.','d.w.Y.w.','d.dwY.w.','XddwY.wd'],
    h:['d.w.d.q.','d.w.d.d.','W.d.d.dd','W.ddX.dd'],
    pickup:['d...','d.d.','d.dd','X.dd'],
    stop:['d.......','X.......','X.......','X.......'],
    last:['D...','D...','D...','D...']
  }
  const refrain='a b c d a b e f'
  const form=[
    'rain rain step back step back turn lift',   // 0
    'step back step turn step back step flash', // 8
    'step turn back rim step up lift up',       // 16
    refrain,'g f g h',                          // 24
    'big back step turn step back turn flash',  // 36
    'step up lift up',                          // 44
    refrain,'g f g h e f c h',                  // 48
    'air air rain rain flash pickup',           // 64 + two-beat pickup
    refrain,'g f e h',                          // 69.5
    'big step back stop',                       // 81.5
    'lift back turn up last'                    // 85.5
  ].join(' ').split(' ')
  const types={d:'don',w:'ka',q:'ding',D:'bigDon',W:'bigKa',X:'don',Y:'don'}
  const charts={}
  for(const [level,key] of ['easy','normal','hard','master'].entries()){
    const notes=charts[key]=[]
    let beat=0
    for(const row of form)for(const mark of rows[row][level]){
      const time=grid[beat]
      if(mark!=='.'){
        const phrase=sections.filter(p=>time>=p.time).at(-1).name
        const accent=/[XYDW]/.test(mark)
        const velocity=phrase==='bridge'?59:accent?103:beat%2?68:beat%4?80:93
        const n={id:notes.length+1,beat,time,type:types[mark],phrase,velocity,tune:0}
        if(mark==='X'||mark==='Y')n.pads=['don',mark==='X'?'ka':'ding']
        notes.push(n)
      }
      beat++
    }
  }
  window.BunsFestival.push({
    id:'blink',index:13,edition:121,title:'别眨眼',genre:'华语女团 · MV',accent:'#76f5d3',
    bpm:120,beatMs:500,origin:grid[0],leadMs:2000,durationMs:181200,previewMs:grid[192],
    audioUrl:'./suno/blink.mp3',grid,barTimesMs:grid.filter((_,i)=>i%8===0),sections,
    gogoRanges:[[24,36],[48,64],[69.5,81.5]].map(([a,b])=>[grid[a*8],grid[b*8]]),
    reprises:[24,28,48,52,69.5,73.5],offbeats:{},charts,
    stars:{easy:1.5,normal:3,hard:4,master:5},drumKit:'club',drumGain:.94
  })
})()
