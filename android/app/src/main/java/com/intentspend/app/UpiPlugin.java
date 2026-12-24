package com.intentspend.app;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.provider.ContactsContract;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.Locale;

/**
 * Opens a UPI app (GPay, PhonePe, Paytm...) with the payment filled in and reads
 * back what it says happened. Also lets you pick a phone contact to pay.
 */
@CapacitorPlugin(name = "Upi")
public class UpiPlugin extends Plugin {

    @PluginMethod
    public void pay(PluginCall call) {
        String uri = call.getString("uri");
        if (uri == null || !uri.startsWith("upi://pay")) {
            call.reject("bad-uri");
            return;
        }
        Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(uri));
        // A chooser with no targets just shows "No apps can do this": tell the app instead.
        if (getContext().getPackageManager().queryIntentActivities(intent, 0).isEmpty()) {
            JSObject none = new JSObject();
            none.put("status", "no-app");
            call.resolve(none);
            return;
        }
        Intent chooser = Intent.createChooser(intent, "Pay with");
        try {
            startActivityForResult(call, chooser, "onPayResult");
        } catch (ActivityNotFoundException e) {
            JSObject ret = new JSObject();
            ret.put("status", "no-app");
            call.resolve(ret);
        }
    }

    @ActivityCallback
    private void onPayResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        JSObject ret = new JSObject();
        String raw = null;
        Intent data = result.getData();
        if (data != null) {
            raw = data.getStringExtra("response");
            if (raw == null) raw = data.getStringExtra("Status");
        }
        // UPI apps answer like "txnId=..&responseCode=00&Status=SUCCESS&txnRef=.."
        String status = "unknown";
        if (raw != null) {
            String l = raw.toLowerCase(Locale.ROOT);
            if (l.contains("status=success") || l.equals("success")) status = "success";
            else if (l.contains("status=submitted") || l.contains("status=pending")) status = "pending";
            else if (l.contains("status=failure") || l.contains("status=failed") || l.equals("failure")) status = "failed";
        } else if (result.getResultCode() == Activity.RESULT_CANCELED) {
            status = "cancelled";
        }
        ret.put("status", status);
        ret.put("raw", raw);
        call.resolve(ret);
    }

    @PluginMethod
    public void pickContact(PluginCall call) {
        Intent pick = new Intent(Intent.ACTION_PICK, ContactsContract.CommonDataKinds.Phone.CONTENT_URI);
        try {
            startActivityForResult(call, pick, "onContactPicked");
        } catch (ActivityNotFoundException e) {
            call.reject("no-contacts-app");
        }
    }

    @ActivityCallback
    private void onContactPicked(PluginCall call, ActivityResult result) {
        if (call == null) return;
        JSObject ret = new JSObject();
        Intent data = result.getData();
        if (result.getResultCode() != Activity.RESULT_OK || data == null || data.getData() == null) {
            ret.put("cancelled", true);
            call.resolve(ret);
            return;
        }
        String[] cols = {
            ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME,
            ContactsContract.CommonDataKinds.Phone.NUMBER,
        };
        try (Cursor c = getContext().getContentResolver().query(data.getData(), cols, null, null, null)) {
            if (c != null && c.moveToFirst()) {
                ret.put("name", c.getString(0));
                ret.put("phone", c.getString(1));
            }
        } catch (Exception e) {
            call.reject("read-failed", e);
            return;
        }
        call.resolve(ret);
    }
}
