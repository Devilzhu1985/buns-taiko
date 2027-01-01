'use strict'
// Optional dance breaks live on the stage, independent of the chart and judgments.
window.createSideStep=function(){
  const el=document.getElementById('lean-prompt'),caption=document.getElementById('swing-text')
  const amount=document.getElementById('swing-total')
  let token=0,active=false,lastSample=0,angle=null,neutral=0,tilt=0,acc=0,lastAcc=0
  let round=null,section=-1,previous=0,side=0,streak=0,axis='',flash=0
  function reset(){
    previous=side=streak=0
    axis=''
  }
  function movement(value,source,now){
    if(!round||round.count>=12)return
    // A held tilt, single flick, tapping vibration or a stream of tiny shakes earns nothing.
    if(!value||Math.abs(value)<1)return
    if(previous&&now-previous>1450)reset()
    const dir=Math.sign(value)
    if(axis&&axis!==source||dir===side||previous&&now-previous<260)return
    if(!axis)axis=source
    side=dir;previous=now
    streak++
    if(streak<3)return
    const add=Math.min(12-round.count,streak===3?3:1)
    round.count+=add
    flash=now+180
  }
  function sample(value,a){
    if(!active||!Number.isFinite(value)||Math.abs(value)>1.02)return
    const now=performance.now(),dt=now-lastSample
    if(angle!==a||dt>400){
      neutral=tilt=value;angle=a;acc=0;reset()
    }
    lastSample=now
    tilt+=.38*(value-tilt)
    const d=tilt-neutral
    neutral+=Math.min(.025,dt/3800)*d
    if(round)movement(d/.174,'tilt',now)
  }
  function linear(value){
    if(!active||!Number.isFinite(value))return
    const now=performance.now()
    if(now-lastAcc>300)acc=0
    const dt=Math.min(40,now-lastAcc)
    lastAcc=now
    acc+=(1-Math.exp(-dt/95))*(Math.max(-5,Math.min(5,value))-acc)
    if(round)movement(acc/1.42,'move',now)
  }
  const rad=()=> (window.screen?.orientation?.angle??window.orientation??0)*Math.PI/180
  function rotate(e){
    if(!Number.isFinite(e.beta)||!Number.isFinite(e.gamma))return
    const a=rad(),k=Math.PI/180
    sample(Math.sin(e.gamma*k)*Math.cos(e.beta*k)*Math.cos(a)+Math.sin(e.beta*k)*Math.sin(a),a)
  }
  function translate(e){
    const v=e.acceleration
    if(v&&Number.isFinite(v.x)&&Number.isFinite(v.y))linear(v.x*Math.cos(rad())-v.y*Math.sin(rad()))
  }
  window.sidePose=(v,a,l)=>{if(v!=null)sample(v,a);if(l!=null)linear(l)}
  function stop(){
    token++
    if(active&&window.BunsPose)window.BunsPose.postMessage('stop')
    active=false;round=null;section=-1;angle=null;lastSample=lastAcc=flash=0;acc=0
    el.hidden=true;reset()
    window.removeEventListener('deviceorientation',rotate)
    window.removeEventListener('devicemotion',translate)
  }
  async function permission(){
    if(window.BunsPose)return true
    const api=window.DeviceOrientationEvent||window.DeviceMotionEvent
    if(!api)return false
    try{return !api.requestPermission||await api.requestPermission()==='granted'}catch{return false}
  }
  async function start(s,allowed=permission()){
    stop()
    s.dancing=false;s.danceCue=null
    const id=token
    if(!await allowed||token!==id)return
    if(!s.dances)s.dances=[0,2].map(i=>{
      const [start,end]=s.song.gogoRanges[i]
      return {start,end,count:0}
    })
    active=true
    if(window.BunsPose)window.BunsPose.postMessage('start')
    else{
      window.addEventListener('deviceorientation',rotate)
      window.addEventListener('devicemotion',translate)
    }
  }
  function tick(s,t){
    if(!active||!s.dances)return
    const now=performance.now()
    const i=s.dances.findIndex(d=>t>=d.start-3000&&t<d.end+1350)
    const d=s.dances[i]
    const live=d&&t>=d.start&&t<d.end
    if(i!==section||!!round!==!!live){reset();section=i;round=live?d:null}
    // Motion events can stop when the device is still. Once the sensor has
    // responded, keep the invitation visible even before the first movement.
    const online=Math.max(lastSample,lastAcc)>0
    const total=s.dances.reduce((v,x)=>v+150*x.count,0)
    if(total!==s.danceBonus){
      if(!s.duel)s.score+=total-(s.danceBonus||0)
      s.danceBonus=total
    }
    const show=d&&(online||d.count)&&(t<d.end||d.count)
    s.dancing=!!show
    el.hidden=!show
    if(!show){s.danceCue=null;return}
    s.danceStart=d.start
    const pre=t<d.start,done=t>=d.end
    const heading=pre?'准备摇摆':done?'摇摆加分':d.count>=12?'全场一起摇':'左右摇摆'
    const seconds=Math.max(0,Math.ceil(((pre?d.start:d.end)-t)/1000))
    s.danceCue={pre,done,heading,seconds,count:d.count,flash:now<flash}
    if(caption.textContent!==heading)caption.textContent=heading
    const value=done?'+'+d.count*150:pre?'可选':'+'+d.count*150+'　'+Math.ceil((d.end-t)/1000)+'s'
    if(amount.textContent!==value)amount.textContent=value
  }
  return {start,stop,tick,permission}
}
