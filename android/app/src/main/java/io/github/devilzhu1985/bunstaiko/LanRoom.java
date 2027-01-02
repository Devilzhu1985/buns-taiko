package io.github.devilzhu1985.bunstaiko;

import java.io.*;
import java.net.*;
import java.util.*;
import java.util.concurrent.*;
import org.json.JSONObject;

/** One private Wi-Fi room. The QR describes a seat, never a web page.
 * Length-prefixed game messages only; no files, discovery, DNS or relay. */
final class LanRoom implements Closeable {
    private final String ticket=UUID.randomUUID().toString().replace("-","");
    private final ServerSocket server;
    private final ThreadPoolExecutor workers=new ThreadPoolExecutor(2,2,10,TimeUnit.SECONDS,new ArrayBlockingQueue<>(4));
    private final Set<Socket> clients=Collections.synchronizedSet(new HashSet<>());
    private volatile long touched=now();
    private String guestKey="";
    private JSONObject host,guest;
    private long lastGuest;
    private static long now(){return System.nanoTime()/1000000L;}
    static List<InetAddress> networks() throws IOException {
        List<InetAddress> list=new ArrayList<>();
        for(NetworkInterface net:Collections.list(NetworkInterface.getNetworkInterfaces())){
            String name=net.getName().toLowerCase(Locale.ROOT);
            if(!name.matches("(wlan|ap|swlan|wifi|softap|eth|bridge|br|wi-fi|hotspot).*")||
               !net.isUp()||net.isLoopback())continue;
            for(InetAddress ip:Collections.list(net.getInetAddresses())){
                if(ip instanceof Inet4Address && ip.isSiteLocalAddress()&&!list.contains(ip))list.add(ip);
            }
        }
        return list;
    }
    LanRoom(InetAddress ip)throws IOException{
        if(!(ip instanceof Inet4Address)||!ip.isSiteLocalAddress())throw new IOException();
        server=new ServerSocket(0,6,ip);
        server.setSoTimeout(1400);
        new Thread(this::accept,"Taiko-Room").start();
    }
    String code(){return "BT24:L:"+server.getInetAddress().getHostAddress()+":"+server.getLocalPort()+":"+ticket;}
    private void accept(){
        try{
            while(!server.isClosed()&&now()-touched<20000){
                try{
                    Socket s=server.accept();
                    if(!s.getInetAddress().isSiteLocalAddress()){s.close();continue;}
                    clients.add(s);
                    try{workers.execute(()->request(s));}
                    catch(RejectedExecutionException busy){clients.remove(s);s.close();}
                }catch(SocketTimeoutException tick){/* Check idle deadline. */}
            }
        }catch(IOException closed){/* Shutdown unblocks accept. */}
        finally{close();}
    }
    @Override public void close(){
        try{server.close();}catch(IOException ignored){}
        workers.shutdownNow();
        synchronized(clients){for(Socket s:clients)try{s.close();}catch(IOException ignored){}}
    }
    synchronized String host(String data)throws Exception{
        if(server.isClosed())throw new IOException();
        touched=now();
        host=new JSONObject(data);
        return envelope(guest,lastGuest);
    }
    private String envelope(JSONObject peer,long seen)throws Exception{
        JSONObject response=new JSONObject().put("clock",now());
        if(peer!=null)response.put("peer",peer).put("age",Math.max(0,now()-seen));
        return response.toString();
    }
    private synchronized String join(String key,JSONObject p)throws Exception{
        if(!key.matches("[a-f0-9]{32}")||host==null)throw new IOException();
        if(!guestKey.isEmpty()&&!guestKey.equals(key))return "{\"busy\":true}";
        JSONObject clean=new JSONObject();
        String name=p.optString("name","访客");
        clean.put("name",name.substring(0,Math.min(16,name.length())));
        for(String k:new String[]{"ready","done","quit"})clean.put(k,p.optBoolean(k,false));
        for(String k:new String[]{"score","combo","acc","played"})clean.put(k,Math.max(0,Math.min(3000000,p.optInt(k,0))));
        if(guest==null||!guest.optBoolean("done")){
            guest=clean;guestKey=key;lastGuest=now();
        }
        return envelope(host,touched);
    }
    private static String read(DataInputStream in)throws IOException{
        int length=in.readUnsignedShort();
        if(length>2048||length<2)throw new IOException();
        byte[] data=new byte[length];in.readFully(data);
        return new String(data,java.nio.charset.StandardCharsets.UTF_8);
    }
    private static void write(Socket s,String message)throws IOException{
        byte[] data=message.getBytes(java.nio.charset.StandardCharsets.UTF_8);
        if(data.length>2048)throw new IOException();
        DataOutputStream out=new DataOutputStream(new BufferedOutputStream(s.getOutputStream()));
        out.writeShort(data.length);out.write(data);out.flush();
    }
    private void request(Socket socket){
        try(Socket s=socket){
            s.setSoTimeout(1600);
            JSONObject msg=new JSONObject(read(new DataInputStream(s.getInputStream())));
            if(!ticket.equals(msg.optString("ticket")))return;
            write(s,join(msg.getString("key"),msg.getJSONObject("state")));
        }catch(Exception ignored){/* Disconnected or invalid seat. */}
        finally{clients.remove(socket);}
    }
    static final class Partner implements Closeable{
        private final InetSocketAddress endpoint;
        private final String ticket,key=UUID.randomUUID().toString().replace("-","");
        private volatile Socket active;
        private volatile boolean closed;
        Partner(String code)throws IOException{
            if(!code.matches("BT24:L:[0-9]{1,3}(\\.[0-9]{1,3}){3}:[1-9][0-9]{3,4}:[a-f0-9]{32}"))throw new IOException();
            String[] fields=code.split(":"),parts=fields[2].split("\\.");
            byte[] addr=new byte[4];
            for(int i=0;i<4;i++){
                int value=Integer.parseInt(parts[i]);
                if(value>255)throw new IOException();
                addr[i]=(byte)value;
            }
            InetAddress ip=InetAddress.getByAddress(addr);
            int port=Integer.parseInt(fields[3]);
            if(!ip.isSiteLocalAddress()||port<1024||port>65535)throw new IOException();
            endpoint=new InetSocketAddress(ip,port);ticket=fields[4];
        }
        String sync(String state)throws Exception{
            try(Socket s=new Socket()){
                active=s;
                if(closed)throw new IOException();
                s.connect(endpoint,1200);s.setSoTimeout(1300);
                write(s,new JSONObject().put("ticket",ticket).put("key",key).put("state",new JSONObject(state)).toString());
                return new JSONObject(read(new DataInputStream(s.getInputStream()))).toString();
            }finally{active=null;}
        }
        public void close(){
            closed=true;
            Socket s=active;
            if(s!=null)try{s.close();}catch(IOException ignored){}
        }
    }
}
