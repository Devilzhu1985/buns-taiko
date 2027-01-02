'use strict'
// Side Step's dance chart always has the same rest. Motion only earns a
// bonus. The count-in stays available without a sensor or motion permission.
window.createSideStep=function({countIn,echo}={}){
  const el=document.getElementById('lean-prompt'),caption=document.getElementById('swing-text')
  const amount=document.getElementById('swing-total'),dock=document.getElementById('game-screen')
  let token=0,active=false,lastSample=0,angle=null,neutral=0,tilt=0,acc=0,lastAcc=0
  let nativeTracking=false
  function trackNative(on){
    if(!window.BunsPose||nativeTracking===on)return
    nativeTracking=on
    window.BunsPose.postMessage(on?'start':'stop')
  }
  let session=null,round=null,previous=0,side=0,streak=0,axis='',flash=0,drag=null
  function glow(mode){
    if(dock.dataset.sway!==mode)dock.dataset.sway=mode
  }
  function reset(){
    previous=side=streak=flash=0
    axis='';drag=null
  }
  function movement(value,source,now){
    if(!round||!value||Math.abs(value)<1)return
    // A held tilt, one flick and a stream of tiny shakes earn nothing.
    if(previous&&now-previous>2120){side=streak=0;axis=''}
    const dir=Math.sign(value)
    if(axis&&axis!==source&&now-previous<1150)return
    if(axis!==source){axis=source;side=0}
    if(dir===side||previous&&now-previous<220)return
    side=dir;previous=now;streak++
    flash=now+230
    if(streak>=3)round.count=Math.min(8,round.count+(streak===3?3:1))
    if(streak>=2)echo?.(round.count/8)
  }
  // Optional one-finger fallback on the stage for tablet stands or denied access.
  const stage=document.getElementById('stage')
  stage.addEventListener('pointerdown',e=>{
    if(!round||drag||!e.isPrimary)return
    drag={id:e.pointerId,x:e.clientX}
    try{stage.setPointerCapture(e.pointerId)}catch{}
  })
  stage.addEventListener('pointermove',e=>{
    if(!round||drag?.id!==e.pointerId)return
    const dx=e.clientX-drag.x
    if(Math.abs(dx)<Math.min(54,stage.clientWidth*.08))return
    movement(dx,'drag',performance.now())
    drag.x=e.clientX
  })
  for(const event of ['pointerup','pointercancel','lostpointercapture']){
    stage.addEventListener(event,e=>{if(drag?.id===e.pointerId)drag=null})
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
    // ~4.5 degrees is enough. Track the low and high of an off-centre sway.
    if(round){
      const reach=.078
      if(axis==='tilt'&&side)neutral=side>0?Math.max(neutral,tilt-reach):Math.min(neutral,tilt+reach)
      movement((tilt-neutral)/reach,'tilt',now)
    }
  }
  function linear(value){
    if(!active||!Number.isFinite(value))return
    const now=performance.now()
    if(now-lastAcc>300)acc=0
    const dt=Math.min(40,now-lastAcc)
    lastAcc=now
    acc+=(1-Math.exp(-dt/95))*(Math.max(-5,Math.min(5,value))-acc)
    if(round)movement(acc/.77,'move',now)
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
    trackNative(false)
    if(session){session.dancing=false;session.danceCue=null}
    active=false;session=round=null;angle=null;lastSample=lastAcc=acc=0
    el.hidden=true;reset();glow('')
    window.removeEventListener('deviceorientation',rotate)
    window.removeEventListener('devicemotion',translate)
  }
  async function permission(){
    if(window.BunsPose)return true
    const api=window.DeviceOrientationEvent||window.DeviceMotionEvent
    if(!api)return false
    try{return !api.requestPermission||await api.requestPermission()==='granted'}catch{return false}
  }
  async function start(s,allowed){
    stop()
    if(!s.song.dance)return
    session=s
    s.danceRun??={count:0,lastCue:-1}
    const id=token
    if(s.autoPlay||!(await (allowed??permission()))||token!==id)return
    active=true
    if(!window.BunsPose){
      window.addEventListener('deviceorientation',rotate)
      window.addEventListener('devicemotion',translate)
    }
  }
  function tick(s,t){
    if(session!==s)return
    const d=s.danceRun, {ready,moves,countIn:beats,returnAt}=s.song.dance
    // Warm up during the lead-in only. The rotation and acceleration sensors
    // otherwise send many native-to-WebView messages throughout the drum chart.
    trackNative(active&&t>=ready-500&&t<beats[0])
    const now=performance.now(),pre=t<moves[0],live=!pre&&t<beats[0]
    const sensing=live&&!s.autoPlay
    if(!!round!==sensing){reset();round=sensing?d:null}
    const total=d.count*225
    if(total!==(s.danceBonus||0)){
      if(!s.duel)s.score+=total-(s.danceBonus||0)
      s.danceBonus=total
    }
    if(t<ready||t>=returnAt){
      if(s.dancing){s.danceCue=null;s.dancing=false;el.hidden=true;glow('')}
      return
    }
    const index=beats.filter(b=>t>=b).length-1
    const remain=index<0?0:4-index
    // Drive motor and graphics from the same measured grid. Never queue
    // timers or replay a past beat when resuming or skipping a frame.
    if(index>d.lastCue){
      d.lastCue=index
      if(!s.autoPlay&&t-beats[index]<100)countIn?.(remain)
    }
    const beat=live?moves.filter(b=>t>=b).length:0
    const early=live&&beat>=7
    // The song leads. A late swing earns feedback but never reverses the
    // next instruction. Interpolate within the actual (uneven) beat grid.
    const dir=remain?0:pre||beat%2?-1:1
    const start=moves[beat-1],end=moves[beat]??beats[0]
    const phase=live?(t-start)/(end-start):0
    const fallback=!s.autoPlay&&(axis==='drag'||!(lastSample||lastAcc))
    const heading=pre?'先向左':remain?'红蓝齐敲':(dir<0?'向左':'向右')+(fallback?'滑':'摇')
    glow(remain?'return'+remain:pre?'ready':dir<0?'left':'right')
    s.dancing=true
    el.hidden=false
    s.danceCue={pre,live,remain,early,beat,phase,heading,dir,fallback,
      count:d.count,steps:Math.min(streak,2),flash:now<flash,total}
    if(caption.textContent!==heading)caption.textContent=heading
    const value=remain?String(remain):pre?'间奏停鼓，摇摆加分':'+'+total
    if(amount.textContent!==value)amount.textContent=value
  }
  return {start,stop,tick,permission}
}
