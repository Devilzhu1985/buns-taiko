'use strict'
// New songs inherit the standard kit. A named profile can point to its own
// sample strip. "native" delegates the entire song to its original renderer.
;(()=>{
  const standard={
    file:'frame-bells',
    // Workbench IDs in file order, one 640 ms mono strike per slot.
    ids:[5,45,3,50],
    // [sample, percent, semitones]. -1 keeps the song's own voice.
    hits:{
      d:[-1,110,0],w:[-1,100,0],q:[45,93,-3],
      D:[3,105,-2],W:[50,80,-3],Wt:[50,118,-3]
    },
    // The second hit is optional. The gap is in beats (quarter notes).
    gapBeats:{W:1/8},
    // Composite pads keep the actual sounds on each hand.
    layers:{X:['d','w'],Y:['d','q']},
    padNames:{don:['咚','鼓心'],ka:['咔','鼓边'],ding:['叮','牛铃']}
  }
  // Each entry is one phrase of the recording. The first pitch is the low
  // skin, the other two answer on the mallet. Numbers are MIDI pitches.
  const colors={
    a:[45,76,72],A:[45,72,76],d:[38,77,74],f:[41,77,72],
    g:[43,79,74],G:[43,74,79],c:[48,76,79],C:[48,79,76],
    b:[47,74,71],e:[40,79,76],E:[40,76,71],s:[38,74,81],
    h:[40,76,80],p:[43,71,74],m:[45,76,81],n:[45,72,79]
  }
  function score(phrases,step,keyChange=Infinity){
    const line=phrases.join('').split('').map(k=>colors[k])
    // Resolve free taps against the same measured grid as charted hits.
    return (key,song,n,time)=>{
      let beat=n?.beat
      if(beat==null){
        const t=window.BunsEngine.mediaTime(song,time)
        let lo=0,hi=song.grid.length
        while(hi-lo>1){
          const mid=(lo+hi)>>>1
          if(song.grid[mid]<=t)lo=mid
          else hi=mid
        }
        beat=lo
      }
      const up=beat>=keyChange?1:0
      const cell=up?(beat-keyChange)/step+Math.ceil(keyChange/step):beat/step
      const [bass,first,reply]=line[Math.min(line.length-1,Math.floor(cell))]
      const train=song.id==='train'
      const answer=cell%1>=.5
      if(key==='q')return (answer?reply:first)+up-(train?81:79)
      if(key==='d'||key==='D')return bass+up-43
      if(!train)return (key==='Wt'?1:0)+(answer?.65:-.35)+up
      // On the ballad a palm stroke answers with the fifth, then resolves.
      const pitch=bass+up+(key==='Wt'?12:7)
      return pitch+(pitch<47?12:pitch>58?-12:0)-52
    }
  }
  function filmKit(file,padNames,levels,tune){
    const keys=['d','w','q','D','W','Wt']
    return {file,padNames,tune,ids:keys,layers:standard.layers,gapBeats:{W:1/8},
      hits:Object.fromEntries(keys.map((key,i)=>[key,[key,levels[i],0]]))}
  }
  // Four beats per cell. Change key at the rooftop pickup (bar 69.5).
  const rain=filmKit('rain-dance',{don:['鼓','短鼓'],ka:['拍','合掌'],ding:['木','马林巴']},
    [97,100,40,84,90,100],score([
      'fdbg','Adeg','adGc','fdge','AdGc','fGbh',
      'Adgc','adbh','adfh','AfGc','cage','adfh',
      'Adgc','adbh','maAa','aAam','aAmA','ah',
      'Adgc','adbh','adfh','Adgc','adfh','A'
    ],8,556))
  // Two dotted beats per cell. Keep the same voicing on every difficulty.
  const windowLight=filmKit('window-light',{don:['鼓','低鼓'],ka:['拍','木箱鼓'],ding:['琴','颤音琴']},
    [96,94,37,92,84,89],score([
      'Eegg','egsa','Egss','egsa','CgGg',
      'gGEe','Cgss','aCgp','Egsa','Egsp','egsa',
      'gGEe','CgsG','apCs','CgGC','CGgs','sn'
    ],4))
  const profiles={standard,native:null,rain,windowLight}
  const bySong=new Map([
    ['river','native'],['blink','rain'],['train','windowLight']
  ])
  function forSong(song){
    // Cooperative parts have separate orchestration, even on a shared song.
    if(song.partRole)return null
    const name=bySong.get(song.id)??(song.drumKit==='river'?'native':'standard')
    return profiles[name]
  }
  window.BunsDrumProfiles={forSong}
})()
