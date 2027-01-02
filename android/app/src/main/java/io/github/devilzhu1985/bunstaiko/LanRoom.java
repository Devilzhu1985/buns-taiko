package io.github.devilzhu1985.bunstaiko;

import java.io.*;
import java.net.*;
import java.util.*;
import java.util.concurrent.*;
import java.nio.charset.StandardCharsets;
import org.json.JSONObject;

/** One temporary two-player room. No discovery broadcast, external relay or filesystem paths. */
final class LanRoom implements Closeable {
    interface Assets { InputStream open(String name) throws IOException; }
    private static final Set<String> FILES = new HashSet<>(Arrays.asList(
        "index.html","icon-192.png","app.js","engine.js","art.js","audio.js","style.css","players.js",
        "players.css","film.js","suno/blink.js","suno/blink.webp","river.js","sway.js","duel.js","duel.css","qr.js","songs.js","suno/charts.js",
        "grooves.js","suno/encore.js","suno/voices.js","suno/sidestep.mp3","suno/river.webp",
        "assets/poster.webp","assets/cast.webp","assets/stages.webp","assets/odaiko.webp","assets/cherry-q.webp",
        "assets/rooftop.svg","assets/popbox.svg","assets/ticket.svg","assets/relay.svg","assets/sleeve.svg","assets/bell.svg",
        "assets/sidestep.svg","assets/audio/don.wav","assets/audio/ka.wav","assets/audio/don2.wav",
        "assets/audio/ka2.wav","assets/audio/drums-club.wav"));
    private final String path="/"+UUID.randomUUID().toString().replace("-","")+"/";
    private final Assets files;
    private final ServerSocket server;
    private final String address;
    private final ThreadPoolExecutor workers=new ThreadPoolExecutor(6,6,10,TimeUnit.SECONDS,new ArrayBlockingQueue<>(12));
    private final Set<Socket> clients=Collections.synchronizedSet(new HashSet<>());
    private volatile long touched=now();
    private String guestKey="";
    private JSONObject host, guest;
    private long lastGuest;
    private static long now(){return System.nanoTime()/1000000L;}
    static List<InetAddress> networks() throws IOException {
        List<InetAddress> list=new ArrayList<>();
        for(NetworkInterface net: Collections.list(NetworkInterface.getNetworkInterfaces())){
            String name=net.getName().toLowerCase(Locale.ROOT);
            if(!name.matches("(wlan|ap|swlan|wifi|softap|eth|bridge|br|wi-fi|hotspot).*") ||
               !net.isUp()||net.isLoopback())continue;
            for(InetAddress ip:Collections.list(net.getInetAddresses())){
                if(ip instanceof Inet4Address && ip.isSiteLocalAddress()&&!list.contains(ip))list.add(ip);
            }
        }
        return list;
    }
    LanRoom(InetAddress ip,Assets assets) throws IOException {
        if(!(ip instanceof Inet4Address)||(!ip.isSiteLocalAddress()&&!ip.isLoopbackAddress()))throw new IOException();
        files=assets;
        server=new ServerSocket(0,12,ip);
        server.setSoTimeout(1500);
        address=ip.getHostAddress()+":"+server.getLocalPort();
        new Thread(this::accept,"SideStep-Room").start();
    }
    String url(){return "http://"+address+path;}
    boolean open(){return !server.isClosed();}
    private void accept(){
        try{
            while(open() && now()-touched<20000){
                try{
                    Socket s=server.accept();
                    if(!s.getInetAddress().isSiteLocalAddress()&&!s.getInetAddress().isLoopbackAddress()){
                        s.close();continue;
                    }
                    clients.add(s);
                    try{workers.execute(()->request(s));}
                    catch(RejectedExecutionException busy){clients.remove(s);s.close();}
                }catch(SocketTimeoutException tick){/* Expire when the host disappears. */}
            }
        }catch(IOException closed){/* close() unblocks accept. */}
        finally{close();}
    }
    @Override public void close(){
        try{server.close();}catch(IOException ignored){}
        workers.shutdownNow();
        synchronized(clients){
            for(Socket s:clients)try{s.close();}catch(IOException ignored){}
        }
    }
    synchronized String host(String data) throws Exception {
        if(!open())throw new IOException();
        touched=now();
        host=new JSONObject(data);
        return envelope(guest,lastGuest);
    }
    private String envelope(JSONObject peer,long seen)throws Exception{
        JSONObject response=new JSONObject();
        response.put("clock",now());
        if(peer!=null){
            response.put("peer",peer);
            response.put("age",Math.max(0,now()-seen));
        }
        return response.toString();
    }
    private synchronized String guest(String key,String data)throws Exception{
        if(!key.matches("[a-f0-9]{32}")||host==null)return null;
        if(!guestKey.isEmpty()&&!guestKey.equals(key))return null;
        JSONObject p=new JSONObject(data);
        // The host alone sets the song, difficulty and common start time.
        JSONObject clean=new JSONObject();
        String name=p.optString("name","访客");
        clean.put("name",name.substring(0,Math.min(16,name.length())));
        for(String k:new String[]{"ready","done","quit"})clean.put(k,p.optBoolean(k,false));
        for(String k:new String[]{"score","combo","acc"})clean.put(k,Math.max(0,Math.min(3000000,p.optInt(k,0))));
        if(guest!=null&&guest.optBoolean("done"))return envelope(host,touched);
        guest=clean;guestKey=key;lastGuest=now();
        return envelope(host,touched);
    }
    private static String line(InputStream in)throws IOException{
        StringBuilder b=new StringBuilder();
        while(b.length()<=2048){
            int v=in.read();
            if(v<0)throw new EOFException();
            if(v=='\n')return b.toString();
            if(v!='\r')b.append((char)v);
        }
        throw new IOException();
    }
    private static void reply(OutputStream out,int status,String mime,byte[] body)throws IOException{
        String h="HTTP/1.1 "+status+(status==200?" OK":" Unavailable")+"\r\nConnection: close\r\n"+
            "Cache-Control: no-store\r\nX-Content-Type-Options: nosniff\r\nReferrer-Policy: no-referrer\r\n"+
            "Content-Security-Policy: default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; media-src 'self' blob:; frame-ancestors 'none'; base-uri 'none'\r\n"+
            "Content-Type: "+mime+"\r\nContent-Length: "+body.length+"\r\n\r\n";
        out.write(h.getBytes(StandardCharsets.US_ASCII));out.write(body);out.flush();
    }
    private void request(Socket socket){
        try(Socket s=socket){
            s.setSoTimeout(3500);
            BufferedInputStream in=new BufferedInputStream(s.getInputStream());
            OutputStream out=s.getOutputStream();
            String[] first=line(in).split(" ");
            if(first.length!=3)return;
            Map<String,String> headers=new HashMap<>();
            for(int i=0;i<48;i++){
                String h=line(in);
                if(h.isEmpty())break;
                int k=h.indexOf(':');
                if(k<1||i==47)return;
                headers.put(h.substring(0,k).toLowerCase(Locale.ROOT),h.substring(k+1).trim());
            }
            if(!address.equals(headers.get("host"))||!first[1].startsWith(path)||
                headers.containsKey("transfer-encoding")||
                (headers.containsKey("origin")&&!headers.get("origin").equals("http://"+address))){
                reply(out,404,"text/plain",new byte[0]);return;
            }
            String name=first[1].substring(path.length());
            if(first[0].equals("POST")&&name.equals("beat")&&headers.containsKey("x-seat")){
                int length=Integer.parseInt(headers.get("content-length"));
                if(length<2||length>1024)return;
                byte[] body=new byte[length];
                new DataInputStream(in).readFully(body);
                String result=guest(headers.get("x-seat"),new String(body,StandardCharsets.UTF_8));
                if(result==null)reply(out,409,"text/plain",new byte[0]);
                else reply(out,200,"application/json",result.getBytes(StandardCharsets.UTF_8));
                return;
            }
            if(name.isEmpty())name="index.html";
            if(!first[0].equals("GET")||!FILES.contains(name)){
                reply(out,404,"text/plain",new byte[0]);return;
            }
            String mime=name.endsWith(".js")?"text/javascript; charset=utf-8":
                name.endsWith(".css")?"text/css":name.endsWith(".html")?"text/html; charset=utf-8":
                name.endsWith(".mp3")?"audio/mpeg":name.endsWith(".wav")?"audio/wav":
                name.endsWith(".png")?"image/png":name.endsWith(".svg")?"image/svg+xml":"image/webp";
            try(InputStream f=files.open(name);ByteArrayOutputStream bytes=new ByteArrayOutputStream()){
                byte[] block=new byte[16384];int n;
                while((n=f.read(block))!=-1)bytes.write(block,0,n);
                reply(out,200,mime,bytes.toByteArray());
            }
        }catch(Exception ignored){/* Invalid or cancelled request. */}
        finally{clients.remove(socket);}
    }
}
