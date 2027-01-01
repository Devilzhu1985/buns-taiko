'use strict'
window.createDuel=({warm,play,onExit,config})=>{
  const $=id=>document.getElementById(id),panel=$('room-panel'),button=$('room-ready')
  const guest=location.protocol==='http:'&&/^\/[a-f0-9]{32}\/$/.test(location.pathname)
  const bridge=window.BunsRoom
  const seat=Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('')
  const line=(id,text)=>{if($(id).textContent!==text)$(id).textContent=text}
  const message=t=>line('room-info',t)
  const title=t=>line('room-title',t)
  const visible=()=>!panel.classList.contains('hidden')
  let me,peer,live=false,started=false,ended=false,readying=false,cycle=0,network=0
  let tick,launch,exitTimer,latency,offset,deadline,seen,asked,granted,settled
  function disconnect(){
    clearTimeout(tick);clearTimeout(launch);clearTimeout(exitTimer)
    if(!guest&&bridge&&live)bridge.postMessage('close')
    live=false;cycle++
  }
  function exit(){
    if(guest&&live&&!me.done){
      me.quit=true
      fetch('./beat',{method:'POST',headers:{'X-Seat':seat},body:JSON.stringify(me),keepalive:true}).catch(()=>{})
    }
    disconnect()
    panel.classList.add('hidden')
    document.body.classList.remove('duelling')
    $('menu-screen').inert=false
    $('versus-final').hidden=true
    started=false
    if(guest){
      panel.classList.remove('hidden')
      for(const id of ['room-invite','room-players','room-entry','room-ready','room-exit','room-privacy'])$(id).hidden=true
      title('房间已关闭');line('room-details','Side Step')
      message('请关闭此页。再来一局时，扫描新的房间码。')
    }
  }
  function fail(reason){
    disconnect()
    if(started){
      ended=true
      $('hud-song-sub').textContent='对战中断 · 继续单人演奏'
      $('versus-final').hidden=false
      $('versus-final').textContent=reason+' · 本局不计胜负'
    }else{
      title('未能连接');message(reason)
      $('room-invite').hidden=true
      button.hidden=true
    }
  }
  function open(){
    disconnect()
    started=ended=readying=settled=false
    peer=null;deadline=0;latency=Infinity;offset=0;seen=performance.now()
    panel.classList.remove('hidden')
    $('menu-screen').inert=true
    $('room-entry').hidden=!guest
    $('room-invite').hidden=$('room-players').hidden=true
    $('room-privacy').hidden=false
    $('room-exit').hidden=false
    $('room-exit').textContent=guest?'退出':'关闭房间'
    button.hidden=false;button.disabled=false
    me={...config(),score:0,combo:0,acc:0,ready:false,done:false}
    title(guest?'加入好友对战':'面对面开一局')
    line('room-details',guest?'双方准备好后，一起倒数开场。':me.label+' · 常速 · 同谱对战')
    message('只比鼓分，摇摆加分单独显示。')
    if(guest){
      document.body.classList.add('guest-only')
      button.textContent='加入并准备'
    }else if(bridge){
      button.textContent='建立临时房间'
      message('连接同一 Wi-Fi，或让朋友连上你的热点。\n准备好后，用对方手机相机扫码。')
    }else{
      button.hidden=true
      $('room-exit').textContent='返回'
      title('扫码加入好友对战')
      message('请在安卓应用中打开 Side Step → 双人局 → 建立临时房间。两台设备连同一 Wi-Fi 或热点，再用这台设备的相机扫码。')
    }
  }
  function bind(){
    live=true
    const id=cycle
    exitTimer=setTimeout(()=>{if(!started)fail('房间已等候十分钟，请重新建房。')},600000)
    button.disabled=true;message('正在建立局域网房间…')
    bridge.onmessage=e=>{
      if(id!==cycle)return
      let res
      try{res=JSON.parse(e.data)}catch{return}
      if(res.error)return fail('请连接 Wi-Fi 或开启热点后重新建房。')
      if(res.closed)return fail('房主已离开，请重新建房。')
      if(!res.url){receive(res,asked);return}
      clearTimeout(tick)
      const qr=qrcode(0,'M')
      qr.addData(res.url);qr.make()
      const canvas=$('room-qr'),c=canvas.getContext('2d'),n=qr.getModuleCount()
      canvas.width=canvas.height=(n+8)*8
      c.fillStyle='white';c.fillRect(0,0,canvas.width,canvas.height);c.fillStyle='#101426'
      for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(qr.isDark(y,x))c.fillRect(32+x*8,32+y*8,8,8)
      line('room-ip',new URL(res.url).host)
      $('room-switch').hidden=res.count<2
      $('room-invite').hidden=false
      button.textContent='我准备好了';button.disabled=false
      title('好友扫码加入')
      seen=performance.now()
      send()
    }
    tick=setTimeout(()=>fail('建房超时，检查 Wi-Fi 后重试。'),6000)
    bridge.postMessage('open:'+network)
  }
  $('room-switch').onclick=()=>{network++;disconnect();open();bind()}
  $('room-exit').onclick=()=>{exit();onExit()}
  button.onclick=async()=>{
    if(!guest&&!live){bind();return}
    if(readying||me.ready)return
    readying=true;button.disabled=true
    const id=cycle
    if(guest){
      me.name=$('room-name').value.trim().slice(0,10)||'访客'
      $('room-entry').hidden=true
    }
    button.textContent='载入歌曲…'
    try{
      granted=await warm()
      if(cycle!==id)return
      me.ready=true;button.textContent='已准备'
      if(guest){live=true;seen=performance.now();send()}
    }catch{
      if(cycle===id){button.disabled=false;button.textContent='重新载入';message('未能载入音乐。请检查同一局域网连接并重试。')}
    }finally{readying=false}
  }
  async function send(){
    if(!live)return
    const id=cycle
    asked=performance.now()
    if(!guest){
      bridge.postMessage('sync:'+JSON.stringify(me))
      tick=setTimeout(()=>{if(id===cycle)fail('本机房间已关闭')},3000)
      return
    }
    const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),1500)
    try{
      const result=await fetch('./beat',{method:'POST',headers:{'X-Seat':seat},body:JSON.stringify(me),signal:ctrl.signal})
      if(id!==cycle)return
      if(result.status===409)return fail('该房间已有两人，请让房主重新建房。')
      if(!result.ok)throw Error()
      const data=await result.json()
      if(id===cycle)receive(data,asked)
    }catch{
      if(id!==cycle)return
      if(performance.now()-seen>5500)fail('已与房主断开')
      else tick=setTimeout(send,240)
    }finally{clearTimeout(timer)}
  }
  function receive(res,sent){
    clearTimeout(tick)
    const now=performance.now(),rtt=now-sent
    if(!deadline&&rtt<latency){latency=rtt;offset=res.clock-(sent+now)/2}
    if(res.peer){
      peer=res.peer
      if(peer.quit)return fail('对方已退出')
      if(!peer.done&&res.age>5500)return fail('对方已断开')
      seen=now
      if(!guest)$('room-invite').hidden=true
      $('room-players').hidden=false
      const display=p=>String(p.name).slice(0,10)+'\n'+(p.ready?'已准备':'等待准备')
      line('room-me',display(me));line('room-them',display(peer))
      if(guest)line('room-details',peer.label+' · 常速 · 同谱对战')
      if(!started&&me.ready&&peer.ready){
        if(!guest&&!me.start)me.start=res.clock+4200
        const start=guest?peer.start:me.start
        if(start&&!deadline){
          clearTimeout(exitTimer)
          deadline=start-offset
          if(deadline<now+600)return fail('开场同步超时，请重新建房。')
          launch=setTimeout(()=>{
            if(!live)return
            if(performance.now()-seen>1500||performance.now()>deadline-150)return fail('同步中断，请重新建房。')
            started=true;panel.classList.add('hidden')
            document.body.classList.add('duelling')
            play(guest?peer:me,deadline,granted)
          },deadline-now-500)
        }
      }
      if(!started){
        title(deadline?'准备开演　'+Math.max(1,Math.ceil((deadline-now-500)/1000)):'对手已入场')
        message('只比鼓分，摇摆奖励单列。请保持游戏在前台。')
      }else{
        line('hud-song-sub',String(peer.name).slice(0,6)+' '+peer.score.toLocaleString()+' · '+peer.combo+' 连')
        if(me.done&&peer.done&&!settled){
          const diff=me.score-peer.score||me.acc-peer.acc||me.combo-peer.combo
          line('versus-final',(diff>0?'你赢了！':diff<0?'对手胜出':'平局')+'　鼓分 '+me.score.toLocaleString()+' 对 '+peer.score.toLocaleString())
          settled=true
          exitTimer=setTimeout(disconnect,4200)
        }
      }
    }else if(!guest){
      message('用另一台手机的相机扫码。\n两台设备须连同一 Wi-Fi 或热点。')
    }
    tick=setTimeout(send,started?200:150)
  }
  function update(s){
    if(!started||ended)return
    me.score=s.score
    me.combo=s.combo
    if(s.finished){
      ended=true
      const total=s.totalNotes||1
      me.acc=Math.round(1000*(s.great+s.good*.5)/total)
      me.combo=s.maxCombo;me.done=true
      $('versus-final').hidden=false
      line('versus-final','鼓分 '+me.score.toLocaleString()+' · 等待对手结算')
    }
  }
  function background(){
    if((live||readying)&&!settled&&!me?.done)fail('已离开对战')
  }
  return {guest,open,exit,update,background,visible,playing:()=>started}
}
