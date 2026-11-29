package com.local.danbotv;

import android.os.Build;
import java.util.Locale;

enum TvPlaybackProfile {
    UNIVERSAL("android-tv"), HISENSE_R55("hisense-55v1kd-r"), TCL_A400_PRO("tcl-65a400-pro");

    final String id;

    TvPlaybackProfile(String id) { this.id = id; }

    static TvPlaybackProfile fromId(String id) {
        for (TvPlaybackProfile profile : values()) if (profile.id.equals(id)) return profile;
        return null;
    }

    private static String key(String value) {
        return value == null ? "" : value.toLowerCase(Locale.ROOT).replaceAll("[\\s_-]+", "");
    }

    static TvPlaybackProfile detectDevice() {
        return detect(Build.MANUFACTURER, Build.BRAND, Build.MODEL, Build.PRODUCT, Build.DEVICE, Build.BOARD, Build.HARDWARE);
    }

    static TvPlaybackProfile detect(String manufacturer, String brand, String model, String product,
                                    String device, String board, String hardware) {
        String maker = key(manufacturer), label = key(brand);
        boolean hisense = maker.equals("hisense") || label.equals("hisense") || label.equals("vidda");
        boolean tcl = maker.equals("tcl") || label.equals("tcl");
        for (String field : new String[]{model, product, device}) {
            String name = key(field);
            if (hisense && name.matches("(?:hisense|vidda)?55v1kdr")) return HISENSE_R55;
            if (tcl && name.matches("(?:tcl)?65a400pro(?:uk(?:x7|xb)?)?")) return TCL_A400_PRO;
        }
        // The mainland R55 Android 11 firmware reports a generic VIDAA_TV model.
        if (hisense && key(model).equals("vidaatv") && key(product).equals("vidaatv")
                && key(device).equals("mt9603") && key(board).equals("v1krwifi6") && key(hardware).equals("mt9952")) {
            return HISENSE_R55;
        }
        return UNIVERSAL;
    }
}
