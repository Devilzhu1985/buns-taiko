// Exercise the production route, raw audio clock, input trim and bus gains.
// No headphones or microphone required. The chosen delays are test values.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm')
const engine=require('../app/src/main/assets/engine.js')
const read=name=>fs.readFileSync(path.join(__dirname,'../app/src/main/assets',name),'utf8')
let route='other',ms=3000,systemDelay=35
const param=()=>({value:1,setTargetAtTime(){},setValueAtTime(){},cancelScheduledValues(){},linearRampToValueAtTime(){}})
const starts=[]
function node(){
  return {connect(next){this.next=next},disconnect(){},gain:param(),playbackRate:{},frequency:{},stop(){},start(at,offset){starts.push({at,offset,node:this})}}
}
class Context {
  get currentTime(){return ms/1000}
  getOutputTimestamp(){return {contextTime:this.currentTime-systemDelay/1000,performanceTime:ms}}
  state='running'
  sampleRate=8000
  destination={}
  createGain=node
  createBiquadFilter=node
  createBufferSource=node
  addEventListener(){}
  createBuffer(ch,n,sr){
    const data=new Float32Array(n)
    return {duration:n/sr,numberOfChannels:ch,sampleRate:sr,length:n,getChannelData(){return data}}
  }
  decodeAudioData(file,done){
    done(this.createBuffer(1,file.endsWith('.mp3')?80000:52000,8000))
  }
}
const window={AudioContext:Context,BunsRoute:{postMessage(){this.onmessage({data:route})}}}
const context=vm.createContext({window,navigator:{},document:{addEventListener(){}},performance:{now:()=>ms,timeOrigin:0},
  setTimeout:(fn,d)=>setTimeout(fn,d).unref(),clearTimeout,fetch:async file=>({ok:true,arrayBuffer:async()=>file})})
for(const name of ['drum-profiles.js','audio.js'])vm.runInContext(read(name),context)
const A=window.BunsAudio
const song={id:'sidestep',audioUrl:'./suno/sidestep.mp3',durationMs:10000,beatMs:530,drumKit:'club',drumGain:1,
 charts:{easy:[{id:1,time:1500,beat:6,type:'don'}]},gogoRanges:[],sections:[],grid:[0,250,500,750,1000,1250,1500]}
const near=(a,b)=>assert.ok(Math.abs(a-b)<.0001,a+' != '+b)
async function check(){
 A.unlock()
 for(const delay of [80,180,280,460])for(const speed of [.75,1])for(const mode of ['auto','local','bt']){
   route=mode==='auto'?'bt':'other'
   A.configureOutput(mode,delay,'smart')
   starts.length=0
   assert(await A.startSong(song,{speed}))
   assert.equal(starts.length,1)
   const wireless=mode!=='local',visual=wireless?delay:systemDelay
   near(A.getSongTimeMs(),-(95+(wireless?visual:0))*speed)
   const trim=wireless?25:0
   const session=engine.createSession(song,'easy',{offsetMs:trim*speed})
   ms+=95+visual+1500/speed+trim+29
   const t=A.getSongTimeMs(ms-29)
   near(t,1500+trim*speed)
   const result=session.hit('don',t)
   assert.equal(result.kind,'great');near(session.state.lastJudge.deltaMs,0)
   A.strike('don',result)
   assert.equal(starts.length,2)
   const source=starts.at(-1)
   near(source.at,ms/1000)
   near(source.node.next.next.gain.value,wireless&&delay>=100?0:1)
   A.stopSong()
 }
 // A slow speaker report must not activate a saved headset preset.
 systemDelay=270;route='other'
 A.configureOutput('auto',180,'smart')
 await A.startSong(song)
 assert(!A.routeInfo().wireless)
 ms+=2000;near(A.getSongTimeMs(),1635)
 A.pauseSong()
 route='bt';ms+=1000
 assert(await A.resumeSong());ms+=1000
 near(A.getSongTimeMs(),1635+1000-95-180)
 A.stopSong()
 for(const [mode,volume] of [['full',1],['mute',0],['soft',.31]]){
   A.configureOutput('bt',180,mode)
   await A.startSong(song)
   A.strike('ka')
   near(starts.at(-1).node.next.next.gain.value,volume)
   A.stopSong()
 }
 A.configureOutput('bt',180,'smart')
 for(const part of ['base','answer']){
   await A.startSong({...song,partRole:part})
   A.strike('don')
   near(starts.at(-1).node.next.next.gain.value,1)
   A.stopSong()
 }
 await A.startSong(song,{chart:song.charts.easy})
 near(starts.at(-1).node.next.next.gain.value,1)
 near(starts.at(-1).at,ms/1000+.095+1.5)
 A.stopSong()
 const lesson={...song,recordingMs:10000,practiceAt:130,cueAt:-1870,loopMs:4000,durationMs:4290}
 for(const speed of [1,.75]){
   await A.startSong(lesson,{speed})
   const src=starts.at(-1).node
   assert(src.loop)
   near(src.loopStart,2);near(src.loopEnd,6)
   ms+=275+(2000+3*4000+500)/speed
   A.pauseSong();ms+=1600
   await A.resumeSong()
   near(starts.at(-1).offset,2.5)
   assert.equal(starts.at(-1).node.buffer,src.buffer)
   A.stopSong()
 }
 console.log('Headset/speaker clocks, tap compensation, resume, manual gains, duet and demo passed.')
}
check().catch(e=>{console.error(e);process.exitCode=1})
