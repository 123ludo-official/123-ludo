#!/bin/bash
set -e
D=android/app/src/main/java/com/ludo123/app
M=android/app/src/main/AndroidManifest.xml
P=""
for x in BLUETOOTH BLUETOOTH_ADMIN BLUETOOTH_ADVERTISE BLUETOOTH_CONNECT BLUETOOTH_SCAN ACCESS_WIFI_STATE CHANGE_WIFI_STATE ACCESS_COARSE_LOCATION ACCESS_FINE_LOCATION NEARBY_WIFI_DEVICES; do
  P="$P<uses-permission android:name=\"android.permission.$x\" />"
done
sed -i "s#<application#$P<application#" $M
printf '\ndependencies { implementation "com.google.android.gms:play-services-nearby:19.3.0" }\n' >> android/app/build.gradle
sed -i 's#super.onCreate(savedInstanceState);#registerPlugin(NearbyPlugin.class);\n    super.onCreate(savedInstanceState);#' $D/MainActivity.java
cat > $D/NearbyPlugin.java <<'JAVA'
package com.ludo123.app;

import android.os.Build;
import com.getcapacitor.*;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.gms.nearby.Nearby;
import com.google.android.gms.nearby.connection.*;
import java.nio.charset.StandardCharsets;
import java.util.*;

@CapacitorPlugin(name = "Nearby")
public class NearbyPlugin extends Plugin {
  private static final String ID = "com.ludo123.app.nearby";
  private final Set<String> peers = new HashSet<>();
  private String me = "Player";

  private ConnectionsClient c() { return Nearby.getConnectionsClient(getContext()); }

  private void emit(String type, String text) {
    JSObject o = new JSObject();
    o.put("type", type);
    o.put("text", text);
    notifyListeners("nearby", o);
  }

  private boolean allowed(PluginCall call) {
    List<String> need = new ArrayList<>();
    need.add("android.permission.ACCESS_FINE_LOCATION");
    if (Build.VERSION.SDK_INT >= 31) {
      need.add("android.permission.BLUETOOTH_ADVERTISE");
      need.add("android.permission.BLUETOOTH_CONNECT");
      need.add("android.permission.BLUETOOTH_SCAN");
    }
    if (Build.VERSION.SDK_INT >= 33) need.add("android.permission.NEARBY_WIFI_DEVICES");
    need.removeIf(p -> getContext().checkSelfPermission(p) == 0);
    if (need.isEmpty()) return true;
    getActivity().requestPermissions(need.toArray(new String[0]), 77);
    call.reject("Ijazat dein, phir button dobara dabayein");
    return false;
  }

  private final PayloadCallback data = new PayloadCallback() {
    @Override public void onPayloadReceived(String id, Payload p) {
      if (p.asBytes() != null) emit("msg", new String(p.asBytes(), StandardCharsets.UTF_8));
    }
    @Override public void onPayloadTransferUpdate(String id, PayloadTransferUpdate u) {}
  };

  private final ConnectionLifecycleCallback life = new ConnectionLifecycleCallback() {
    @Override public void onConnectionInitiated(String id, ConnectionInfo i) {
      c().acceptConnection(id, data);
      emit("found", i.getEndpointName());
    }
    @Override public void onConnectionResult(String id, ConnectionResolution r) {
      if (r.getStatus().isSuccess()) { peers.add(id); emit("joined", "" + peers.size()); }
      else emit("error", "Jur nahi saka");
    }
    @Override public void onDisconnected(String id) { peers.remove(id); emit("left", "" + peers.size()); }
  };

  private void reset() { c().stopAdvertising(); c().stopDiscovery(); c().stopAllEndpoints(); peers.clear(); }

  @PluginMethod public void host(PluginCall call) {
    if (!allowed(call)) return;
    me = call.getString("name", "Player");
    reset();
    c().startAdvertising(me, ID, life, new AdvertisingOptions.Builder().setStrategy(Strategy.P2P_STAR).build())
      .addOnSuccessListener(v -> call.resolve())
      .addOnFailureListener(e -> call.reject("Bluetooth, Wi-Fi aur Location on karein. " + e.getMessage()));
  }

  @PluginMethod public void join(PluginCall call) {
    if (!allowed(call)) return;
    me = call.getString("name", "Player");
    reset();
    EndpointDiscoveryCallback find = new EndpointDiscoveryCallback() {
      @Override public void onEndpointFound(String id, DiscoveredEndpointInfo i) {
        c().requestConnection(me, id, life).addOnFailureListener(e -> emit("error", "" + e.getMessage()));
        c().stopDiscovery();
      }
      @Override public void onEndpointLost(String id) {}
    };
    c().startDiscovery(ID, find, new DiscoveryOptions.Builder().setStrategy(Strategy.P2P_STAR).build())
      .addOnSuccessListener(v -> call.resolve())
      .addOnFailureListener(e -> call.reject("Bluetooth, Wi-Fi aur Location on karein. " + e.getMessage()));
  }

  @PluginMethod public void send(PluginCall call) {
    byte[] b = call.getString("text", "").getBytes(StandardCharsets.UTF_8);
    for (String id : peers) c().sendPayload(id, Payload.fromBytes(b));
    call.resolve();
  }

  private boolean locationOn() {
    android.location.LocationManager l = (android.location.LocationManager) getContext().getSystemService(android.content.Context.LOCATION_SERVICE);
    return l.isProviderEnabled(android.location.LocationManager.GPS_PROVIDER) || l.isProviderEnabled(android.location.LocationManager.NETWORK_PROVIDER);
  }

  @PluginMethod public void status(PluginCall call) {
    android.bluetooth.BluetoothAdapter b = android.bluetooth.BluetoothAdapter.getDefaultAdapter();
    android.net.wifi.WifiManager w = (android.net.wifi.WifiManager) getContext().getApplicationContext().getSystemService(android.content.Context.WIFI_SERVICE);
    JSObject o = new JSObject();
    o.put("bluetooth", b != null && b.isEnabled());
    o.put("wifi", w != null && w.isWifiEnabled());
    o.put("location", locationOn());
    call.resolve(o);
  }

  @PluginMethod public void enable(PluginCall call) {
    String what = call.getString("what", "");
    String action;
    if ("bluetooth".equals(what)) {
      boolean ok = Build.VERSION.SDK_INT < 31 || getContext().checkSelfPermission("android.permission.BLUETOOTH_CONNECT") == 0;
      action = ok ? android.bluetooth.BluetoothAdapter.ACTION_REQUEST_ENABLE : android.provider.Settings.ACTION_BLUETOOTH_SETTINGS;
    } else if ("wifi".equals(what)) {
      action = Build.VERSION.SDK_INT >= 29 ? "android.settings.panel.action.WIFI" : android.provider.Settings.ACTION_WIFI_SETTINGS;
    } else {
      action = android.provider.Settings.ACTION_LOCATION_SOURCE_SETTINGS;
    }
    try {
      getActivity().startActivity(new android.content.Intent(action));
      call.resolve();
    } catch (Exception e) {
      call.reject("" + e.getMessage());
    }
  }

  @PluginMethod public void stop(PluginCall call) { reset(); call.resolve(); }
}
JAVA
