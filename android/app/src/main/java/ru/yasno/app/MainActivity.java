package ru.yasno.app;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;
import java.io.BufferedInputStream;
import java.io.BufferedOutputStream;
import java.io.BufferedReader;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.charset.StandardCharsets;

public class MainActivity extends Activity {
    private static final int PORT = 18766, MIC_REQUEST = 100, FILE_REQUEST = 101;
    private static final String ORIGIN = "http://127.0.0.1:" + PORT;
    private WebView web;
    private ServerSocket server;
    private PermissionRequest pendingPermission;
    private ValueCallback<Uri[]> pendingFile;

    @Override public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().setStatusBarColor(0xff214b3e);
        getWindow().setNavigationBarColor(0xff214b3e);
        try {
            server = new ServerSocket();
            server.setReuseAddress(true);
            server.bind(new InetSocketAddress(InetAddress.getByName("127.0.0.1"), PORT));
            Thread listener = new Thread(this::serve, "yasno-assets");
            listener.setDaemon(true);
            listener.start();
        } catch (Exception e) {
            Toast.makeText(this, "Не удалось запустить приложение: порт занят", Toast.LENGTH_LONG).show();
            finish();
            return;
        }
        web = new WebView(this);
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setUserAgentString(settings.getUserAgentString() + " YasnoAndroid/1.0");
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri url = request.getUrl();
                if (ORIGIN.equals(url.getScheme() + "://" + url.getAuthority())) return false;
                if ("https".equals(url.getScheme())) {
                    try { startActivity(new Intent(Intent.ACTION_VIEW, url)); } catch (Exception ignored) { }
                }
                return true;
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public void onPermissionRequest(PermissionRequest request) {
                runOnUiThread(() -> {
                    Uri origin = request.getOrigin();
                    if (!ORIGIN.equals(origin.getScheme() + "://" + origin.getAuthority())) { request.deny(); return; }
                    boolean audio = false;
                    for (String resource : request.getResources()) {
                        if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(resource)) audio = true;
                        else { request.deny(); return; }
                    }
                    if (!audio) { request.deny(); return; }
                    if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) {
                        request.grant(new String[]{PermissionRequest.RESOURCE_AUDIO_CAPTURE});
                    } else {
                        if (pendingPermission != null) pendingPermission.deny();
                        pendingPermission = request;
                        requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, MIC_REQUEST);
                    }
                });
            }
            @Override public void onPermissionRequestCanceled(PermissionRequest request) {
                if (pendingPermission == request) pendingPermission = null;
            }
            @Override public boolean onShowFileChooser(WebView w, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (pendingFile != null) pendingFile.onReceiveValue(null);
                pendingFile = callback;
                try {
                    Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                    intent.addCategory(Intent.CATEGORY_OPENABLE);
                    intent.setType("*/*");
                    startActivityForResult(intent, FILE_REQUEST);
                    return true;
                } catch (Exception e) { pendingFile = null; return false; }
            }
        });
        setContentView(web);
        web.loadUrl(ORIGIN + "/");
    }

    @Override public void onRequestPermissionsResult(int code, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(code, permissions, results);
        if (code == MIC_REQUEST && pendingPermission != null) {
            if (results.length > 0 && results[0] == PackageManager.PERMISSION_GRANTED)
                pendingPermission.grant(new String[]{PermissionRequest.RESOURCE_AUDIO_CAPTURE});
            else pendingPermission.deny();
            pendingPermission = null;
        }
    }
    @Override protected void onActivityResult(int code, int result, Intent data) {
        super.onActivityResult(code, result, data);
        if (code == FILE_REQUEST && pendingFile != null) {
            pendingFile.onReceiveValue(result == RESULT_OK && data != null && data.getData() != null ? new Uri[]{data.getData()} : null);
            pendingFile = null;
        }
    }
    @Override public void onBackPressed() {
        if (web != null) web.evaluateJavascript("(()=>{if(document.querySelector('.in-app-fullscreen')){document.querySelector('#fullscreenBtn').click();return true}if(!document.querySelector('#settings').hidden){document.querySelector('[data-tab=conversation]').click();return true}return false})()", result -> { if ("false".equals(result)) finish(); });
        else finish();
    }
    @Override protected void onDestroy() {
        if (pendingPermission != null) { pendingPermission.deny(); pendingPermission = null; }
        if (pendingFile != null) { pendingFile.onReceiveValue(null); pendingFile = null; }
        if (web != null) { web.destroy(); web = null; }
        try { if (server != null) server.close(); } catch (Exception ignored) { }
        super.onDestroy();
    }

    private void serve() {
        while (server != null && !server.isClosed()) {
            try {
                Socket client = server.accept();
                Thread worker = new Thread(() -> handle(client), "yasno-asset-request");
                worker.setDaemon(true); worker.start();
            } catch (Exception e) { break; }
        }
    }
    private void handle(Socket client) {
        try (Socket socket = client) {
            socket.setSoTimeout(5000);
            BufferedReader reader = new BufferedReader(new InputStreamReader(socket.getInputStream(), StandardCharsets.US_ASCII));
            String line = reader.readLine();
            if (line == null) return;
            String header;
            while ((header = reader.readLine()) != null && !header.isEmpty()) { /* Consume request headers before responding. */ }
            String[] parts = line.split(" ");
            if (parts.length < 2 || !("GET".equals(parts[0]) || "HEAD".equals(parts[0]))) return;
            String path = parts[1].split("\\?", 2)[0];
            if (path.equals("/")) path = "/index.html";
            if (!path.matches("/[a-zA-Z0-9_./-]+") || path.contains("..")) return;
            OutputStream out = new BufferedOutputStream(socket.getOutputStream());
            try (InputStream in = new BufferedInputStream(getAssets().open("www" + path))) {
                String mime = path.endsWith(".js") ? "text/javascript" : path.endsWith(".css") ? "text/css" : path.endsWith(".html") ? "text/html" : path.endsWith(".json") || path.endsWith(".webmanifest") ? "application/json" : path.endsWith(".svg") ? "image/svg+xml" : path.endsWith(".png") ? "image/png" : "application/octet-stream";
                out.write(("HTTP/1.1 200 OK\r\nContent-Type: " + mime + "\r\nCache-Control: no-cache\r\nConnection: close\r\nX-Content-Type-Options: nosniff\r\n\r\n").getBytes(StandardCharsets.US_ASCII));
                if ("GET".equals(parts[0])) { byte[] buffer = new byte[32768]; int count; while ((count = in.read(buffer)) != -1) out.write(buffer, 0, count); }
            } catch (java.io.FileNotFoundException e) {
                out.write("HTTP/1.1 404 Not Found\r\nConnection: close\r\nContent-Length: 0\r\n\r\n".getBytes(StandardCharsets.US_ASCII));
            }
            out.flush();
        } catch (Exception ignored) { }
    }
}
