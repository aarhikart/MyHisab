package com.myhisab.app;

import android.content.Intent;
import android.provider.Settings;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import org.json.JSONArray;

/**
 * Capacitor Plugin exposing queued Android UPI/bank notifications to MyHisab web UI.
 */
@CapacitorPlugin(name = "TransactionListener")
public class TransactionListenerPlugin extends Plugin {

    @PluginMethod
    public void getPendingNotifications(PluginCall call) {
        JSONArray items = TransactionNotificationService.popAll(getContext());
        JSObject ret = new JSObject();
        try {
            ret.put("items", JSArray.from(items.toString()));
        } catch (Exception e) {
            ret.put("items", new JSArray());
        }
        call.resolve(ret);
    }

    @PluginMethod
    public void clearPendingNotifications(PluginCall call) {
        TransactionNotificationService.clearAll(getContext());
        call.resolve();
    }

    @PluginMethod
    public void openNotificationAccessSettings(PluginCall call) {
        Intent intent = new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS);
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        getContext().startActivity(intent);
        call.resolve();
    }
}
