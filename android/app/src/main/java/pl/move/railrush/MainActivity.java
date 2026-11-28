package pl.move.railrush;

import android.Manifest;
import android.app.Activity;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.view.WindowManager;
import android.webkit.PermissionRequest;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import androidx.webkit.WebViewAssetLoader;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.Arrays;

public final class MainActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private static final String START = "https://" + HOST + "/assets/index.html";
    private static final int CAMERA_REQUEST = 41, MOTION_PERMISSION = 44;
    private final java.util.concurrent.ExecutorService motionWriter=java.util.concurrent.Executors.newSingleThreadExecutor();
    private String motionSession=""; private Uri motionUri; private java.io.File motionFile; private long motionWritten=0;
    private static final int BACKUP_SAVE=42, BACKUP_OPEN=43, BACKUP_LIMIT=512*1024;
    private String pendingBackup; private boolean backupPicker;
    private WebView web;
    private PermissionRequest pendingCamera;
    private boolean cameraDialog;
    private LanSyncServer lan;
    private synchronized void stopLan(){if(lan!=null){lan.close();lan=null;}}
    private final class SyncBridge {
        @android.webkit.JavascriptInterface public String start(){synchronized(MainActivity.this){stopLan();try{
            java.net.InetAddress address=null;
            java.util.Enumeration<java.net.NetworkInterface> interfaces=java.net.NetworkInterface.getNetworkInterfaces();
            while(interfaces.hasMoreElements()){java.net.NetworkInterface ni=interfaces.nextElement();if(!ni.isUp()||ni.isLoopback()||!(ni.getName().startsWith("wlan")||ni.getName().startsWith("eth")))continue;
                java.util.Enumeration<java.net.InetAddress> addresses=ni.getInetAddresses();while(addresses.hasMoreElements()){java.net.InetAddress a=addresses.nextElement();if(a instanceof java.net.Inet4Address&&a.isSiteLocalAddress()){address=a;break;}}if(address!=null)break;}
            if(address==null)return "";lan=new LanSyncServer(address,name->getAssets().open(name),android.os.SystemClock::elapsedRealtime);return lan.url();
        }catch(Exception e){stopLan();return "";}}}
        @android.webkit.JavascriptInterface public void stop(){stopLan();}
        @android.webkit.JavascriptInterface public boolean connected(){synchronized(MainActivity.this){return lan!=null&&lan.connected();}}
        @android.webkit.JavascriptInterface public String pendingCode(){synchronized(MainActivity.this){return lan==null?"":lan.pendingCode();}}
        @android.webkit.JavascriptInterface public boolean approve(String code){synchronized(MainActivity.this){return lan!=null&&lan.approve(code);}}
        @android.webkit.JavascriptInterface public long presentationAge(){synchronized(MainActivity.this){return lan==null?-1:lan.presentationAge();}}
        @android.webkit.JavascriptInterface public boolean imageRequested(){synchronized(MainActivity.this){return lan!=null&&lan.imageRequested();}}
        @android.webkit.JavascriptInterface public void publishImage(String jpeg){synchronized(MainActivity.this){if(lan!=null)lan.publishImage(jpeg);}}
        @android.webkit.JavascriptInterface public void publish(String json){synchronized(MainActivity.this){if(lan!=null)lan.publish(json);}}
    }

    private void backupEvent(String name,String value){
        if(web!=null)web.evaluateJavascript("window.dispatchEvent(new CustomEvent("+org.json.JSONObject.quote(name)+",{detail:"+org.json.JSONObject.quote(value)+"}))",null);
    }
    // Each session is a single UTF-8 JSON Lines file in public Downloads. All writes are serialized off the UI thread.
    private void motionStatus(String session,long end,boolean ok,String message){
        org.json.JSONObject value=new org.json.JSONObject();
        try{value.put("session",session);value.put("end",end);value.put("ok",ok);value.put("message",message);}catch(org.json.JSONException ignored){}
        runOnUiThread(()->backupEvent("move-motion-status",value.toString()));
    }
    private void appendMotionFile(String session,String json,long end){
        try{
            if(!session.matches("[A-Za-z0-9-]{15,80}")||json==null||json.getBytes(java.nio.charset.StandardCharsets.UTF_8).length>BACKUP_LIMIT)throw new IOException("Invalid trace");
            org.json.JSONObject batch=new org.json.JSONObject(json);
            if(!"move-motion-trace".equals(batch.optString("format")))throw new IOException("Invalid format");
            org.json.JSONArray frames=batch.getJSONArray("frames");
            if(frames.length()==0||frames.length()>720||frames.getJSONObject(frames.length()-1).getLong("seq")!=end)throw new IOException("Invalid batch");
            boolean fresh=!session.equals(motionSession);
            String name="MOVE-motion-"+session+".txt";
            if(fresh){
                motionSession="";motionUri=null;motionFile=null;motionWritten=0;
                if(android.os.Build.VERSION.SDK_INT>=29){
                    android.content.ContentValues values=new android.content.ContentValues();
                    values.put(android.provider.MediaStore.MediaColumns.DISPLAY_NAME,name);
                    values.put(android.provider.MediaStore.MediaColumns.MIME_TYPE,"text/plain");
                    values.put(android.provider.MediaStore.MediaColumns.IS_PENDING,1);
                    values.put(android.provider.MediaStore.MediaColumns.RELATIVE_PATH,android.os.Environment.DIRECTORY_DOWNLOADS);
                    motionUri=getContentResolver().insert(android.provider.MediaStore.Downloads.EXTERNAL_CONTENT_URI,values);
                    if(motionUri==null)throw new IOException("Cannot create download");
                }else{
                    if(checkSelfPermission(Manifest.permission.WRITE_EXTERNAL_STORAGE)!=PackageManager.PERMISSION_GRANTED)throw new IOException("Storage permission missing");
                    java.io.File dir=android.os.Environment.getExternalStoragePublicDirectory(android.os.Environment.DIRECTORY_DOWNLOADS);
                    if(!dir.isDirectory()&&!dir.mkdirs())throw new IOException("Downloads unavailable");
                    motionFile=new java.io.File(dir,name);
                    if(!motionFile.createNewFile())throw new IOException("File already exists");
                }
                motionSession=session;
            }
            // One line per complete batch. Sequence IDs allow deduplication if an I/O retry occurs.
            if(end>motionWritten){
                byte[] bytes=(batch.toString()+"\n").getBytes(java.nio.charset.StandardCharsets.UTF_8);
                try(java.io.OutputStream out=motionUri!=null?getContentResolver().openOutputStream(motionUri,"wa"):new java.io.FileOutputStream(motionFile,true)){
                    if(out==null)throw new IOException("No output");out.write(bytes);out.flush();
                }
                if(motionUri!=null){android.content.ContentValues published=new android.content.ContentValues();published.put(android.provider.MediaStore.MediaColumns.IS_PENDING,0);getContentResolver().update(motionUri,published,null,null);}
                motionWritten=end;
                if(motionFile!=null)android.media.MediaScannerConnection.scanFile(MainActivity.this,new String[]{motionFile.getAbsolutePath()},null,null);
            }
            motionStatus(session,end,true,"Pobrane/"+name);
        }catch(Exception e){motionStatus(session,end,false,"Błąd zapisu do Pobranych: "+e.getClass().getSimpleName()+": "+String.valueOf(e.getMessage()));}
    }
    private final class BackupBridge {
        @android.webkit.JavascriptInterface public boolean motionReady(){return android.os.Build.VERSION.SDK_INT>=29||checkSelfPermission(Manifest.permission.WRITE_EXTERNAL_STORAGE)==PackageManager.PERMISSION_GRANTED;}
        @android.webkit.JavascriptInterface public void requestMotionPermission(){if(android.os.Build.VERSION.SDK_INT<29)runOnUiThread(()->requestPermissions(new String[]{Manifest.permission.WRITE_EXTERNAL_STORAGE},MOTION_PERMISSION));}
        @android.webkit.JavascriptInterface public void appendMotion(String session,String data,long end){if(session==null||data==null||data.length()>BACKUP_LIMIT||end<1)return;try{motionWriter.execute(()->appendMotionFile(session,data,end));}catch(java.util.concurrent.RejectedExecutionException ignored){}}

        @android.webkit.JavascriptInterface public void save(String data){saveJson(data,"MOVE-profile.json");}
        @android.webkit.JavascriptInterface public void saveMotion(String data){saveJson(data,"MOVE-motion-trace.json");}
        private void saveJson(String data,String title){runOnUiThread(()->{
            if(backupPicker||data==null||data.getBytes(java.nio.charset.StandardCharsets.UTF_8).length>BACKUP_LIMIT){backupEvent("move-backup-status","Nieprawidłowa kopia lub otwarte okno plików.");return;}
            pendingBackup=data;backupPicker=true;try{
                android.content.Intent i=new android.content.Intent(android.content.Intent.ACTION_CREATE_DOCUMENT);
                i.addCategory(android.content.Intent.CATEGORY_OPENABLE);i.setType("application/json");i.putExtra(android.content.Intent.EXTRA_TITLE,title);
                startActivityForResult(i,BACKUP_SAVE);
            }catch(Exception e){pendingBackup=null;backupPicker=false;backupEvent("move-backup-status","Nie można otworzyć wyboru miejsca zapisu.");}
        });}
        @android.webkit.JavascriptInterface public void open(){runOnUiThread(()->{
            if(backupPicker)return;backupPicker=true;try{
                android.content.Intent i=new android.content.Intent(android.content.Intent.ACTION_OPEN_DOCUMENT);
                i.addCategory(android.content.Intent.CATEGORY_OPENABLE);i.setType("*/*");startActivityForResult(i,BACKUP_OPEN);
            }catch(Exception e){backupPicker=false;backupEvent("move-backup-status","Nie można otworzyć wyboru pliku.");}
        });}
    }
    @Override protected void onActivityResult(int request,int result,android.content.Intent data){
        super.onActivityResult(request,result,data);
        if(request!=BACKUP_SAVE&&request!=BACKUP_OPEN)return;
        backupPicker=false;String snapshot=pendingBackup;pendingBackup=null;
        if(result!=RESULT_OK||data==null||data.getData()==null){backupEvent("move-backup-status","Operacja anulowana.");return;}
        Uri uri=data.getData();
        try{
            if(request==BACKUP_SAVE){
                if(snapshot==null)throw new IOException("Missing snapshot");
                try(java.io.OutputStream out=getContentResolver().openOutputStream(uri,"wt")){if(out==null)throw new IOException("No output");out.write(snapshot.getBytes(java.nio.charset.StandardCharsets.UTF_8));}
                backupEvent("move-backup-status","Kopia została zapisana.");
            }else{
                try(java.io.InputStream in=getContentResolver().openInputStream(uri);java.io.ByteArrayOutputStream buf=new java.io.ByteArrayOutputStream()){
                    if(in==null)throw new IOException("No input");byte[] bytes=new byte[4096];int n;while((n=in.read(bytes))!=-1){if(buf.size()+n>BACKUP_LIMIT)throw new IOException("Too large");buf.write(bytes,0,n);}
                    String json=java.nio.charset.StandardCharsets.UTF_8.newDecoder().decode(java.nio.ByteBuffer.wrap(buf.toByteArray())).toString();
                    backupEvent("move-backup-data",json);
                }
            }
        }catch(Exception e){backupEvent("move-backup-status","Nie udało się odczytać lub zapisać kopii. Sprawdź plik i jego rozmiar.");}
        immersive();
    }

    private static boolean trusted(Uri uri) {
        return "https".equals(uri.getScheme()) && HOST.equals(uri.getHost())
                && (uri.getPort() == -1 || uri.getPort() == 443);
    }

    private WebResourceResponse localAsset(String path) {
        if (path == null || path.contains("..") || path.contains("\\") || path.startsWith("/"))
            return blocked(403, "Forbidden");
        String mime = path.endsWith(".mjs") || path.endsWith(".js") ? "application/javascript"
                : path.endsWith(".wasm") ? "application/wasm"
                : path.endsWith(".html") ? "text/html"
                : path.endsWith(".json") ? "application/json"
                : path.endsWith(".txt") ? "text/plain" : "application/octet-stream";
        String encoding = mime.startsWith("text/") || mime.equals("application/javascript")
                || mime.equals("application/json") ? "UTF-8" : null;
        try {
            return new WebResourceResponse(mime, encoding, getAssets().open(path));
        } catch (IOException e) {
            return blocked(404, "Not Found");
        }
    }

    private static WebResourceResponse blocked(int status, String reason) {
        return new WebResourceResponse("text/plain", "UTF-8", status, reason,
                java.util.Collections.emptyMap(),
                new ByteArrayInputStream(new byte[0]));
    }

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        immersive();
        WebViewAssetLoader loader = new WebViewAssetLoader.Builder()
                .addPathHandler("/assets/", this::localAsset).build();
        web = new WebView(this);
        web.setBackgroundColor(0xff10263e);
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);
        web.getSettings().setAllowFileAccess(false);
        web.getSettings().setAllowContentAccess(false);
        web.getSettings().setMixedContentMode(android.webkit.WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        web.getSettings().setMediaPlaybackRequiresUserGesture(true);
        web.addJavascriptInterface(new SyncBridge(), "MoveSync");
        web.addJavascriptInterface(new BackupBridge(), "MoveBackup");
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                return !trusted(uri) || !"/assets/index.html".equals(uri.getPath());
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                if (!trusted(request.getUrl())) return blocked(403, "Forbidden");
                WebResourceResponse response = loader.shouldInterceptRequest(request.getUrl());
                return response != null ? response : blocked(404, "Not Found");
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public void onPermissionRequest(PermissionRequest request) {
                runOnUiThread(() -> {
                    if (!trusted(request.getOrigin()) ||
                            !Arrays.asList(request.getResources()).contains(PermissionRequest.RESOURCE_VIDEO_CAPTURE)) {
                        request.deny();
                        return;
                    }
                    if (checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) {
                        request.grant(new String[]{PermissionRequest.RESOURCE_VIDEO_CAPTURE});
                    } else if (pendingCamera == null && !cameraDialog) {
                        pendingCamera = request;
                        cameraDialog = true;
                        requestPermissions(new String[]{Manifest.permission.CAMERA}, CAMERA_REQUEST);
                    } else request.deny();
                });
            }
            @Override public void onPermissionRequestCanceled(PermissionRequest request) {
                runOnUiThread(() -> { if (pendingCamera == request) pendingCamera = null; });
            }
        });
        setContentView(web);
        web.loadUrl(START);
    }

    @Override public void onRequestPermissionsResult(int code, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(code, permissions, results);
        if (code == MOTION_PERMISSION) { immersive(); return; }
        if (code != CAMERA_REQUEST) return;
        cameraDialog = false;
        PermissionRequest request = pendingCamera;
        pendingCamera = null;
        if (request == null) return;
        if (results.length > 0 && results[0] == PackageManager.PERMISSION_GRANTED)
            request.grant(new String[]{PermissionRequest.RESOURCE_VIDEO_CAPTURE});
        else request.deny();
        immersive();
    }

    private void immersive() {
        getWindow().getDecorView().setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN
                | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
    }

    @Override public void onWindowFocusChanged(boolean focused) {
        super.onWindowFocusChanged(focused);
        if (focused) immersive();
    }

    @Override protected void onPause() {
        if (web != null && !cameraDialog) {
            stopLan();
            web.evaluateJavascript("window.dispatchEvent(new Event('move-native-pause'))", null);
            web.onPause();
        }
        super.onPause();
    }

    @Override protected void onResume() {
        super.onResume();
        if (web != null) {
            web.onResume();
            web.evaluateJavascript("window.dispatchEvent(new Event('move-native-resume'))", null);
        }
        immersive();
    }

    @Override public void onBackPressed() {
        if (web != null) web.evaluateJavascript("window.dispatchEvent(new Event('move-native-back'))", null);
    }

    @Override protected void onDestroy() {
        motionWriter.shutdown();
        stopLan();
        if (pendingCamera != null) { pendingCamera.deny(); pendingCamera = null; }
        if (web != null) {
            web.stopLoading();
            web.destroy();
            web = null;
        }
        super.onDestroy();
    }
}
