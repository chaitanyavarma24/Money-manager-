package com.intentspend.app;

import android.content.Intent;
import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(SmsReaderPlugin.class);
        registerPlugin(AppUpdaterPlugin.class);
        registerPlugin(UpiPlugin.class);
        super.onCreate(savedInstanceState);
        // Android passes the phone's font size into the WebView. Big system fonts (very common)
        // would push text out of fixed-size buttons, so follow it only up to 110%.
        float scale = getResources().getConfiguration().fontScale;
        int zoom = Math.round(Math.max(0.9f, Math.min(1.1f, scale)) * 100);
        if (getBridge() != null && getBridge().getWebView() != null) {
            getBridge().getWebView().getSettings().setTextZoom(zoom);
        }
        readRoute(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        readRoute(intent);
    }

    private void readRoute(Intent intent) {
        if (intent == null) return;
        String route = intent.getStringExtra("intentRoute");
        if (route != null) SmsReaderPlugin.pendingRoute = route;
    }
}
