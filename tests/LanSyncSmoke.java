package pl.move.railrush;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.atomic.AtomicLong;
public final class LanSyncSmoke {
 static void check(boolean v,String m){if(!v)throw new AssertionError(m);}
 static HttpURLConnection request(String url,String method)throws Exception{HttpURLConnection c=(HttpURLConnection)new URL(url).openConnection();c.setRequestMethod(method);c.setConnectTimeout(1500);c.setReadTimeout(1500);return c;}
 static String read(HttpURLConnection c)throws Exception{try(InputStream in=c.getInputStream()){return new String(in.readAllBytes(),StandardCharsets.UTF_8);}finally{c.disconnect();}}
 public static void main(String[] args)throws Exception{
  AtomicLong clock=new AtomicLong(1000);
  LanSyncServer server=new LanSyncServer(InetAddress.getByName("127.0.0.1"),name->new ByteArrayInputStream(name.getBytes(StandardCharsets.UTF_8)),clock::get);
  String url=server.url(),wrong=url.replaceFirst("/[0-9a-f]{32}/","/bad/");
  try{
   check(!server.connected(),"initial not connected");
   check(read(request(url,"GET")).equals("receiver.html"),"receiver served");
   check(read(request(url+"renderer.mjs","GET")).equals("renderer.mjs"),"renderer served");
   check(request(url+"app.mjs","GET").getResponseCode()==404,"private asset not served");
   check(request(wrong+"state","GET").getResponseCode()==404,"wrong token rejected");
   check(request(url+"state","POST").getResponseCode()==404,"write rejected");
   check(!server.connected(),"invalid polls not connected");
   server.publish("{\"v\":1,\"seq\":9}");
   clock.set(1020);String packet=read(request(url+"state","GET"));
   check(packet.equals("{\"server\":1020,\"at\":1000,\"state\":{\"v\":1,\"seq\":9}}"),"timestamped state");
   check(!server.connected(),"poll alone is not rendering");read(request(url+"state?ack=999","GET"));check(!server.connected(),"unknown ack rejected");read(request(url+"state?ack=1000","GET"));check(server.connected()&&server.presentationAge()==20,"render acknowledgement recognized");clock.set(1600);server.publish("{\"v\":1,\"seq\":10}");read(request(url+"state?ack=1000","GET"));clock.set(2230);check(!server.connected(),"duplicate ack cannot keep alive");read(request(url+"state?ack=1600","GET"));check(server.connected(),"new fresh ack recognized");clock.set(3000);check(!server.connected(),"stale source rejected");
   server.publish("x".repeat(70000));check(read(request(url+"state","GET")).contains("\"seq\":10"),"oversize rejected");
  }finally{server.close();}
  check(!server.connected(),"closed connection");try{request(url,"GET").getResponseCode();throw new AssertionError("server still open");}catch(IOException expected){}
  System.out.println("LAN server integration passed");
 }
}
