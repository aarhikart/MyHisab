package com.myhisab.app;

import android.app.Notification;
import android.content.Context;
import android.content.SharedPreferences;
import android.os.Bundle;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;
import org.json.JSONArray;
import org.json.JSONObject;
import java.util.Arrays;
import java.util.HashSet;
import java.util.Set;

/**
 * Android NotificationListenerService for MyHisab (Capacitor APK).
 * Listens for UPI & Bank payment notifications when Notification Access is granted
 * by the user in Android Settings, and queues them for Suggested Expenses sync.
 */
public class TransactionNotificationService extends NotificationListenerService {
    private static final String PREFS_NAME = "myhisab_detected_prefs";
    private static final String KEY_QUEUE = "pending_notifications";

    private static final Set<String> SUPPORTED_PACKAGES = new HashSet<>(Arrays.asList(
        "com.google.android.apps.nbu.paisa.user", // Google Pay
        "com.phonepe.app",                        // PhonePe
        "net.one97.paytm",                        // Paytm
        "in.org.npci.upiapp",                     // BHIM
        "in.amazon.mShop.android.shopping",       // Amazon Pay
        "com.google.android.apps.messaging",      // Google Messages (Bank SMS)
        "com.samsung.android.messaging",          // Samsung Messages (Bank SMS)
        "com.android.mms"                         // Default SMS
    ));

    @Override
    public void onNotificationPosted(StatusBarNotification sbn) {
        if (sbn == null) return;
        String pkg = sbn.getPackageName();
        Notification notification = sbn.getNotification();
        if (notification == null || notification.extras == null) return;

        Bundle extras = notification.extras;
        CharSequence titleCs = extras.getCharSequence(Notification.EXTRA_TITLE);
        CharSequence textCs = extras.getCharSequence(Notification.EXTRA_TEXT);
        CharSequence bigTextCs = extras.getCharSequence(Notification.EXTRA_BIG_TEXT);

        String title = titleCs != null ? titleCs.toString().trim() : "";
        String body = bigTextCs != null ? bigTextCs.toString().trim()
                    : (textCs != null ? textCs.toString().trim() : "");
        String combined = (title + " " + body).trim();
        if (combined.isEmpty()) return;

        boolean isKnownApp = SUPPORTED_PACKAGES.contains(pkg);
        boolean looksLikeBankDebit = combined.toLowerCase().matches(".*\\b(debited|paid|sent|spent|upi|rs\\.?|inr|₹)\\b.*");
        if (!isKnownApp && !looksLikeBankDebit) return;

        enqueueNotification(getApplicationContext(), combined, pkg, sbn.getPostTime());
    }

    private static synchronized void enqueueNotification(
        Context ctx,
        String text,
        String sourceLabel,
        long timestamp
    ) {
        try {
            SharedPreferences prefs = ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
            JSONArray arr = new JSONArray(prefs.getString(KEY_QUEUE, "[]"));
            JSONObject item = new JSONObject();
            item.put("text", text);
            item.put("sourceLabel", sourceLabel);
            item.put("timestamp", timestamp);
            arr.put(item);
            prefs.edit().putString(KEY_QUEUE, arr.toString()).apply();
        } catch (Exception ignored) {
        }
    }

    public static synchronized JSONArray popAll(Context ctx) {
        SharedPreferences prefs = ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        try {
            return new JSONArray(prefs.getString(KEY_QUEUE, "[]"));
        } catch (Exception e) {
            return new JSONArray();
        }
    }

    public static synchronized void clearAll(Context ctx) {
        SharedPreferences prefs = ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        prefs.edit().putString(KEY_QUEUE, "[]").apply();
    }
}
