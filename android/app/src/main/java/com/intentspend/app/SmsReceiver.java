package com.intentspend.app;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import android.provider.Telephony;
import android.telephony.SmsMessage;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Catches bank SMS the moment they arrive, even with the app closed.
 * It only stores the message on the phone and shows a notification;
 * the real parsing happens in the app when it opens.
 */
public class SmsReceiver extends BroadcastReceiver {

    static final String PREFS = "intent_incoming_sms";
    static final String KEY = "items";
    static final String CHANNEL = "intent_payments";

    private static final Pattern AMOUNT = Pattern.compile(
        "(?:rs\\.?|inr|₹)\\s*:?\\s*([0-9][0-9,]*(?:\\.[0-9]{1,2})?)", Pattern.CASE_INSENSITIVE);
    private static final Pattern BARE = Pattern.compile(
        "(?:debited|credited)\\s+(?:by|for|with)\\s+([0-9][0-9,]*(?:\\.[0-9]{1,2})?)", Pattern.CASE_INSENSITIVE);

    @Override
    public void onReceive(Context context, Intent intent) {
        if (!Telephony.Sms.Intents.SMS_RECEIVED_ACTION.equals(intent.getAction())) return;
        SmsMessage[] parts = Telephony.Sms.Intents.getMessagesFromIntent(intent);
        if (parts == null || parts.length == 0) return;

        // Long SMS arrive in pieces; join them per sender.
        Map<String, StringBuilder> bySender = new LinkedHashMap<>();
        long ts = System.currentTimeMillis();
        for (SmsMessage m : parts) {
            if (m == null) continue;
            String from = m.getOriginatingAddress() == null ? "" : m.getOriginatingAddress();
            StringBuilder sb = bySender.get(from);
            if (sb == null) { sb = new StringBuilder(); bySender.put(from, sb); }
            sb.append(m.getMessageBody());
            ts = m.getTimestampMillis();
        }

        for (Map.Entry<String, StringBuilder> e : bySender.entrySet()) {
            String body = e.getValue().toString();
            if (!looksLikePayment(body)) continue;
            save(context, e.getKey(), body, ts);
            notifyPayment(context, body);
        }
    }

    static boolean looksLikePayment(String body) {
        String l = body.toLowerCase(Locale.ROOT);
        if (l.contains("otp") || l.contains("one time password") || l.contains("verification code")) return false;
        if (l.contains("will be debited") || l.contains("has requested") || l.contains("declined") || l.contains("failed")) return false;
        boolean verb = l.contains("debited") || l.contains("credited") || l.contains("spent") || l.contains("sent")
            || l.contains("paid") || l.contains("withdrawn") || l.contains("deposited") || l.contains("received");
        return verb && amountOf(body) != null;
    }

    static String amountOf(String body) {
        Matcher m = AMOUNT.matcher(body);
        while (m.find()) {
            int start = Math.max(0, m.start() - 16);
            String before = body.substring(start, m.start()).toLowerCase(Locale.ROOT);
            if (before.contains("bal") || before.contains("limit") || before.contains("avl")) continue;
            return m.group(1);
        }
        Matcher b = BARE.matcher(body);
        return b.find() ? b.group(1) : null;
    }

    private static synchronized void save(Context ctx, String from, String body, long ts) {
        SharedPreferences sp = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        try {
            JSONArray arr = new JSONArray(sp.getString(KEY, "[]"));
            JSONObject o = new JSONObject();
            o.put("id", "rx-" + ts + "-" + Math.abs(body.hashCode()));
            o.put("address", from);
            o.put("body", body);
            o.put("date", ts);
            arr.put(o);
            // keep the newest 200
            JSONArray trimmed = new JSONArray();
            for (int i = Math.max(0, arr.length() - 200); i < arr.length(); i++) trimmed.put(arr.get(i));
            sp.edit().putString(KEY, trimmed.toString()).apply();
        } catch (Exception ignored) { }
    }

    private static void notifyPayment(Context ctx, String body) {
        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && nm.getNotificationChannel(CHANNEL) == null) {
            NotificationChannel ch = new NotificationChannel(CHANNEL, "New payments", NotificationManager.IMPORTANCE_DEFAULT);
            ch.setDescription("When a bank SMS arrives, so you can say why you spent");
            nm.createNotificationChannel(ch);
        }
        String amt = amountOf(body);
        String l = body.toLowerCase(Locale.ROOT);
        boolean income = (l.contains("credited") || l.contains("deposited") || l.contains("received"))
            && !l.contains("debited") && !l.contains("spent") && !l.contains("sent");
        String title = income ? "₹" + amt + " came in" : "₹" + amt + " just went out";
        String text = income ? "Tap to add it to Intent" : "Tap to say why. Takes 2 seconds.";

        Intent open = new Intent(ctx, MainActivity.class);
        open.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        open.putExtra("intentRoute", "sms-review");
        int flags = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE : 0);
        PendingIntent pi = PendingIntent.getActivity(ctx, 7001, open, flags);

        NotificationCompat.Builder nb = new NotificationCompat.Builder(ctx, CHANNEL)
            .setSmallIcon(R.mipmap.ic_launcher)
            .setContentTitle(title)
            .setContentText(text)
            .setAutoCancel(true)
            .setContentIntent(pi)
            .setPriority(NotificationCompat.PRIORITY_DEFAULT);
        try {
            NotificationManagerCompat.from(ctx).notify((int) (System.currentTimeMillis() % 100000), nb.build());
        } catch (SecurityException ignored) {
            // Notifications not allowed; the SMS is still saved for the next open.
        }
    }
}
