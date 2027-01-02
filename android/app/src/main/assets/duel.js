'use strict'
window.createDuel=({warm,play,onExit,config})=>{
  const $=id=>document.getElementById(id), panel=$('room-panel'),button=$('room-ready')
  const parts=window.BunsParts,pair=window.createPair(),bridge=window.BunsRoom
  const visible=()=>!panel.classList.contains('hidden')
  const line=(id,t)=>{if($(id).textContent!==t)$(id).textContent=t}
  const message=t=>line('room-info',t), title=t=>line('room-title',t)
  const show=(id,on)=>$(id).hidden=!on
  let guest,live,cycle=0,network=0,started,ended,readying,settled,me,peer,mode,song,role,peerRole
  let tick,launch,expiry,latency,offset,deadline,seen,asked,granted,channel,usingBridge,prepared,partnerSeen
  let teamResult=''
  const coop=()=>mode==='coop'
  const safeName=name=>String(name||'鼓手').replace(/[\u0000-\u001f\u202a-\u202e]/g,'').slice(0,10)
  const number=v=>Number.isInteger(v)?Math.min(3000000,Math.max(0,v)):0
  function disconnect(){
    cycle++
    clearTimeout(tick);clearTimeout(launch);clearTimeout(expiry)
    pair.close();channel=null
    if(bridge&&usingBridge)bridge.postMessage('close')
    usingBridge=live=false
  }
  function exit(){
    disconnect()
    panel.classList.add('hidden')
    document.body.classList.remove('duelling')
    $('menu-screen').inert=false
    show('versus-final',false)
    guest=started=false
  }
  function fail(reason){
    disconnect()
    if(started){
      ended=true
      window.BunsAudio.restoreBacking()
      line('hud-song-sub','连接中断 · 继续演奏')
      show('versus-final',true)
      line('versus-final',reason+' · 本局不计成绩')
    }else{
      title('连接未完成');message(reason)
      for(const id of ['room-invite','room-roles','room-players','room-actions','room-cross'])show(id,false)
      line('room-exit','返回选歌')
    }
  }
  function configure(c){
    const track=parts.source(c.track)
    const d=window.BunsSongs.DIFFS.find(x=>x.id===c.diff)
    if(!track||!d||!['coop','vs'].includes(c.mode)||!['relaxed','arcade'].includes(c.judge))throw Error('房间版本不一致')
    mode=c.mode
    const source=track.id==='sidestep'?window.BunsDance:track
    song=coop()?parts.arrange(track,guest):source
    const high=coop()?parts.arrange(track,!guest):source
    role=song.roleName||'同谱';peerRole=high.roleName||'同谱'
    line('room-details',track.title+'　·　'+d.label+'　·　'+(c.judge==='arcade'?'街机':'休闲')+'　·　1×')
    const roles=$('room-roles')
    roles.replaceChildren()
    for(const [i,part] of [song,high].entries()){
      const section=document.createElement('section'),name=document.createElement('b'),desc=document.createElement('span')
      name.textContent=(i?'搭档':'你')+'　'+(i?peerRole:role)
      desc.textContent=part.charts[d.id].length+' 个音符'
      if(coop())desc.textContent+=part.soloBacking?' · 只出乐器声':' · 播放伴奏'
      section.append(name,desc);roles.append(section)
    }
    line('room-mark',coop()?'＋':'VS')
    show('room-roles',true)
    $('room-coop').setAttribute('aria-pressed',String(coop()))
    $('room-vs').setAttribute('aria-pressed',String(!coop()))
  }
  function choose(value){
    me.mode=value;configure(me)
    message(coop()?'一人稳住主拍，一人填空应答。两台手机靠近外放，合起来听。':'两人打同一张谱，比鼓分和精准度。')
  }
  function open(){
    disconnect()
    guest=started=ended=readying=settled=prepared=false
    teamResult='';peer=null;deadline=0;latency=Infinity;offset=0
    me={...config(),mode:'coop',score:0,combo:0,played:0,acc:0,ready:false,done:false}
    panel.classList.remove('hidden')
    $('menu-screen').inert=true
    for(const id of ['room-invite','room-players','room-camera'])show(id,false)
    for(const id of ['room-actions','room-privacy','room-exit','room-scan','room-modes','room-ready'])show(id,true)
    show('room-cross',!!bridge);line('room-cross','和 iPhone 或 iPad 互扫建房')
    line('room-exit','返回选歌')
    button.disabled=false;button.textContent=bridge?'建立房间':'互扫建房'
    choose('coop');title('面对面开一局')
    panel.querySelector('.modal-card').scrollTop=0
  }
  function begin(joining){
    guest=joining;live=true;seen=performance.now()
    for(const id of ['room-modes','room-scan','room-cross','room-ready'])show(id,false)
    line('room-exit',guest?'退出房间':'关闭房间')
    expiry=setTimeout(()=>fail('房间已等候十分钟，请重新建房。'),600000)
    title(guest?'正在加入':'正在建房')
    message('请保持游戏在前台。')
    if(guest){show('room-roles',false);line('room-details','正在同步歌曲和难度…')}
  }
  function invite(code,detail,networks=0){
    const qr=qrcode(0,'M')
    qr.addData(code);qr.make()
    const canvas=$('room-qr'),c=canvas.getContext('2d'),n=qr.getModuleCount()
    canvas.width=canvas.height=(n+8)*8
    c.fillStyle='white';c.fillRect(0,0,canvas.width,canvas.height);c.fillStyle='#101426'
    for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(qr.isDark(y,x))c.fillRect(32+x*8,32+y*8,8,8)
    show('room-roles',false);show('room-invite',true);show('room-switch',networks>1)
    line('room-ip',detail)
    title(guest?'请房主扫回执码':'邀请搭档')
    message(guest?'保持回执码可见，等房主完成配对。':'另一台手机打开游戏，点「双人」再点「扫码加入」。')
  }
  function occupy(){
    show('room-invite',false);show('room-roles',true)
    show('room-players',true);show('room-ready',true);show('room-cross',false)
    title(coop()?'双人合奏':'同谱对战')
    button.textContent='我准备好了';button.disabled=false
    message(coop()?'只由房主播放伴奏。两人都准备好后开始。':'双方准备好后开始倒数。')
  }
  function bind(code){
    const id=cycle
    usingBridge=true
    bridge.onmessage=e=>{
      if(id!==cycle||!live)return
      let res
      try{res=JSON.parse(e.data)}catch{return}
      clearTimeout(tick)
      if(res.error)return fail(guest?'房间码无效，请重新扫码。':'请连接 Wi-Fi 或开启热点后重新建房。')
      if(res.closed)return fail('房间已关闭')
      if(res.busy)return fail('这个房间已有两个人')
      if(res.retry){
        if(performance.now()-seen>5500)fail('未能连接房主，请确认在同一 Wi-Fi 或热点。')
        else tick=setTimeout(send,240)
        return
      }
      if(res.code||res.joined){
        if(res.code)invite(res.code,'安卓手机 · 一次扫码加入',res.count)
        send()
      }else receive(res,asked)
    }
    tick=setTimeout(()=>fail('连接超时，请检查 Wi-Fi。'),5500)
    bridge.postMessage(code?'join:'+code:'open:'+network)
  }
  function scan(back=false){
    show('room-actions',false);show('room-invite',false);show('room-roles',false)
    show('room-modes',false);show('room-cross',false);show('room-privacy',false);show('room-exit',false)
    title(back?'扫描回执码':'扫描房间码')
    message('')
    line('room-details','只在本机识别二维码')
    const id=cycle
    pair.scan(back,async code=>{
      if(id!==cycle)return
      show('room-privacy',true);show('room-exit',true);show('room-actions',true)
      if(back){
        title('正在配对')
        message('等待两台手机建立连接…')
        try{await pair.complete(code)}catch{if(cycle===id)fail('回执码无效，请重新建房。')}
        if(cycle===id&&!channel)tick=setTimeout(()=>fail('配对超时，请检查本地网络权限。'),12000)
      }else if(code.startsWith('BT24:L:')){
        if(!bridge){open();message('请房主改用「和 iPhone 或 iPad 互扫建房」。');return}
        begin(true);bind(code)
      }else connect(code)
    },error=>{if(id===cycle){open();if(error)message(error)}})
  }
  // The browser-only transport exchanges the same snapshots as a native room.
  async function connect(offer){
    begin(!!offer)
    const id=cycle
    function connected(data){
      if(cycle!==id)return
      channel=data;clearTimeout(tick);seen=performance.now()
      show('room-invite',false);show('room-cross',false)
      data.onmessage=e=>{
        if(id!==cycle||typeof e.data!=='string'||e.data.length>2048)return
        let obj
        try{obj=JSON.parse(e.data)}catch{return}
        if(guest)receive(obj,asked)
        else{
          partnerSeen=performance.now()
          data.send(JSON.stringify({clock:partnerSeen,peer:me,age:0}))
          receive({clock:partnerSeen,peer:obj,age:0},partnerSeen)
        }
      }
      if(guest)send()
      else tick=setTimeout(()=>fail('没有收到搭档的回应'),5500)
    }
    try{
      const code=await pair.start(offer,connected,r=>{if(id===cycle&&!settled)fail(r)})
      if(cycle!==id||channel)return
      invite(code,guest?'互扫 · 第 2 步':'互扫 · 第 1 步')
      if(!guest){show('room-cross',true);line('room-cross','下一步　扫描搭档的回执码')}
    }catch(e){if(id===cycle)fail(e.message?.startsWith('未找到')?e.message:'无法互扫，请检查本地网络权限或更新游戏。')}
  }
  $('room-switch').onclick=()=>{network++;const v=mode;open();choose(v);begin(false);bind()}
  $('room-exit').onclick=()=>{exit();onExit()}
  $('room-coop').onclick=()=>choose('coop')
  $('room-vs').onclick=()=>choose('vs')
  $('room-scan').onclick=()=>scan()
  $('room-cross').onclick=()=>live?scan(true):connect()
  button.onclick=async()=>{
    if(!live){
      if(bridge){begin(false);bind()}
      else connect()
      return
    }
    if(readying||me.ready||!peer)return
    readying=true;button.disabled=true
    const id=cycle
    button.textContent='载入歌曲…'
    try{
      granted=await warm(song)
      if(cycle!==id)return
      me.ready=true;button.textContent='已准备'
    }catch{
      if(cycle===id){button.disabled=false;button.textContent='重新载入';message('音乐未就绪，请检查本地曲库后重试。')}
    }finally{if(cycle===id)readying=false}
  }
  function send(){
    if(!live)return
    const id=cycle
    asked=performance.now()
    const packet=JSON.stringify(me)
    tick=setTimeout(()=>{if(id===cycle)fail('与搭档的连接已中断')},3900)
    if(usingBridge)bridge.postMessage('sync:'+packet)
    else if(channel?.readyState==='open')channel.send(packet)
  }
  function receive(res,sent){
    if(!live)return
    if(!Number.isFinite(res?.clock))return fail('无效的房间信息')
    clearTimeout(tick)
    const now=performance.now(),rtt=now-sent
    if(!deadline&&rtt<latency){latency=rtt;offset=res.clock-(sent+now)/2}
    if(res.peer){
      peer=res.peer
      if(peer.quit)return fail('对方已退出')
      if(!peer.done&&res.age>5500)return fail('对方已断开')
      seen=now
      if(!prepared){
        if(guest){
          try{configure(peer)}catch{return fail('曲库不同，请先更新两台设备。')}
          me.diff=peer.diff;me.judge=peer.judge
        }
        if(!guest)configure(me)
        prepared=true;occupy()
      }
      if(!started){
        const display=p=>safeName(p.name)+'\n'+(p.ready?'已准备':'等待准备')
        line('room-me',display(me));line('room-them',display(peer))
        if(me.ready&&peer.ready){
          if(!guest&&!me.start)me.start=res.clock+4200
          const start=guest?peer.start:me.start
          if(start&&!deadline){
            clearTimeout(expiry)
            deadline=start-offset
            if(!Number.isFinite(deadline)||deadline<now+800||deadline>now+6000)return fail('开场同步超时，请重新建房。')
            launch=setTimeout(()=>{
              if(!live)return
              if(performance.now()-seen>1500||performance.now()>deadline-130)return fail('同步中断，请重新建房。')
              started=true;panel.classList.add('hidden')
              document.body.classList.add('duelling')
              play({song,diff:me.diff,judge:me.judge},deadline,granted)
            },deadline-now-520)
          }
        }
        if(deadline)title('准备开演　'+Math.max(1,Math.ceil((deadline-now-520)/1000)))
      }else{
        const acc=Math.min(1000,number(peer.acc)),combo=number(peer.combo),score=number(peer.score)
        const sum=score+me.score
        line('hud-song-sub',coop()?role+'　合计 '+sum.toLocaleString():safeName(peer.name)+' '+score.toLocaleString()+' · '+combo+' 连')
        if(me.done&&peer.done&&!settled){
          const diff=me.score-score||me.acc-acc||me.combo-combo
          const average=(me.acc+acc)/20
          teamResult=coop()?(average===100?'完美合奏':average>=90?'默契十足':average>=70?'合奏成功':'继续磨合')+
            '　合计 '+sum.toLocaleString()+' 分\n双人精准度 '+average.toFixed(1)+'%\n'+role+' '+(me.acc/10).toFixed(1)+'%　'+peerRole+' '+(acc/10).toFixed(1)+'%':
            (diff>0?'你赢了！':diff<0?'对手胜出':'平局')+'　鼓分 '+me.score.toLocaleString()+' 对 '+score.toLocaleString()
          line('versus-final',teamResult)
          settled=true
          expiry=setTimeout(disconnect,4500)
        }
      }
    }
    if(channel&&!guest){
      if(!settled)tick=setTimeout(()=>fail('搭档已断开'),5500)
    }else tick=setTimeout(send,started?220:145)
  }
  function update(s){
    if(!started||ended)return
    me.score=s.score;me.combo=s.combo
    if(s.finished){
      ended=true
      me.acc=Math.round(1000*(s.great+s.good*.5)/(s.totalNotes||1))
      me.combo=s.maxCombo;me.done=true
      show('versus-final',true)
      line('versus-final','鼓分 '+me.score.toLocaleString()+' · 等待搭档结算')
    }
  }
  function background(){
    if(!toScan()&&live&&!settled&&!me?.done)fail('连接中断')
  }
  function toScan(){return !$('room-camera').hidden}
  return {get guest(){return guest},open,exit,update,background,visible,playing:()=>started,coop}
}
