'use strict'
;((root, factory) => {
  if (typeof module === 'object' && module.exports) module.exports = factory()
  else root.BunsSongs = factory()
})(typeof globalThis !== 'undefined' ? globalThis : window, () => {
  const DIFFS = [
    { id:'easy', label:'松', name:'轻松' },
    { id:'normal', label:'竹', name:'标准' },
    { id:'hard', label:'梅', name:'挑战' }
  ]
  // Every pair of bars has ONE score for the instruments and the player.
  // Left: eighth-note attacks D/K (all), d/k (normal+), x/y (hard).
  // Right: scale degrees of the actual melody, then one chord root per bar.
  // The renderer consumes score[] below. Drums are never rendered into the recordings.
  const pieces = [
    ['matsuri','花火太鼓祭','祭典和风','#ff5940',128,62,'major',
      'AABC DDFG AAHC EBCD BBJG AHHC IIDE HFJG AAHC HBJC',[
      ['D.KyD.k. Dyk.D.Ky','1.325.3. 675.3.21','16'],
      ['D.x.D.Ky D.KyD.k.','4.6.8.96 5.325.2.','45'],
      ['D.KxD.y. k.DxK.D.','3.235.6. 5.321.1.','51'],
      ['D.kxK.d. D.ykD.K.','6.568.9. 8.658.5.','64'],
      ['D.k.K.xd D.Kyd.K.','2.4.6.54 3.235.3.','23'],
      ['D.DyK.xk Dyk.D...','4.685.65 235.5...','45'],
      ['D.xkD.xk D.Kxdkxy','2.345.67 8.985678','25'],
      ['D.Kxd.Ky D.ykD.Ky','8.659.86 8.536.58','16'],
      ['D...k... D.k.K...','6...5... 4.3.2...','64'],
      ['D.KxD.ky Dyk.DxK.','6.856.54 235.565.','45']]],
    ['candy','糖霜马林巴','甜系放克','#ff83ae',116,60,'major',
      'AABC BDEG AAHC BDDB FFBG AHAC IIDE HHJG AAHB HC',[
      ['D.ykD.Ky D.Kydx.k','3.565.98 6.8564.3','14'],
      ['D.K.xyd. D.ykD.Ky','2.4.656. 5.325.65','25'],
      ['D.xkD.y. D.Kxk.D.','6.856.5. 3.231.1.','41'],
      ['D.kyd.D. x.DkK..y','6.898.6. 5.356..5','63'],
      ['D..dK.xk D.y.D.Kx','4..68.96 5.3.5.32','43'],
      ['D.xkD.K. D.Kyk.d.','2.464.6. 5.325.2.','25'],
      ['D.xkD.xk D.Kxdkxy','2.464.68 9.896789','25'],
      ['D.Kxd.Ky D.ykD.Ky','8.659.86 5.368.65','16'],
      ['D...k... D.k.K...','6...3... 4.6.5...','64'],
      ['D.KxD.ky Dyk.DxK.','2.464.64 235.686.','45']]],
    ['neon','午夜汽水霓虹','都市流行','#af8aff',122,59,'major',
      'AABC EFBG AAHC DEFB DDJG AHHC IIDE HFJG AAHB HBJA C',[
      ['D.Ky.xK. D.kxD.ky','6.89.68. 5.356.53','46'],
      ['Dyk.D.K. D.kyd.K.','345.3.2. 2.352.7.','35'],
      ['D.xkK.dy D..dD.k.','4.686.54 3..21.3.','41'],
      ['D.x.K.kd D.ykD.K.','3.5.7.85 6.856.5.','36'],
      ['D.k.DxKy D.kx.D.y','2.4.6568 7.53.2.3','25'],
      ['D.K..ykd D.Kyk.D.','4.8..698 7.532.5.','45'],
      ['D.xkD.xk D.Kxdkxy','4.686.78 9.876789','25'],
      ['D.Kxd.Ky D.ykD.Ky','8.539.86 7.565.35','16'],
      ['D...k... D.k.K...','6...5... 4.3.2...','64'],
      ['D.KxD.ky Dyk.DxK.','4.686.54 357.878.','45']]],
    ['forest','微风树屋谣','森林民谣','#4fe6ad',108,62,'major',
      'AABC DDBG AAHC ECBD DDFG AHBC IIEB HFJG AAHB C',[
      ['D.k.D.ky D.KxD.k.','1.3.5.65 4.246.5.','12'],
      ['D.kxD.k. x.K.D.Ky','3.235.6. 8.6.5.32','34'],
      ['D.Kyd.k. D.xkD...','2.352.7. 8.651...','51'],
      ['D.x.D.Ky D.kyd.K.','6.5.3.21 4.686.4.','64'],
      ['D.kxD.k. D.Kxk.D.','3.535.8. 7.535.2.','15'],
      ['D.K.d.Kx D.k.D.ky','2.4.6.54 5.2.5.32','25'],
      ['D.xkD.xk D.Kxdkxy','2.345.68 7.535678','25'],
      ['D.Kxd.Ky D.ykD.Ky','8.659.87 8.536.58','16'],
      ['D...k... D.k.K...','6...3... 4.2.5...','64'],
      ['D.KxD.ky Dyk.DxK.','2.464.54 235.676.','45']]],
    ['odaiko','雷鸣阵太鼓','和太鼓组奏','#ffb742',120,62,'minor',
      'AAAA BBDG AAHC EDBB DDFG AHHC IIDB HHJG AAHB HAAC',[
      ['D.kyK.yD D.KyKx.k','1.355.21 1.3532.1','11'],
      ['D.yDk.Dx D.xDk.Dy','1.355.31 4.568.65','14'],
      ['D.xKD.y. D.kxD.K.','3.532.5. 1.321.1.','71'],
      ['Dx.Dk.Ky Dyk.K.Ky','13.55.86 565.3.21','61'],
      ['D...k.ky D.k.KyKK','5...6.85 4.6.8568','14'],
      ['D.KxD.ky D.KxD.ky','1.321.35 2.532.35','15'],
      ['D.xkD.xk D.Kxdkxy','1.234.56 5.355678','25'],
      ['D.Kxd.Ky D.ykD.Ky','8.538.65 8.356.85','16'],
      ['D...k... D.k.K...','1...5... 6.5.3...','64'],
      ['D.KxD.ky Dyk.DxK.','4.656.54 235.655.','45']]]
  ]
  function build([id,title,genre,accent,bpm,key,mode,form,cells],index){
    const seq=form.replaceAll(' ','')
    const step=30000/bpm, origin=145, bars=1+seq.length*2
    // Compute from absolute sample positions, never accumulate rounded steps.
    const grid=Array.from({length:bars*8+1},(_,i)=>origin+i*step)
    const barTimesMs=grid.filter((_,i)=>i%8===0)
    const gogoRanges=[],reprises=[],score=[]
    // Pairs of bars. The recording and the stage share the same transitions.
    const sections=[
      [0,'theme','主题'],[2,'verse','主歌'],[6,'rise','渐强'],[8,'peak','齐奏'],
      [12,'answer','变奏'],[17,'rise','渐强'],[20,'peak2','再燃'],[24,'break','独奏'],
      [26,'return','回旋'],[30,'rise','渐强'],[32,'final','升调齐奏'],[seq.length-1,'end','收束']
    ].map(([pair,name,label])=>({pair,name,label,time:barTimesMs[1+2*pair]}))
    for(const [j,part] of sections.entries()){
      if(['peak','peak2','final'].includes(part.name))gogoRanges.push([part.time,sections[j+1].time])
    }
    const charts=Object.fromEntries(DIFFS.map(d=>[d.id,[]]))
    function attack(beat,pitch,chord,mark,phrase,section,roll=false){
      const time=grid[beat]
      const tier='DK'.includes(mark)?0:'dk'.includes(mark)?1:2
      const rim='Kky'.includes(mark)
      const big=beat===bars*8 || (beat%16===8 && phrase==='A')
      const type=big?'bigDon':rim?'ka':'don'
      score.push({beat,time,pitch,chord,tier,phrase,section,roll,rim,big})
      for(let j=0;j<DIFFS.length;j++){
        if(roll?beat%8!==4:tier>j)continue
        const chart=charts[DIFFS[j].id]
        chart.push({id:chart.length+1,beat,time,phrase,type:roll?'roll':type,
          ...(roll?{endTime:grid[beat+(phrase==='G'?2:3)]}:{})})
      }
    }
    for(let i=0;i<seq.length;i++){
      const bar=1+2*i, phrase=seq[i]
      if(phrase==='A')reprises.push(bar)
      const section=sections.filter(x=>x.pair<=i).at(-1).name
      const [pattern,melody,harmony]=cells[phrase.charCodeAt(0)-65].map(x=>x.replace(' ',''))
      for(let j=0;j<16;j++){
        const roll=(phrase==='G'||(phrase!=='A'&&i%4===3&&i<seq.length-1)) && j>=12
        if((phrase==='G'&&j===15)||(pattern[j]==='.'&&!roll))continue
        const p=Number(roll?'5678'[j-12]:melody[j])
        if(!p)throw Error(id+' missing melody in '+phrase+' at '+j)
        attack(bar*8+j,p,+harmony[j>>3],pattern[j],phrase,section,roll)
      }
    }
    attack(bars*8,1,1,'D','end','end')
    return {id,title,genre,accent,index,bpm,origin,key,mode,grid,score,reprises,charts,sections,
      durationMs:Math.round(grid[bars*8]+1860),beatMs:2*step,barTimesMs,gogoRanges,
      previewMs:barTimesMs[1],audioUrl:'./assets/audio/'+id+'.mp3',coreUrl:'./assets/audio/'+id+'-core.mp3'}
  }
  const SONGS=pieces.map(build)
  return {SONGS,DIFFS,getSong:id=>SONGS.find(s=>s.id===id)||SONGS[0]}
})
