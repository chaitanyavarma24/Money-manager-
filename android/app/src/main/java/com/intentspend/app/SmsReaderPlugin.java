package com.intentspend.app;

import android.Manifest;
import android.database.Cursor;
import android.net.Uri;
import android.provider.Telephony;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.util.Locale;

@CapacitorPlugin(
    name = "SmsReader",
    permissions = {
        @Permission(
            alias = "sms",
            strings = { Manifest.permission.READ_SMS, Manifest.permission.RECEIVE_SMS }
        )
    }
)
public class SmsReaderPlugin extends Plugin {

    /** Route asked for by a notification tap, read once by the app. */
    static volatile String pendingRoute = null;

    @PluginMethod
    public void consumeLaunchRoute(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("route", pendingRoute);
        pendingRoute = null;
        call.resolve(ret);
    }

    @PluginMethod
    public void permissionStatus(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("granted", getPermissionState("sms") == PermissionState.GRANTED);
        call.resolve(ret);
    }

    /** SMS saved by SmsReceiver while the app was closed. Cleared once read. */
    @PluginMethod
    public void takeIncoming(PluginCall call) {
        android.content.SharedPreferences sp = getContext()
            .getSharedPreferences(SmsReceiver.PREFS, android.content.Context.MODE_PRIVATE);
        JSArray out = new JSArray();
        try {
            org.json.JSONArray arr = new org.json.JSONArray(sp.getString(SmsReceiver.KEY, "[]"));
            for (int i = 0; i < arr.length(); i++) out.put(arr.get(i));
        } catch (Exception ignored) { }
        sp.edit().putString(SmsReceiver.KEY, "[]").apply();
        JSObject ret = new JSObject();
        ret.put("messages", out);
        call.resolve(ret);
    }

    @PluginMethod
    public void getRecentMessages(PluginCall call) {
        if (getPermissionState("sms") != PermissionState.GRANTED) {
            // Only the first-launch scan asks; background rescans stay quiet.
            if (Boolean.TRUE.equals(call.getBoolean("prompt", false))) {
                requestPermissionForAlias("sms", call, "smsPermissionCallback");
            } else {
                JSObject ret = new JSObject();
                ret.put("granted", false);
                ret.put("messages", new JSArray());
                call.resolve(ret);
            }
            return;
        }
        readInboxMessages(call);
    }

    @PermissionCallback
    private void smsPermissionCallback(PluginCall call) {
        if (getPermissionState("sms") == PermissionState.GRANTED) {
            readInboxMessages(call);
        } else {
            JSObject ret = new JSObject();
            ret.put("granted", false);
            ret.put("messages", new JSArray());
            call.resolve(ret);
        }
    }

    private void readInboxMessages(PluginCall call) {
        int daysBack = call.getInt("daysBack", 30);
        int limit = call.getInt("limit", 400);
        long cutoffMillis = System.currentTimeMillis() - (daysBack * 24L * 60L * 60L * 1000L);

        JSArray messages = new JSArray();
        Uri uri = Telephony.Sms.Inbox.CONTENT_URI;
        String[] projection = new String[] {
            Telephony.Sms._ID,
            Telephony.Sms.ADDRESS,
            Telephony.Sms.BODY,
            Telephony.Sms.DATE
        };
        String selection = Telephony.Sms.DATE + " >= ?";
        String[] selectionArgs = new String[] { String.valueOf(cutoffMillis) };
        String sortOrder = Telephony.Sms.DATE + " DESC";

        try (Cursor cursor = getContext().getContentResolver().query(
                uri, projection, selection, selectionArgs, sortOrder)) {
            if (cursor != null) {
                int idIdx = cursor.getColumnIndexOrThrow(Telephony.Sms._ID);
                int addrIdx = cursor.getColumnIndexOrThrow(Telephony.Sms.ADDRESS);
                int bodyIdx = cursor.getColumnIndexOrThrow(Telephony.Sms.BODY);
                int dateIdx = cursor.getColumnIndexOrThrow(Telephony.Sms.DATE);

                while (cursor.moveToNext() && messages.length() < limit) {
                    String body = cursor.getString(bodyIdx);
                    if (body == null) continue;
                    String lower = body.toLowerCase(Locale.ROOT);
                    // Money words OR the SBI style "debited by 299.0" with no currency word.
                    boolean looksFinancial =
                        (lower.contains("rs") || lower.contains("inr") || lower.contains("₹")
                            || lower.contains("debited") || lower.contains("credited")) &&
                        (lower.contains("debited") ||
                         lower.contains("credited") ||
                         lower.contains("spent") ||
                         lower.contains("paid") ||
                         lower.contains("upi") ||
                         lower.contains("a/c"));

                    if (!looksFinancial) continue;

                    JSObject item = new JSObject();
                    item.put("id", cursor.getString(idIdx));
                    item.put("address", cursor.getString(addrIdx));
                    item.put("body", body);
                    item.put("date", cursor.getLong(dateIdx));
                    messages.put(item);
                }
            }
        } catch (Exception ex) {
            call.reject("Unable to read SMS inbox: " + ex.getMessage());
            return;
        }

        JSObject ret = new JSObject();
        ret.put("granted", true);
        ret.put("messages", messages);
        call.resolve(ret);
    }
}
