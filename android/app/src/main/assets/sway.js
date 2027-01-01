'use strict'
// Natural-device axes to screen axes. The native bridge sends just the
// screen-relative slope from the fused game rotation sensor.
window.createSideStep=function(onBeat){
  let active=false,rotation=null,neutral=0,filtered=0,previous=0,armed=0,last=0
  let sensor=false,serial=0
  function sample(value,angle,stamp){
    if(!active||!Number.isFinite(value)||Math.abs(value)>1.01)return
    const now=performance.now(),dt=now-previous
    previous=now
    sensor=true
    if(angle!==rotation||dt>350){
      neutral=filtered=value
      rotation=angle
      last=now
      armed=0
      return
    }
    filtered+=.62*(value-filtered)
    const side=filtered-neutral
    // Follow slow changes in grip, but do not score a held pose again.
    neutral+=Math.min(.025,dt/3500)*side
    if(Math.abs(side)<.042)armed=0
    const direction=Math.sign(side)
    if(Math.abs(side)>.107&&armed!==direction&&now-last>230){
      last=now;armed=direction
      onBeat(direction,stamp)
    }
  }
  function rotate(e){
    if(!Number.isFinite(e.beta)||!Number.isFinite(e.gamma))return
    const k=Math.PI/180,angle=screen.orientation?.angle??window.orientation??0
    // Vertical components of the device's right and top axes (Z-X-Y Euler angles).
    const x=-Math.sin(e.gamma*k)*Math.cos(e.beta*k),y=Math.sin(e.beta*k)
    sample(-x*Math.cos(angle*k)+y*Math.sin(angle*k),angle,e.timeStamp)
  }
  window.sidePose=(v,a,age)=>sample(v,a,performance.now()-age)
  function stop(){
    serial++
    if(active)window.BunsPose?.postMessage('stop')
    active=sensor=false
    window.removeEventListener('deviceorientation',rotate)
    rotation=null
  }
  async function start(){
    stop()
    const token=serial
    if(window.BunsPose){
      active=true
      window.BunsPose.postMessage('start')
      return
    }
    const api=window.DeviceOrientationEvent
    if(!api)return
    try{
      if(typeof api.requestPermission==='function'&&await api.requestPermission()!=='granted')return
      if(serial!==token)return
      active=true
      window.addEventListener('deviceorientation',rotate)
    }catch{}
  }
  return {start,stop,available:()=>sensor&&performance.now()-previous<800}
}
