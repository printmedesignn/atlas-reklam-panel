package com.atlasreklam.panel;

import android.app.Application;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.ResolveInfo;
import android.net.Uri;
import android.os.Build;
import android.os.Process;
import android.util.Log;

/** Beklenmeyen hatada uygulama sessizce kapanmaz, sebebi HataEkrani'nda gösterilir. */
public class Uygulama extends Application {
    static final String ADRES = "https://atlasreklam.pages.dev/panel";
    static boolean hataSureci; // hata ekranının kendisi çökerse yeniden açılmaya çalışmasın

    @Override protected void attachBaseContext(Context base) {
        super.attachBaseContext(base);
        Thread.setDefaultUncaughtExceptionHandler((t, e) -> {
            if (!hataSureci) try { goster(this, e); } catch (Throwable x) { Log.e("Atlas", "hata ekranı açılamadı", x); }
            Process.killProcess(Process.myPid());
        });
    }

    static void goster(Context c, Throwable e) {
        Log.e("Atlas", "hata", e);
        String iz = Log.getStackTraceString(e);
        if (iz.isEmpty()) iz = String.valueOf(e);
        c.startActivity(new Intent(c, HataEkrani.class).putExtra("hata", telefon(c) + "\n\n" + iz.substring(0, Math.min(iz.length(), 6000)))
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TASK));
    }

    static String telefon(Context c) {
        String s = "Uygulama 1.3 • " + Build.MANUFACTURER + " " + Build.MODEL + " • Android " + Build.VERSION.RELEASE;
        try {
            ResolveInfo r = c.getPackageManager().resolveActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(ADRES)).addCategory(Intent.CATEGORY_BROWSABLE), 0);
            s += "\nTarayıcı: " + (r == null ? "yok" : r.activityInfo.packageName);
        } catch (Throwable e) { s += "\nTarayıcı: okunamadı"; }
        try {
            PackageInfo p = c.getPackageManager().getPackageInfo("com.android.chrome", 0);
            s += "\nChrome: " + p.versionName;
        } catch (Throwable e) { s += "\nChrome: bulunamadı"; }
        return s;
    }
}
