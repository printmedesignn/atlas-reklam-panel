package com.atlasreklam.panel;

import android.os.Bundle;
import com.google.androidbrowserhelper.trusted.LauncherActivity;

/** Paneli tam ekran açar. Açılamazsa hata ekranına geçer. */
public class Panel extends LauncherActivity {
    @Override protected void onCreate(Bundle b) {
        try { super.onCreate(b); } catch (RuntimeException | LinkageError e) { Uygulama.goster(this, e); finish(); }
    }
}
