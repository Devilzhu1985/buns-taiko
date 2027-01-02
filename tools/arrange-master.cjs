'use strict'
// Rebuild the shipped master charts offline from the measured challenge takes.
// Each line is a two-bar overlay in eighths. Dots leave the musicians alone.
// d/w/q are responses in a gap; X/Y add a second hand to an existing accent.
// The two columns are verse and refrain. Keep the same answer on every reprise.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm')
const root=path.resolve(__dirname,'../android/app/src/main/assets')
const classic={
  matsuri:['..X..d.. ...w..X.', '....Xw.. .d...d..'],
  candy:  ['Y..d.... ..q..d..', 'Y....w.. ....Yd..'],
  neon:   ['.d..X... ...d..w.', '....Xw.. .d...d..'],
  forest: ['..w...Y. ....Y..d', 'Y....d.. ...d..X.'],
  odaiko: ['..d.X... .d....X.', '....Xd.. .wX.....']
}
const festival={
  matsuri:['Y..d.... ..X..d..', 'Yd...d.. .....d..'],
  candy:  ['..Y..d.. ....Y..d', 'Y...Yw.. ......Yw'],
  neon:   ['...dX... .d....X.', '....Xd.. .d...d..'],
  forest: ['..w...Y. .d..Y...', '...dY... X....d..'],
  odaiko: ['..X..d.. .d..X.d.', '...X.w.. X..w..X.'],
  sidestep:['....X... ..X.....','....X... Y.......'],
  bell:   ['....X..w ..Y..d..', '....Yw.. X....d..'],
  river:  ['..X..d.. ...d..Y.', '.....d.. .d.....d'],
  rooftop:['.d..X... ..X..d..', '.w..X... X.....X.'],
  popbox: ['X..d.... .w..X...', 'X..w.... .w...d..'],
  ticket: ['..Y..d.. ....X..d', '....Xw.. .d...d..'],
  relay:  ['Y..d.... ..X..w..', '..X...Xd ...wY...'],
  sleeve: ['....Yd.. ..X..d..', '..X..d.. .....d..']
}
const voice={d:'don',w:'ka',q:'ding'}
const rightHand=n=>n?.pads?.[1]||({ka:'ka',bigKa:'ka',ding:'ding'}[n?.type])
function fastSwitch(prev,next,time,color){
  return [prev,next].some(n=>rightHand(n)&&rightHand(n)!==color&&Math.abs(n.time-time)<230)
}
function arrange(song,parts){
  const [verse,hook]=parts[song.id].map(line=>line.replace(' ',''))
  const hard=song.charts.hard
  const result=[]
  for(const [i,n] of hard.entries()){
    const next=hard[i+1],bar=Math.floor(n.beat/8)
    const reprise=song.reprises.find(b=>bar===b||bar===b+1)
    const peak=song.gogoRanges.find(([a,b])=>n.time>=a&&n.time<b)
    const anchor=reprise??(peak?song.grid.indexOf(peak[0])/8:1)
    const line=reprise!=null||peak?hook:verse
    const mark=beat=>line[(beat-8*anchor+16)%16]
    const hit={...n}
    result.push(hit)
    if(!next||bar<2||n.endTime||['break','end'].includes(n.phrase))continue
    if(song.id==='river'&&n.time>=68102)continue
    if(song.id==='sleeve'&&n.time>=155189&&n.time<158950)continue
    const accent=mark(n.beat)
    if(!n.pads&&['X','Y'].includes(accent)&&Object.values(voice).includes(n.type)){
      const right=n.type==='don'?(accent==='X'?'ka':'ding'):n.type
      if(n.type!=='don'||!fastSwitch(result.at(-2),next,n.time,right)){
        hit.type='don';hit.pads=['don',right];hit.velocity=Math.max(99,n.velocity)
      }
    }
    // No extra notes over rests, rolls, existing syncopations or swipe releases.
    if(n.type.startsWith('big')||next.beat-n.beat>4)continue
    for(let beat=Math.floor(n.beat)+1;beat<next.beat;beat++){
      const type=voice[mark(beat)],time=song.grid[beat]
      if(!type||Math.floor(beat/8)!==bar||time-result.at(-1).time<180||next.time-time<180)continue
      if(song.id==='sleeve'&&time>=155189&&time<158950)continue
      const answer=type!=='don'&&fastSwitch(result.at(-1),next,time,type)?'don':type
      result.push({beat,time,type:answer,phrase:n.phrase,velocity:beat%2?72:86,tune:n.tune})
    }
  }
  // A red note upgraded to a red/gold chord needs the same string as a solo pluck.
  if(song.id==='river')for(const n of result){
    const string=n.type==='ding'||n.pads?.[1]==='ding'
    n.tune=string&&song.dPhrases.some(([a,b])=>a<=n.time&&n.time<b)?-2:0
  }
  const {easy,normal,hard:challenge}=song.stars
  song.charts={easy:song.charts.easy,normal:song.charts.normal,hard,master:result.map((n,i)=>({...n,id:i+1}))}
  song.stars={easy,normal,hard:Math.min(4.5,challenge),master:Math.min(5,challenge+1)}
}
const window={}
for(const file of ['songs','suno/charts','suno/encore','suno/voices']){
  const p=path.join(root,file+'.js')
  let src=fs.readFileSync(p,'utf8').replace(/\r/g,'')
  const index=window.BunsFestival?.length||0
  const songs=file==='songs'?require(p).SONGS:(vm.runInNewContext(src,{window}),window.BunsFestival.slice(index))
  for(const s of songs)arrange(s,file==='songs'?classic:festival)
  let i=0,j=0
  src=src.replace(/"charts":\{"easy":\[\{[\s\S]*?\}\]\}/g,()=>
    '"charts":'+JSON.stringify(songs[i++].charts).replaceAll('},{"id":','},\n{"id":'))
    .replace(/"stars":\{"easy":[^}]+\}/g,()=>'"stars":'+JSON.stringify(songs[j++].stars))
  if(i!==songs.length||j!==i)throw Error('Unexpected song data in '+file)
  if(process.argv.includes('--check')){
    if(src!==fs.readFileSync(p,'utf8').replace(/\r/g,''))throw Error('Outdated charts in '+file)
  }else fs.writeFileSync(p,src)
}
