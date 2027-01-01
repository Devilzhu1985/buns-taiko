'use strict'
;(() => {
  const $=id=>document.getElementById(id)
  const layoutKey='bunstaiko-tablet-layout'
  function tabletLayout(mode){
    document.body.dataset.layout=mode==='table'?'table':'grip'
    for(const btn of document.querySelectorAll('.tablet-layout button')){
      btn.setAttribute('aria-pressed',String(btn.dataset.mode===document.body.dataset.layout))
    }
  }
  for(const bar of document.querySelectorAll('.tablet-layout')){
    bar.innerHTML='<b>鼓面布局</b><button data-mode="grip">双手握持</button><button data-mode="table">桌面平放</button>'
    for(const b of bar.querySelectorAll('button'))b.onclick=()=>{
      tabletLayout(b.dataset.mode)
      try{localStorage.setItem(layoutKey,b.dataset.mode)}catch{}
      window.dispatchEvent(new Event('resize'))
    }
  }
  try{tabletLayout(localStorage.getItem(layoutKey))}catch{tabletLayout('grip')}
  const root=new URL('./',location.href)
  const game='https://devilzhu1985.github.io/buns-taiko/ios/'
  const installed=!!navigator.standalone||matchMedia('(display-mode: standalone)').matches
  const panel=$('apple-panel'), menu=$('menu-screen'), install=$('btn-android')
  const retry=$('retry-offline'),status=$('apple-status'),label=$('install-label')
  let origin,registration,available=false,background=false
  if(installed){$('install-guide').hidden=true;label.textContent='离线'}
  if(!navigator.vibrate&&!window.BunsHaptic)$('opt-haptic').closest('.setting-row').hidden=true
  const showMessage=t=>{status.hidden=!t;status.textContent=t}
  function show(share){
    window.handleBackground()
    origin=share?$('btn-share'):install
    $('apple-title').textContent=share?'分享软糖太鼓':installed?'离线曲库':'安装到主屏幕'
    $('apple-install').hidden=share
    $('apple-share').hidden=!share
    menu.inert=true
    panel.classList.remove('hidden')
    $('close-apple').focus({preventScroll:true})
  }
  function close(){
    panel.classList.add('hidden')
    menu.inert=false
    origin?.focus({preventScroll:true})
  }
  install.onclick=()=>show(false)
  $('btn-share').onclick=()=>show(true)
  $('close-apple').onclick=close
  panel.onclick=e=>{if(e.target===panel)close()}
  window.addEventListener('keydown',e=>{
    if(!panel.classList.contains('hidden')&&e.key==='Escape')close()
  },true)
  $('share-link').onclick=async()=>{
    try{
      if(navigator.share){await navigator.share({title:'软糖太鼓',url:game});return}
      await navigator.clipboard.writeText(game)
      $('share-link').textContent='已复制链接'
    }catch(e){
      if(e.name==='AbortError')return
      const link=$('plain-link');link.hidden=false;link.value=game;link.select()
    }
  }
  if(!navigator.share)$('share-link').textContent='复制游戏链接'
  // Pause when the device is locked, a call interrupts audio or a tab goes into the back/forward cache.
  window.addEventListener('pagehide',window.handleBackground)
  document.addEventListener('visibilitychange',()=>{
    background=document.hidden
    if(!background && retry.hidden===false && navigator.onLine)prepare()
  })
  // Safari can resize the canvas after orientationchange, or while resizing an iPad window.
  if('ResizeObserver' in window){
    let w=0,h=0
    new ResizeObserver(([entry])=>{
      const r=entry.contentRect
      if(!r.width||!r.height||(w===r.width&&h===r.height))return
      w=r.width;h=r.height
      window.dispatchEvent(new Event('resize'))
    }).observe($('stage').parentElement)
  }
  for(const event of ['contextmenu','gesturestart','gesturechange']){
    $('game-screen').addEventListener(event,e=>e.preventDefault(),{passive:false})
  }

  function render(count,total,done){
    const ok=done&&count===total
    $('offline-title').textContent=ok?'离线就绪 · 16 首歌曲':done?'还有曲目未缓存':'正在保存离线曲库'
    $('offline-meter').max=total
    $('offline-meter').value=count
    $('offline-detail').textContent=ok?'全部 64 张谱面可离线游玩':count+' / '+total+' 个影音文件 · '+(done?'请联网重试':'可以边下载边玩')
    retry.hidden=!done||ok
    install.dataset.cache=ok?'ready':done?'retry':'busy'
    label.textContent=available?'更新':installed?(ok?'已离线':'离线'):'安装'
  }
  function prepare(){
    if(registration?.active)registration.active.postMessage('prepare')
  }
  function unavailable(){
    retry.hidden=false
    install.dataset.cache='retry'
    $('offline-title').textContent='暂时无法离线保存'
    $('offline-detail').textContent='请在 Safari 中联网打开，检查可用空间后重试。'
  }
  async function connect(){
    try{
      const sw=navigator.serviceWorker
      registration=await sw.register(new URL('sw.js',root),{scope:root.href,updateViaCache:'none'})
      if(registration.scope!==root.href)throw Error('scope')
      // An older desktop worker might already be ready at the parent scope.
      const worker=registration.installing||registration.waiting||registration.active
      if(!worker)throw Error('registration')
      if(!registration.active||worker.state==='activating'){
        const changed=()=>{
          if(worker.state==='redundant')unavailable()
          if(worker.state==='activated')prepare()
        }
        worker.addEventListener('statechange',changed)
        changed()
      }else prepare()
    }catch{unavailable()}
  }
  retry.onclick=()=>{
    retry.hidden=true
    $('offline-title').textContent='正在检查离线曲库'
    if(registration?.active)prepare()
    else connect()
  }
  function updated(){
    available=true
    label.textContent='更新'
    $('apple-update').textContent='载入新版本'
    showMessage('新版已就绪，重新打开即可使用。')
  }
  $('apple-update').onclick=async()=>{
    if(available){location.reload();return}
    try{
      if(!registration||!navigator.onLine)throw Error('offline')
      showMessage('检查中…')
      await registration.update()
      if(!available)showMessage(registration.installing?'正在下载新版本…':'当前已是最新版本')
      prepare()
    }catch{showMessage('联网后才能检查更新。')}
  }
  if(!('serviceWorker' in navigator)){unavailable();return}
  const sw=navigator.serviceWorker
  let controlled=sw.controller?.scriptURL===new URL('sw.js',root).href
  sw.addEventListener('message',e=>{
    if(e.data?.type==='offline')render(e.data.count,e.data.total,e.data.done)
  })
  sw.addEventListener('controllerchange',()=>{
    if(controlled)updated()
    controlled=true
    prepare()
  })
  window.addEventListener('online',()=>{if(!background)registration?prepare():connect()})
  connect()
})()
