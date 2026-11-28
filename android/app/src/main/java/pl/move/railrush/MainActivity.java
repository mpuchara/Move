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
    private static final int CAMERA_REQUEST = 41;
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
        @android.webkit.JavascriptInterface public void publish(String json){synchronized(MainActivity.this){if(lan!=null)lan.publish(json);}}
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
