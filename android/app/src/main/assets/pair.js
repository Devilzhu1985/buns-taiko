'use strict'
// No navigation, uploads or clipboard. The scanner accepts room codes only.
// Android-to-Android uses one scan. For a home-screen web app a return QR
// exchanges the second half of a local WebRTC handshake, without a relay.
window.createPair=function(){
  const box=document.getElementById('room-camera'),video=box.querySelector('video')
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{willReadFrequently:true})
  const info=document.getElementById('scan-status')
  let stream,cycle=0,timer,pc,channel
  function stop(){
    cycle++
    clearTimeout(timer)
    if(stream)for(const t of stream.getTracks())t.stop()
    stream=null;video.srcObject=null;box.hidden=true
  }
  function close(){
    stop()
    if(channel){channel.onclose=channel.onopen=channel.onmessage=null;channel.close();channel=null}
    if(pc){pc.close();pc=null}
  }
  async function scan(returning,accept,cancel){
    stop()
    const id=cycle
    box.hidden=false
    const tip=returning?'对准搭档屏幕上的回执码':'对准房主屏幕上的房间码'
    info.textContent=tip
    document.getElementById('cancel-scan').onclick=()=>{stop();cancel()}
    try{
      const media=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:960}},audio:false})
      if(id!==cycle){media.getTracks().forEach(t=>t.stop());return}
      stream=media;video.srcObject=media
      await video.play()
      function frame(){
        if(id!==cycle)return
        if(video.readyState>=2&&video.videoWidth){
          const size=Math.min(video.videoWidth,video.videoHeight)
          const w=Math.min(640,size)
          if(canvas.width!==w)canvas.width=canvas.height=w
          ctx.drawImage(video,(video.videoWidth-size)/2,(video.videoHeight-size)/2,size,size,0,0,w,w)
          const code=jsQR(ctx.getImageData(0,0,w,w).data,w,w,{inversionAttempts:'dontInvert'})?.data
          if(code){
            if(code.length<1100&&(returning?code.startsWith('BT24:A:'):/^BT24:[LO]:/.test(code))){
              stop();accept(code);return
            }
            info.textContent='这不是当前房间码，请让两台设备更新后重试。'
          }
        }
        timer=setTimeout(frame,140)
      }
      frame()
    }catch(e){
      if(id!==cycle)return
      stop()
      cancel(e.name==='NotAllowedError'?'请在系统设置中允许相机权限，再点扫码。':'相机不可用，请关闭占用相机的应用再试。')
    }
  }
  const local=ip=>/^(?:10|192\.168|172\.(?:1[6-9]|2\d|3[01]))\./.test(ip)&&/^\d{1,3}(?:\.\d{1,3}){3}$/.test(ip)||
    /^[a-zA-Z0-9-]{8,64}\.local$/.test(ip)||/^f[cd][a-f\d:]+$/i.test(ip)
  // A compact QR carries only the local data-channel parameters, never an
  // arbitrary SDP, a media track, a public address or a server configuration.
  function pack(desc){
    const field=k=>desc.sdp.split('\r\n').find(l=>l.startsWith('a='+k+':'))?.slice(k.length+3)
    const addresses=[]
    for(const l of desc.sdp.split('\r\n')){
      if(!l.startsWith('a=candidate:'))continue
      const [,component,protocol,,ip,port,,kind]=l.split(' ')
      if(component==='1'&&protocol.toLowerCase()==='udp'&&kind==='host'&&local(ip))addresses.push([ip,+port])
    }
    if(!addresses.length)throw Error('未找到局域网连接，请检查 Wi-Fi 和本地网络权限。')
    return 'BT24:'+(desc.type==='offer'?'O':'A')+':'+JSON.stringify([field('ice-ufrag'),field('ice-pwd'),
      field('fingerprint').split(' ')[1].replaceAll(':',''),field('setup'),addresses.slice(0,4)])
  }
  function unpack(code,type){
    const [u,p,f,role,list]=JSON.parse(code.slice(7))
    if(!/^[\w+\/-]{4,64}$/.test(u)||!/^[\w+\/-]{22,128}$/.test(p)||!/^[A-F0-9]{64}$/i.test(f)||
       !(type==='offer'?role==='actpass':['active','passive'].includes(role))||
       !Array.isArray(list)||!list.length||list.length>4)throw Error()
    const lines=['v=0','o=- 1000000 2 IN IP4 127.0.0.1','s=-','t=0 0','a=group:BUNDLE 0',
      'm=application 9 UDP/DTLS/SCTP webrtc-datachannel','c=IN IP4 0.0.0.0','a=mid:0',
      'a=ice-ufrag:'+u,'a=ice-pwd:'+p,'a=fingerprint:sha-256 '+f.match(/../g).join(':'),'a=setup:'+role,
      'a=sctp-port:5000','a=max-message-size:65536']
    for(const [i,[ip,port]] of list.entries()){
      if(typeof ip!=='string'||!local(ip)||!Number.isInteger(port)||port<1024||port>65535)throw Error()
      lines.push('a=candidate:'+(i+1)+' 1 udp '+(2122260223-i)+' '+ip+' '+port+' typ host')
    }
    return {type,sdp:[...lines,'a=end-of-candidates',''].join('\r\n')}
  }
  async function start(offer,ready,fail){
    const conn=pc=new RTCPeerConnection({iceServers:[]})
    function attach(ch){
      if(conn!==pc||ch.label!=='bt24'||channel){ch.close();return}
      channel=ch
      ch.onopen=()=>{if(conn===pc)ready(ch)}
      ch.onclose=()=>{if(conn===pc)fail('连接已关闭')}
    }
    if(offer){
      conn.ondatachannel=e=>attach(e.channel)
      await conn.setRemoteDescription(unpack(offer,'offer'))
    }else attach(conn.createDataChannel('bt24'))
    const gathered=new Promise(resolve=>{
      const done=setTimeout(resolve,2300)
      conn.onicegatheringstatechange=()=>{
        if(conn.iceGatheringState==='complete'){clearTimeout(done);resolve()}
      }
    })
    await conn.setLocalDescription(offer?await conn.createAnswer():await conn.createOffer())
    await gathered
    if(conn!==pc)return ''
    return pack(conn.localDescription)
  }
  return {scan,start,close,complete:code=>pc.setRemoteDescription(unpack(code,'answer'))}
}
