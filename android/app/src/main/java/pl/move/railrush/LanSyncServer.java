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
    private final SecureRandom random=new SecureRandom();
    private volatile String token="";
    private Pair pending;
    private String approvedPair="";
    private static final long PAIR_TTL=90000;
    private static final class Pair {final String id,code;final InetAddress peer;final long expires;Pair(String id,String code,InetAddress peer,long expires){this.id=id;this.code=code;this.peer=peer;this.expires=expires;}}
    private volatile Packet packet = new Packet(0, "null");
    private volatile Packet image = new Packet(0, "");
    private volatile long lastImageRequest=-1;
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
        // A fixed short port is easier to enter on a TV. Use an ephemeral port if occupied.
        ServerSocket candidate=new ServerSocket();
        try{candidate.setReuseAddress(true);candidate.bind(new InetSocketAddress(bind,8080),12);}catch(BindException e){candidate.close();candidate=new ServerSocket();candidate.bind(new InetSocketAddress(bind,0),12);}
        server=candidate;
        Thread accept=new Thread(this::listen,"MOVE-LAN");accept.setDaemon(true);accept.start();
    }
    String url(){return "http://"+server.getInetAddress().getHostAddress()+":"+server.getLocalPort();}
    private String secret(){byte[] bytes=new byte[16];random.nextBytes(bytes);StringBuilder out=new StringBuilder();for(byte b:bytes)out.append(String.format(java.util.Locale.ROOT,"%02x",b&255));return out.toString();}
    private synchronized Pair currentPair(){if(pending!=null&&clock.getAsLong()>=pending.expires)pending=null;return pending;}
    synchronized String pendingCode(){Pair p=currentPair();return p==null?"":p.code;}
    synchronized boolean approve(String code){Pair p=currentPair();if(closed||p==null||!p.code.equals(code))return false;token=secret();approvedPair=p.id;approvedPeer=p.peer;pending=null;lastAck=-1;ackAge=-1;lastPresented=-1;lastImageRequest=-1;image=new Packet(0, "");return true;}
    private InetAddress approvedPeer;
    private synchronized void pairing(String path,InetAddress peer,OutputStream out)throws IOException{
        if(path.equals("/")){
            Pair p=currentPair();
            if(p!=null&&!p.peer.equals(peer)){reply(out,409,"text/plain; charset=utf-8","Inne urządzenie oczekuje na parowanie. Spróbuj za chwilę.".getBytes(StandardCharsets.UTF_8));return;}
            if(p==null){p=new Pair(secret(),String.format(java.util.Locale.ROOT,"%04d",random.nextInt(10000)),peer,clock.getAsLong()+PAIR_TTL);pending=p;}
            redirect(out,"/pair/"+p.id);return;
        }
        String id=path.substring("/pair/".length());
        if(!approvedPair.isEmpty()&&approvedPair.equals(id)&&peer.equals(approvedPeer)){redirect(out,"/"+token+"/");return;}
        Pair p=currentPair();
        if(p==null||!p.id.equals(id)||!p.peer.equals(peer)){reply(out,404,"text/html; charset=utf-8","Parowanie wygasło. <a href='/'>Spróbuj ponownie</a>.".getBytes(StandardCharsets.UTF_8));return;}
        String html="<!doctype html><html lang='pl'><meta charset='utf-8'><meta name='viewport' content='width=device-width,initial-scale=1'><meta http-equiv='refresh' content='1'><title>MOVE Sync</title><body style='background:#10263e;color:white;font:24px system-ui;text-align:center;padding:8vw'><h1>MOVE Sync</h1><p>Sprawdź, czy telefon pokazuje ten sam kod:</p><div style='font-size:clamp(48px,12vw,120px);font-weight:bold;letter-spacing:.18em;color:#49e2b9'>"+p.code+"</div><p>Potwierdź połączenie na telefonie. Nie wpisuj kodu na TV.</p></body></html>";
        reply(out,200,"text/html; charset=utf-8",html.getBytes(StandardCharsets.UTF_8));
    }
    private static void redirect(OutputStream out,String location)throws IOException{out.write(("HTTP/1.1 302 Found\r\nLocation: "+location+"\r\nCache-Control: no-store\r\nReferrer-Policy: no-referrer\r\nContent-Length: 0\r\nConnection: close\r\n\r\n").getBytes(StandardCharsets.US_ASCII));out.flush();}
    boolean connected(){long now=clock.getAsLong();return !closed&&lastAck>=0&&now-lastAck<1200&&now-packet.at<700;}
    long presentationAge(){return connected()?ackAge:-1;}
    synchronized void publish(String json){if(!closed&&json!=null&&json.length()<=65536&&json.startsWith("{")&&json.endsWith("}")){long now=clock.getAsLong();packet=new Packet(now,json);published.addLast(now);while(published.size()>80)published.removeFirst();}}
    boolean imageRequested(){return !closed&&lastImageRequest>=0&&clock.getAsLong()-lastImageRequest<2000;}
    synchronized void publishImage(String jpeg){if(!closed&&imageRequested()&&jpeg!=null&&jpeg.length()<500000&&jpeg.startsWith("data:image/jpeg;base64,")&&validBase64(jpeg)){long now=clock.getAsLong();image=new Packet(now,jpeg);published.addLast(now);while(published.size()>80)published.removeFirst();}}
    private static boolean validBase64(String s){if(s.length()<=23)return false;for(int i=23;i<s.length();i++){char c=s.charAt(i);if(!(c>='A'&&c<='Z'||c>='a'&&c<='z'||c>='0'&&c<='9'||c=='+'||c=='/'||c=='='))return false;}return true;}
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
            if(parts.length!=3||!parts[0].equals("GET")){reply(out,404,"text/plain",new byte[0]);return;}
            String request=parts[1];
            if(request.equals("/")||request.startsWith("/pair/")){pairing(request,s.getInetAddress(),out);return;}
            String session=token,prefix="/"+session+"/";
            if(session.isEmpty()||!request.startsWith(prefix)){reply(out,404,"text/plain",new byte[0]);return;}
            String path=request.substring(prefix.length());
            if(path.equals("state")||path.startsWith("state?ack=")){
                long now=clock.getAsLong();if(path.startsWith("state?ack="))acknowledge(path.substring(10),now);Packet p=packet;
                reply(out,200,"application/json",("{\"server\":"+now+",\"at\":"+p.at+",\"state\":"+p.state+"}").getBytes(StandardCharsets.UTF_8));return;
            }
            if(path.equals("image")||path.startsWith("image?ack=")){
                long now=clock.getAsLong();lastImageRequest=now;
                if(path.startsWith("image?ack="))acknowledge(path.substring(10),now);
                Packet frame=image,p=packet;if(path.equals("image?ack="+frame.at)){reply(out,204,"application/json",new byte[0]);return;}String jpeg=now-frame.at<1000?frame.state:"";
                reply(out,200,"application/json",("{\"at\":"+frame.at+",\"jpeg\":\""+jpeg+"\",\"state\":"+p.state+"}").getBytes(StandardCharsets.UTF_8));return;
            }
            if(path.isEmpty())path="receiver-legacy.html";
            if(!java.util.Arrays.asList("receiver-legacy.html","receiver-legacy.js","receiver.html","receiver.bundle.js","receiver.mjs","renderer.mjs","sync.mjs","engine.mjs").contains(path)){reply(out,404,"text/plain",new byte[0]);return;}
            try(InputStream asset=assets.open(path);ByteArrayOutputStream buf=new ByteArrayOutputStream()){byte[] b=new byte[4096];int n;while((n=asset.read(b))!=-1){buf.write(b,0,n);if(buf.size()>262144)throw new IOException("Asset limit");}reply(out,200,path.endsWith(".html")?"text/html; charset=utf-8":"application/javascript; charset=utf-8",buf.toByteArray());}
        }catch(IOException ignored){}finally{clients.remove(socket);}
    }
    private static void reply(OutputStream out,int code,String mime,byte[] body)throws IOException{
        String head="HTTP/1.1 "+code+(code==200?" OK":code==204?" No Content":code==409?" Conflict":" Not Found")+"\r\nContent-Type: "+mime+"\r\nContent-Length: "+body.length+"\r\nCache-Control: no-store\r\nConnection: close\r\nReferrer-Policy: no-referrer\r\nX-Content-Type-Options: nosniff\r\nContent-Security-Policy: default-src 'self'; img-src 'self' data:; script-src 'self'; style-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'\r\n\r\n";
        out.write(head.getBytes(StandardCharsets.US_ASCII));out.write(body);out.flush();
    }
    public void close(){closed=true;try{server.close();}catch(IOException ignored){}for(Socket s:clients)try{s.close();}catch(IOException ignored){}pool.shutdownNow();}
}
