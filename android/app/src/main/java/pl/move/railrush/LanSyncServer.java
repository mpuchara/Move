package pl.move.railrush;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.util.concurrent.*;
import java.util.function.LongSupplier;
/** Local, read-only HTTP receiver. No camera, files or profile APIs. */
final class LanSyncServer implements AutoCloseable {
    interface Assets { InputStream open(String name) throws IOException; }
    private final Assets assets;
    private final LongSupplier clock;
    private final ServerSocket server;
    private final ThreadPoolExecutor pool = new ThreadPoolExecutor(2, 4, 10, TimeUnit.SECONDS, new ArrayBlockingQueue<>(8));
    private final java.util.Set<Socket> clients=java.util.concurrent.ConcurrentHashMap.newKeySet();
    private final String token;
    private volatile Packet packet = new Packet(0, "null");
    private volatile long lastAck = -1;
    private volatile long ackAge = -1;
    private final java.util.ArrayDeque<Long> published = new java.util.ArrayDeque<>();
    private volatile boolean closed;
    private static final class Packet {
        final long at; final String state;
        Packet(long at, String state) { this.at=at; this.state=state; }
    }
    LanSyncServer(InetAddress bind, Assets assets, LongSupplier clock) throws IOException {
        this.assets=assets; this.clock=clock;
        byte[] bytes=new byte[16]; new SecureRandom().nextBytes(bytes);
        StringBuilder t=new StringBuilder(); for(byte b:bytes)t.append(String.format(java.util.Locale.ROOT,"%02x",b&255)); token=t.toString();
        server=new ServerSocket(); server.bind(new InetSocketAddress(bind,0),12);
        Thread accept=new Thread(this::listen,"MOVE-LAN");accept.setDaemon(true);accept.start();
    }
    String url(){return "http://"+server.getInetAddress().getHostAddress()+":"+server.getLocalPort()+"/"+token+"/";}
    boolean connected(){long now=clock.getAsLong();return !closed&&lastAck>=0&&now-lastAck<1200&&now-packet.at<700;}
    long presentationAge(){return connected()?ackAge:-1;}
    synchronized void publish(String json){if(!closed&&json!=null&&json.length()<=65536&&json.startsWith("{")&&json.endsWith("}")){long now=clock.getAsLong();packet=new Packet(now,json);published.addLast(now);while(published.size()>40)published.removeFirst();}}
    private synchronized void acknowledge(String value,long now){try{long at=Long.parseLong(value),age=now-at;if(age>=0&&age<=700&&published.contains(at)&&at>lastPresented){lastPresented=at;lastAck=now;ackAge=ackAge<0?age:Math.round(ackAge*.75+age*.25);}}catch(NumberFormatException ignored){}}
    private long lastPresented=-1;
    private void listen(){while(!closed){try{Socket s=server.accept();clients.add(s);try{pool.execute(()->handle(s));}catch(RejectedExecutionException e){clients.remove(s);s.close();}}catch(IOException e){if(!closed)close();}}}
    private static String line(InputStream in,int max) throws IOException {
        ByteArrayOutputStream out=new ByteArrayOutputStream();int c;
        while((c=in.read())!=-1&&c!='\n'){if(out.size()>=max)throw new IOException("Header limit");if(c!='\r')out.write(c);}
        return c==-1&&out.size()==0?null:out.toString("US-ASCII");
    }
    private void handle(Socket socket){
        try(Socket s=socket){
            s.setSoTimeout(1500);InputStream in=new BufferedInputStream(s.getInputStream());OutputStream out=s.getOutputStream();
            String first=line(in,2048);if(first==null)return;String[] parts=first.split(" ");
            int bytes=0;for(int i=0;i<32;i++){String h=line(in,2048);if(h==null)return;if(h.isEmpty())break;bytes+=h.length();if(bytes>8192||i==31)throw new IOException("Headers too large");}
            String prefix="/"+token+"/";
            if(parts.length!=3||!parts[0].equals("GET")||!parts[1].startsWith(prefix)){reply(out,404,"text/plain",new byte[0]);return;}
            String path=parts[1].substring(prefix.length());
            if(path.equals("state")||path.startsWith("state?ack=")){
                long now=clock.getAsLong();if(path.startsWith("state?ack="))acknowledge(path.substring(10),now);Packet p=packet;
                reply(out,200,"application/json",("{\"server\":"+now+",\"at\":"+p.at+",\"state\":"+p.state+"}").getBytes(StandardCharsets.UTF_8));return;
            }
            if(path.isEmpty())path="receiver.html";
            if(!java.util.Arrays.asList("receiver.html","receiver.mjs","renderer.mjs","sync.mjs","engine.mjs").contains(path)){reply(out,404,"text/plain",new byte[0]);return;}
            try(InputStream asset=assets.open(path);ByteArrayOutputStream buf=new ByteArrayOutputStream()){byte[] b=new byte[4096];int n;while((n=asset.read(b))!=-1){buf.write(b,0,n);if(buf.size()>262144)throw new IOException("Asset limit");}reply(out,200,path.endsWith(".html")?"text/html; charset=utf-8":"application/javascript; charset=utf-8",buf.toByteArray());}
        }catch(IOException ignored){}finally{clients.remove(socket);}
    }
    private static void reply(OutputStream out,int code,String mime,byte[] body)throws IOException{
        String head="HTTP/1.1 "+code+(code==200?" OK":" Not Found")+"\r\nContent-Type: "+mime+"\r\nContent-Length: "+body.length+"\r\nCache-Control: no-store\r\nConnection: close\r\nReferrer-Policy: no-referrer\r\nX-Content-Type-Options: nosniff\r\nContent-Security-Policy: default-src 'self'; script-src 'self'; style-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'\r\n\r\n";
        out.write(head.getBytes(StandardCharsets.US_ASCII));out.write(body);out.flush();
    }
    public void close(){closed=true;try{server.close();}catch(IOException ignored){}for(Socket s:clients)try{s.close();}catch(IOException ignored){}pool.shutdownNow();}
}
