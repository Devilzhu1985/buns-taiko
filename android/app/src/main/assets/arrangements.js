'use strict'
// Two complementary percussion lines. Each pair describes two measures of
// eighth-note pickups: the left column is the floor, the right the response.
// The backbeat passes to the second player; the refrain opens in unison.
;(()=>{
  const books={
    // low kit, high kit, low pickups, high pickups, low theme, high theme
    matsuri:['storm','procession','35b9','17df','ddwd','wwqw'],
    candy:['stage','felt','53bd','179f','dwdq','wqqw'],
    neon:['club','stage','39db','571f','dqdd','wqwd'],
    forest:['felt','procession','5b3f','197d','ddwd','qwqw'],
    odaiko:['storm','stage','139b','57df','dddd','wdww'],
    sidestep:['club','mouth','39bd','571f','ddwd','wwdq'],
    bell:['club','stage','3b59','17df','dwdd','wqqw'],
    river:['storm','river','3bd1','579f','ddwd','qwqq'],
    rooftop:['stage','club','3d59','17bf','dwdd','wdwq'],
    popbox:['mouth','felt','391b','57df','ddwd','wdqw'],
    ticket:['club','felt','5d3b','179f','dwdd','wqqd'],
    relay:['stage','procession','59bd','371f','dddw','qwdw'],
    sleeve:['felt','stage','3b5d','197f','ddwd','qwwq'],
    train:['felt','stage','3b59','17df','ddwd','qwwq'],
    blink:['club','stage','3b5d','197f','dwdd','wwdq']
  }
  const types={d:'don',w:'ka',q:'ding'}
  const titles={storm:'阵鼓',stage:'舞台鼓',club:'电鼓',felt:'软槌鼓',procession:'祭典鼓',mouth:'口技',river:'琴弦'}
  const source=key=>[...window.BunsSongs.SONGS,...window.BunsFestival].find(s=>code(s)===key)
  const code=s=>(window.BunsSongs.SONGS.includes(s)?'c-':'f-')+s.id
  function arrange(song,high){
    const spec=books[song.id],kit=spec[+high],theme=spec[4+Number(high)]
    const lead=song.charts.master,first=lead[0].beat,end=lead.at(-1).beat
    const playable=new Map(lead.map(n=>[Math.floor(n.beat/8),n]))
    const calls=song.gogoRanges.map(([a])=>song.grid.indexOf(a))
      .filter(x=>x>=first+16&&!song.gogoRanges.some(([a,z])=>song.grid[x-16]>=a&&song.grid[x-16]<z))
    const charts={}
    for(const [level,diff] of ['easy','normal','hard','master'].entries()){
      const notes=charts[diff]=[]
      for(let b=Math.ceil(first);b<=end;b++){
        const bar=Math.floor(b/8),ref=playable.get(bar)
        if(!ref||song.grid[b]==null)continue
        const t=song.grid[b]
        const peak=song.gogoRanges.find(([a,z])=>a<=t&&t<z)
        const pos=(b-(peak?song.grid.indexOf(peak[0]):8)+16)%16
        const cell=Math.floor(pos/4),turn=pos%4
        const together=b===end||!!peak&&pos===0
        const rest=window.BunsQuiet(song,b)
        // The final two bars before a refrain are a conversation: one
        // measure on the low kit, the same rhythm answered on the high kit.
        const lift=calls.find(x=>b>=x-16&&b<x)
        let hit
        if(together)hit=high?'q':'d'
        else if(lift!=null){
          if((b>=lift-8)!==high)continue
          const j=(b-lift+16)%8
          const steps=rest?[0,4]:[0,4,6,3,7,2].slice(0,3+level)
          if(!steps.includes(j))continue
          hit=high?(j===4?'q':'w'):(j===4?'w':'d')
        }
        else if(turn===(high?2:0)){
          hit=theme[cell]
          if(peak&&cell===3)hit=high?'q':'w'
          if(rest&&(level<2?cell%2!==Number(high):cell%2&&bar%2!==Number(high)))continue
        }else if(pos%2===1&&!rest){
          const slot=spec[2+Number(high)].indexOf(pos.toString(16))
          // Play the short answer first, then its extension and pickup.
          if(slot<0||slot>=level+Number(!!peak))continue
          hit=high?(slot%2?'d':'w'):(slot%2?'w':'d')
        }else if(level>=2&&!rest&&turn===(high?0:2)&&
                 (high?cell===2:cell===3)&&(peak||level===3)){
          hit=high?'w':'d'
        }else continue
        const note={beat:b,time:t,type:types[hit],id:notes.length+1,phrase:ref.phrase,
          velocity:together?106:pos%2?73:peak?98:89,tune:kit==='river'&&hit==='q'&&song.dPhrases.some(([a,z])=>t>=a&&t<z)?-2:0}
        if(level===3&&peak&&pos===(high?14:8)&&!together){
          note.type='don';note.pads=['don',high?'ding':'ka']
        }
        notes.push(note)
      }
    }
    return {...song,charts,calls,drumKit:kit,drumGain:high?.91:1.05,partRole:high?'answer':'base',
      roleName:(high?'应答':'主拍')+' · '+titles[kit],soloBacking:high}
  }
  window.BunsParts={code,source,arrange}
})()
