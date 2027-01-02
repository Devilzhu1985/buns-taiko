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
      d:[-1,110,0],w:[5,100,0],q:[45,93,-3],
      D:[3,105,-2],W:[50,80,-3],Wt:[50,118,-3]
    },
    // The second hit is optional. The gap is in beats (quarter notes).
    gapBeats:{W:1/8},
    // Composite pads keep the actual sounds on each hand.
    layers:{X:['d','w'],Y:['d','q']},
    padNames:{don:['咚','鼓心'],ka:['咔','闷框鼓'],ding:['叮','牛铃']}
  }
  const profiles={standard,native:null}
  const bySong=new Map([
    ['river','native']
  ])
  function forSong(song){
    // Cooperative parts have separate orchestration, even on a shared song.
    if(song.partRole)return null
    const name=bySong.get(song.id)??(song.drumKit==='river'?'native':'standard')
    return profiles[name]
  }
  window.BunsDrumProfiles={forSong}
})()
