'use strict'
;(()=>{
  const $=id=>document.getElementById(id),audio=window.BunsAudio
  const button=(name,fn,selected=false)=>{
    const b=document.createElement('button')
    b.textContent=name;b.onclick=fn;b.setAttribute('aria-pressed',selected)
    return b
  }
  function mark(node,on){node.setAttribute('aria-pressed',String(on))}
  window.createBunsPlayer=({songs,current,clockText,launch})=>{
    const modal=$('listen-modal'),menu=$('menu-screen'),scrub=$('scrub'),playBtn=$('toggle-listen')
    const pick=$('listen-pick'),art=$('listen-cover'),lyrics=$('listen-lyrics')
    const visible=()=>!modal.classList.contains('hidden')
    let list,song,lines,video,videoUrl,abort,waiting=false,playing=false,seeking=false,timer,epoch=0
    let repeat=false,position=0,lineKey='',section=-1,words=true
    function stopVideo(){
      abort?.abort()
      if(video){video.pause();video.removeAttribute('src');video.load();video.remove();video=null}
      if(videoUrl)URL.revokeObjectURL(videoUrl)
      videoUrl=null
    }
    function syncVideo(ms,force=false){
      if(!video||video.readyState<1)return
      const at=Math.min(video.duration-.03,ms/1000)
      if(!video.seeking&&(force||Math.abs(video.currentTime-at)>.31))video.currentTime=Math.max(0,at)
      if(playing&&!seeking&&video.paused&&!video.ended)video.play().catch(()=>{})
    }
    async function showFilm(){
      if(video||!['blink','train'].includes(song.id)||matchMedia('(prefers-reduced-motion: reduce)').matches)return
      const v=video=document.createElement('video')
      v.defaultMuted=v.muted=v.playsInline=true
      v.setAttribute('playsinline','');v.setAttribute('aria-hidden','true')
      abort=new AbortController()
      try{
        const res=await fetch('./suno/'+song.id+'.mp4',{signal:abort.signal})
        if(!res.ok)throw Error()
        const blob=await res.blob()
        if(v!==video)return
        v.src=videoUrl=URL.createObjectURL(blob.slice(0,blob.size,'video/mp4'))
        v.onloadedmetadata=()=>{if(v===video)syncVideo(position,true)}
        v.onplaying=()=>v.classList.add('visible')
        art.append(v)
      }catch{if(v===video)stopVideo()}
    }
    function caption(ms){
      if(!lines||!words)return
      let i=-1
      while(i+1<lines.length&&lines[i+1][0]<=ms+85)i++
      const gap=i<0||ms>lines[i][1]+1150&&(!lines[i+1]||lines[i+1][0]>ms+900)
      const id=i+'/'+gap
      if(lineKey===id)return
      lineKey=id
      const center=gap?(i<0?'前奏':i===lines.length-1?'尾奏':'间奏'):lines[i][2]
      const trio=[gap?'':lines[i-1]?.[2],center,lines[i+1]?.[2]]
      const elements=trio.map((t,k)=>{
        const el=document.createElement(k===1?'strong':'span')
        el.textContent=t||' ';return el
      })
      lyrics.replaceChildren(...elements)
      lyrics.classList.toggle('rest',gap)
    }
    function meter(ms){
      position=Math.max(0,Math.min(song.durationMs,ms))
      scrub.value=position
      const elapsed=clockText(position)
      if($('elapsed').textContent!==elapsed)$('elapsed').textContent=elapsed
      scrub.style.setProperty('--pos',100*position/song.durationMs+'%')
      let i=0
      while(song.sections[i+1]?.time<=position)i++
      if(i!==section){
        section=i
        $('listen-section').textContent=song.bpm+' BPM  ·  '+song.sections[i].label+'  ·  '+(lines?song.id==='popbox'?'口技':'同步歌词':'纯音乐')
        for(const b of $('chapters').children)mark(b,Number(b.dataset.at)===i)
      }
      caption(position)
      if(!seeking)syncVideo(position)
    }
    function reflect(){
      mark(playBtn,playing)
      playBtn.setAttribute('aria-label',waiting?'准备中':playing?'暂停':'播放')
      playBtn.disabled=waiting
    }
    function halt(){
      epoch++;waiting=playing=seeking=false
      clearInterval(timer)
      audio.stopSong();video?.pause();reflect()
    }
    async function start(ms=position){
      halt()
      const id=epoch
      waiting=true;reflect()
      meter(ms)
      try{
        const ready=await audio.startSong(song,{preview:true,from:ms})
        if(id!==epoch)return
        if(!ready)throw Error('audio')
        waiting=false;playing=true;reflect()
        syncVideo(ms,true)
        timer=setInterval(()=>{
          if(seeking)return
          const t=audio.getSongTimeMs()
          if(t>=song.durationMs){
            if(repeat)start(0)
            else select((+pick.value+1)%list.length,true)
          }else meter(t)
        },50)
      }catch{if(epoch===id){halt();$('listen-section').textContent='音频未就绪，点播放重试'}}
    }
    function jump(ms){
      start(Math.max(0,ms))
    }
    function select(i,autostart){
      halt();stopVideo()
      song=list[i];pick.value=i
      section=-1;lineKey='';lines=window.BunsLyrics[song.id]
      $('listen-song').textContent=song.title
      $('total').textContent=clockText(song.durationMs)
      scrub.max=song.durationMs
      const cover=document.createElement('div')
      cover.className='artwork '+song.id
      cover.style.backgroundPosition=song.index>=4?'center':(song.index%2?'99%':'1%')+' '+(song.index>1?'99%':'1%')
      art.replaceChildren(cover)
      document.querySelector('#listen-modal .album').replaceChildren(cover.cloneNode(true))
      $('music-view').classList.toggle('portrait-mv',['blink','train'].includes(song.id))
      lyrics.hidden=!words||!lines
      $('hide-lyrics').hidden=!lines
      mark($('hide-lyrics'),words)
      $('hide-lyrics').setAttribute('aria-label',words?'隐藏歌词':'显示歌词')
      $('chapters').replaceChildren()
      const labels={peak:'主段',peak2:'再现',break:'间奏',final:'终章'}
      const seen=new Set()
      song.sections.forEach((part,k)=>{
        if(!labels[part.name]||seen.has(part.name))return
        seen.add(part.name)
        const b=button(part.name==='peak'&&lines?'副歌':labels[part.name],()=>jump(part.time))
        b.dataset.at=k
        $('chapters').append(b)
      })
      meter(0)
      if(autostart)start(0)
      showFilm()
    }
    function open(){
      list=songs()
      pick.replaceChildren()
      let opt
      for(const [i,s] of list.entries()){
        if(i===0||s===window.BunsSongs.SONGS[0]){
          opt=document.createElement('optgroup');opt.label=i?'经典曲库':'新曲特辑';pick.append(opt)
        }
        opt.append(new Option(s.title+' · '+s.bpm+' BPM',i))
      }
      menu.inert=true;modal.classList.remove('hidden')
      select(Math.max(0,list.indexOf(current())),true)
    }
    function close(){
      halt();stopVideo()
      modal.classList.add('hidden');menu.inert=false
      $('btn-listen').focus({preventScroll:true})
    }
    $('exit-listen').onclick=close
    $('start-listen').onclick=()=>{close();launch(song)}
    $('prev-song').onclick=()=>select((+pick.value+list.length-1)%list.length,true)
    $('next-song').onclick=()=>select((+pick.value+1)%list.length,true)
    pick.onchange=()=>select(+pick.value,true)
    $('hide-lyrics').onclick=()=>{
      words=!words;lyrics.hidden=!words;mark($('hide-lyrics'),words)
      $('hide-lyrics').setAttribute('aria-label',words?'隐藏歌词':'显示歌词')
      lineKey='';caption(position)
    }
    playBtn.onclick=()=>playing?halt():start()
    $('jump-hook').onclick=()=>jump(song.gogoRanges[0]?.[0]||0)
    $('repeat').onclick=()=>{
      repeat=!repeat;mark($('repeat'),repeat)
      $('repeat').querySelector('small').textContent=repeat?'单曲':'顺序'
    }
    scrub.oninput=()=>{seeking=true;meter(+scrub.value)}
    function seek(){
      if(!seeking)return
      seeking=false
      if(playing||waiting)start()
      else syncVideo(position,true)
    }
    scrub.onchange=seek;scrub.onpointercancel=seek
    return {open,close,halt,visible}
  }
})()
