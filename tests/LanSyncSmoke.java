package pl.move.railrush;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.atomic.AtomicLong;
public final class LanSyncSmoke {
 static void check(boolean v,String m){if(!v)throw new AssertionError(m);}
 static HttpURLConnection request(String url,String method)throws Exception{HttpURLConnection c=(HttpURLConnection)new URL(url).openConnection();c.setInstanceFollowRedirects(false);c.setRequestMethod(method);c.setConnectTimeout(1500);c.setReadTimeout(1500);return c;}
 static String read(HttpURLConnection c)throws Exception{try(InputStream in=c.getInputStream()){return new String(in.readAllBytes(),StandardCharsets.UTF_8);}finally{c.disconnect();}}
 public static void main(String[] args)throws Exception{
  AtomicLong clock=new AtomicLong(1000);
  LanSyncServer server=new LanSyncServer(InetAddress.getByName("127.0.0.1"),name->new ByteArrayInputStream(name.getBytes(StandardCharsets.UTF_8)),clock::get);
  String root=server.url(),url;
  try{
   check(!server.connected(),"initial not connected");
   check(root.matches("http://127\\.0\\.0\\.1:[0-9]+"),"short address contains no token");
   check(request(root+"/state","GET").getResponseCode()==404,"unpaired state denied");
   HttpURLConnection pair=request(root+"/","GET");check(pair.getResponseCode()==302,"root starts pairing");String pairing=pair.getHeaderField("Location");pair.disconnect();
   String code=server.pendingCode();check(code.matches("[0-9]{4}"),"four digit comparison code");check(read(request(root+pairing,"GET")).contains(code),"TV displays code");
   check(!server.approve("invalid"),"incorrect confirmation denied");check(server.approve(code),"phone approval");check(server.pendingCode().isEmpty(),"approval consumes request");
   HttpURLConnection approved=request(root+pairing,"GET");check(approved.getResponseCode()==302,"TV auto redirects after approval");url=root+approved.getHeaderField("Location");approved.disconnect();String wrong=root+"/bad/";
   check(read(request(url,"GET")).equals("receiver-legacy.html"),"compatibility receiver served by default");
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
   clock.set(3100);server.publish("{\"v\":1,\"seq\":11}");check(!server.imageRequested(),"image not requested before poll");read(request(url+"image","GET"));check(server.imageRequested(),"compatibility request activates image capture");server.publishImage("data:image/jpeg;base64,AAAA");clock.set(3120);check(read(request(url+"image","GET")).contains("data:image/jpeg;base64,AAAA"),"game image served");check(request(url+"image?ack=3100","GET").getResponseCode()==204,"duplicate JPEG suppressed");check(server.connected(),"image rendered acknowledgement");check(request(wrong+"image","GET").getResponseCode()==404,"image requires paired token");
   HttpURLConnection retry=request(root+"/","GET");check(retry.getResponseCode()==302,"new pairing");String expired=retry.getHeaderField("Location");retry.disconnect();clock.addAndGet(90001);check(server.pendingCode().isEmpty()&&request(root+expired,"GET").getResponseCode()==404,"pairing expires");
   HttpURLConnection again=request(root+"/","GET");check(again.getResponseCode()==302,"new request after expiry");String path=again.getHeaderField("Location");again.disconnect();check(server.approve(server.pendingCode()),"re-pair approved");check(request(url+"state","GET").getResponseCode()==404,"old session revoked");check(request(root+path,"GET").getResponseCode()==302,"new session ready");
  }finally{server.close();}
  check(!server.connected(),"closed connection");try{request(root,"GET").getResponseCode();throw new AssertionError("server still open");}catch(IOException expected){}
  System.out.println("LAN server integration passed");
 }
}
