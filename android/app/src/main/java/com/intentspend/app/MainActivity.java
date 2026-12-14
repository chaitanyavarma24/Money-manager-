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
