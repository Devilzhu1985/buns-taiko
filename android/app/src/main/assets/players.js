'use strict'
// Records belong to a local player. Only a single best run leaves the device
// when the player explicitly shares a challenge. There is no account server.
window.createPlayers=function({save,persist,renderMenu,stopPreview,challenge,tracks,diffs,selected}){
  const $=id=>document.getElementById(id)
  const modal=$('club'),song=$('rank-song'),diff=$('rank-diff'),judge=$('rank-judge')
  const code=$('score-code'),exchange=$('exchange'),editor=$('player-editor')
  const faces=['草莓','蓝莓','芒果','青梅','葡萄','蜜桃']
  const uid=()=>Array.from(crypto.getRandomValues(new Uint8Array(8)),v=>v.toString(16).padStart(2,'0')).join('')
  const fresh=(name,face,records={})=>({id:uid(),name,face,records,bests:{}})
  if(!save.players?.length)save.players=[fresh('玩家 1',0,save.records)]
  const local=save.players,guests=save.friends??=[]
  const active=()=>local.find(p=>p.id===save.playerId)||local[0]
  save.records=active().records
  save.playerId=active().id
  let origin,under,editing=false,face=0,pending
  const visible=()=>!modal.classList.contains('hidden')
  const say=msg=>{$('club-status').textContent=msg}
  const boardKey=(track,d,m)=>'ladder1:'+[track,d,m].join(':')
  const key=()=>boardKey(song.value,diff.value,judge.value)
  const clean=v=>Array.from(String(v).replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g,'').trim()).slice(0,10).join('')
  const el=(tag,text,cls)=>{
    const n=document.createElement(tag)
    if(cls)n.className=cls
    if(text!=null)n.textContent=text
    return n
  }
  function avatar(index){
    const a=el('i','','mochi')
    a.dataset.face=index
    return a
  }
  function refresh(){
    $('profile-icon').dataset.face=active().face
    $('player-label').textContent=active().name
  }
  function choose(n){
    face=n
    for(const [i,b] of Array.from($('face-picks').children).entries())b.setAttribute('aria-pressed',String(i===n))
  }
  faces.forEach((name,i)=>{
    const btn=el('button')
    btn.setAttribute('aria-label',name)
    btn.type='button'
    btn.append(avatar(i))
    btn.onclick=()=>choose(i)
    $('face-picks').append(btn)
  })
  function edit(on,create=false){
    editing=create
    editor.hidden=!on
    $('player-switch').hidden=on
    say('')
    if(!on)return
    $('player-name').value=create?'':active().name
    choose(create?local.length%faces.length:active().face)
    $('player-name').focus()
  }
  function render(){
    refresh()
    const me=active()
    $('my-face').dataset.face=me.face
    $('my-name').textContent=me.name
    const records=Object.values(me.records)
    const stats=$('my-stats')
    stats.replaceChildren()
    for(const [n,label] of [[records.length,'最佳纪录'],[records.filter(v=>v.fullCombo).length,'全连'],[Math.max(0,...records.map(r=>+r.maxCombo||0)),'最高连击']]){
      const cell=el('div')
      cell.append(el('strong',n),el('small',label));stats.append(cell)
    }
    $('roster').replaceChildren()
    for(const p of local){
      const btn=el('button')
      btn.append(avatar(p.face),el('b',p.name),el('small',p===me?'当前':'切换'))
      btn.setAttribute('aria-pressed',String(p===me))
      btn.onclick=()=>select(p)
      $('roster').append(btn)
    }
    $('add-player').disabled=local.length>=12
  }
  function select(p){
    save.playerId=p.id
    save.records=p.records
    edit(false);persist();render();renderMenu()
    if(p!==local[0]||local.length>1)say('正在使用 '+p.name+' 的档案')
  }
  $('edit-player').onclick=()=>edit(true)
  $('add-player').onclick=()=>edit(true,true)
  $('cancel-edit').onclick=()=>edit(false)
  editor.onsubmit=e=>{
    e.preventDefault()
    const name=clean($('player-name').value)
    if(!name)return say('请输入昵称')
    if(local.some(p=>(editing||p!==active())&&p.name===name))return say('本机已有这个昵称')
    const p=editing?fresh(name,face):active()
    if(editing)local.push(p)
    p.name=name;p.face=face
    select(p)
  }
  const chart=new Map(tracks.map(t=>[t.id,t]))
  for(const t of tracks)song.add(new Option(t.label,t.id))
  for(const d of diffs)diff.add(new Option(d.label+' · '+d.name,d.id))
  const compare=(a,b)=>b.score-a.score||b.accuracy-a.accuracy||b.combo-a.combo
  function numbers(v){return v.score.toLocaleString()+' 分 · '+v.accuracy.toFixed(1)+'% · '+v.combo+' 连'}
  function rank(){
    say('')
    exchange.hidden=true;pending=null
    const list=$('rank-list')
    list.replaceChildren()
    $('challenge-score').hidden=under===$('result-modal')
    const rows=[...local,...guests].map(p=>({p,r:p.bests[key()]})).filter(x=>x.r).sort((a,b)=>compare(a.r,b.r))
    const me=active(),best=me.bests[key()]
    const title=$('rank-head')
    title.replaceChildren(el('b',best?'我的最佳  '+best.score.toLocaleString():'本曲最高分'),el('small',rows.length+' 人上榜'))
    let place=1
    rows.forEach(({p,r},i)=>{
      if(i&&compare(rows[i-1].r,r))place=i+1
      const row=el('div','',p===me?'rank-row mine':'rank-row')
      const info=el('div')
      info.append(el('b',p.name),el('small',(p===me?'我':local.includes(p)?'本机':'好友')+' · '+r.accuracy.toFixed(1)+'% · '+r.combo+' 连'))
      row.append(el('strong',place,'rank-no'),avatar(p.face),info,el('strong',r.score.toLocaleString()))
      row.dataset.place=place
      list.append(row)
    })
    if(!rows.length)list.append(el('p','这张谱还没有人上榜。用常速完成一局，来拿第一！','rank-empty'))
    $('share-score').disabled=!best
    $('rank-rule').textContent='同谱同判定，取常速手打最高分。平分先比精准度，再比连击。'
  }
  song.onchange=diff.onchange=judge.onchange=rank
  function tab(board){
    edit(false)
    $('player-page').hidden=board
    $('rank-page').hidden=!board
    $('tab-player').setAttribute('aria-pressed',String(!board))
    $('tab-ranking').setAttribute('aria-pressed',String(board))
    if(board)rank()
    else render()
    modal.querySelector('.club-card').scrollTop=0
  }
  function open(board,btn){
    if(visible())return
    stopPreview()
    origin=btn
    under=btn===$('res-ranking')?$('result-modal'):$('menu-screen')
    under.inert=true
    $('tab-player').hidden=under===$('result-modal')
    song.value=selected()
    diff.value=save.selectedDiff;judge.value=save.judgeMode
    tab(board)
    modal.classList.remove('hidden')
    $('club-close').focus({preventScroll:true})
  }
  function close(){
    if(!visible())return false
    modal.classList.add('hidden')
    under.inert=false
    origin?.focus({preventScroll:true})
    return true
  }
  $('btn-player').onclick=e=>open(false,e.currentTarget)
  $('res-ranking').onclick=$('btn-ranking').onclick=e=>open(true,e.currentTarget)
  $('tab-player').onclick=()=>tab(false)
  $('tab-ranking').onclick=()=>tab(true)
  $('club-close').onclick=close
  $('challenge-score').onclick=()=>{
    if(under===$('result-modal'))return
    close()
    challenge(chart.get(song.value).song,diff.value,judge.value)
  }
  modal.onclick=e=>{if(e.target===modal)close()}
  function record(summary,speed){
    const me=active()
    const k=boardKey(selected(),summary.diffId,summary.judgeMode)
    const stat={score:summary.score,accuracy:summary.accuracy,combo:summary.maxCombo}
    if(speed!==1||!stat.score)return
    if(!me.bests[k]||compare(stat,me.bests[k])<0){me.bests[k]=stat;persist()}
  }

  // The fragment is read locally. Treat a shared score as untrusted, never as
  // a local record. Require a preview and a deliberate second tap to import.
  const link='https://devilzhu1985.github.io/buns-taiko/ios/#bt1='
  function pack(){
    const p=active(),r=p.bests[key()]
    const data=[p.id,p.name,p.face,song.value,diff.value,judge.value,r.score,r.accuracy,r.combo,24]
    const bytes=new TextEncoder().encode(JSON.stringify(data))
    return link+btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')
  }
  function read(str){
    if(str.length>1500)throw Error()
    const part=str.match(/(?:#?bt1=)([a-zA-Z0-9_-]{15,512})/)
    if(!part)throw Error()
    const bytes=atob(part[1].replace(/-/g,'+').replace(/_/g,'/'))
    const data=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(bytes,c=>c.charCodeAt(0))))
    if(!Array.isArray(data)||![9,10].includes(data.length))throw Error()
    if(data[9]!==24)throw Error('old-score')
    const [id,name,face,track,d,m,score,accuracy,combo]=data
    if(typeof id!=='string'||!/^[0-9a-f]{16}$/.test(id)||typeof name!=='string'||!name||name!==clean(name))throw Error()
    if(typeof track==='string'&&/^(?:(classic|short)[67]:|short(?:[89]|10):sidestep$)/.test(track))throw Error('old-score')
    if(!Number.isInteger(face)||!faces[face]||!chart.has(track)||!diffs.some(v=>v.id===d)||!['relaxed','arcade'].includes(m))throw Error()
    const count=chart.get(track).song.charts[d].length
    if(!Number.isInteger(score)||score<=0||score>count*12000+100000)throw Error()
    if(!Number.isFinite(accuracy)||accuracy<0||accuracy>100||!Number.isInteger(combo)||combo<0||combo>count)throw Error()
    return {id,name,face,track,d,m,r:{score,accuracy,combo}}
  }
  function box(out,text){
    pending=null
    exchange.hidden=false
    code.readOnly=out;code.value=text;code.hidden=false
    $('apply-score').textContent=out?'复制成绩链接':'查看成绩'
    $('rank-help').hidden=false
    say(out?'仅分享该曲最佳成绩、昵称、头像和玩家编号。':'在这里粘贴好友发来的成绩链接。')
  }
  async function copy(){
    try{await navigator.clipboard.writeText(code.value);say('已复制，发给好友即可比一比。')}
    catch{code.focus();code.select();say('长按选中文字，复制给好友。')}
  }
  $('share-score').onclick=async()=>{
    if(!active().bests[key()])return
    const url=pack()
    box(true,url)
    if(navigator.share){
      try{await navigator.share({title:'软糖太鼓 · 好友挑战',text:active().name+' 挑战你演奏《'+chart.get(song.value).song.title+'》',url})}
      catch(e){if(e.name!=='AbortError')await copy()}
    }else await copy()
  }
  $('import-score').onclick=()=>{box(false,'');code.focus()}
  function preview(){
    try{
      const item=read(code.value)
      if(local.some(p=>p.id===item.id))return say('这是本机玩家的成绩，已经在本机保存。')
      song.value=item.track;diff.value=item.d;judge.value=item.m
      rank()
      pending=item
      exchange.hidden=false
      code.hidden=true
      $('apply-score').textContent='加入好友榜'
      say(item.name+' · '+chart.get(item.track).label+' · '+numbers(item.r))
    }catch(e){say(e.message==='old-score'?'这是旧谱成绩。请让好友更新后分享新谱成绩。':'无法识别，请粘贴完整的软糖太鼓成绩链接。')}
  }
  $('apply-score').onclick=()=>{
    if(code.readOnly)return copy()
    if(!pending)return preview()
    const {name,id,face,r}=pending
    let p=guests.find(x=>x.id===id)
    if(!p){p={id,name,face,bests:{}};guests.push(p)}
    if(p.bests[key()]&&compare(r,p.bests[key()])>=0){rank();say('已保留好友的最高分。');return}
    p.bests[key()]=r;p.name=name;p.face=face
    persist();rank();say('已加入 '+name+' 的成绩。')
  }
  function checkLink(){
    if(!location.hash.startsWith('#bt1=')||!$('game-screen').classList.contains('hidden'))return
    const hash=location.hash
    try{history.replaceState(null,'',location.href.split('#')[0])}catch{}
    if(!visible())open(true,$('btn-ranking'))
    else tab(true)
    box(false,hash);preview()
  }
  window.addEventListener('hashchange',checkLink)
  refresh()
  return {visible,close,record,checkLink}
}
