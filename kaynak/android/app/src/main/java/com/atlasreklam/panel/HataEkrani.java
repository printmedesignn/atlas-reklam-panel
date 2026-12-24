package com.atlasreklam.panel;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;

/** Ayrı süreçte çalışır, asıl uygulama çökse de açılır. */
public class HataEkrani extends Activity {
    @Override protected void onCreate(Bundle b) {
        Uygulama.hataSureci = true;
        super.onCreate(b);
        String hata = getIntent().getStringExtra("hata"), metin = hata == null ? "" : hata;
        int d = Math.round(getResources().getDisplayMetrics().density);
        LinearLayout l = new LinearLayout(this); l.setOrientation(LinearLayout.VERTICAL); l.setPadding(20 * d, 56 * d, 20 * d, 48 * d);
        TextView t = new TextView(this); t.setText("Uygulama açılamadı"); t.setTextSize(22); l.addView(t);
        dugme(l, "Paneli tarayıcıda aç", v -> ac(new Intent(Intent.ACTION_VIEW, Uri.parse(Uygulama.ADRES))));
        dugme(l, "Hatayı paylaş", v -> ac(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, metin), "Hatayı paylaş")));
        TextView m = new TextView(this); m.setText(metin); m.setTextSize(12); m.setTextIsSelectable(true); m.setPadding(0, 16 * d, 0, 0); l.addView(m);
        ScrollView s = new ScrollView(this); s.addView(l); setContentView(s);
    }
    private void dugme(LinearLayout l, String ad, View.OnClickListener is) { Button b = new Button(this); b.setText(ad); b.setAllCaps(false); b.setOnClickListener(is); l.addView(b); }
    private void ac(Intent i) { try { startActivity(i); } catch (RuntimeException e) { Toast.makeText(this, "Açılamadı: " + Uygulama.ADRES, Toast.LENGTH_LONG).show(); } }
}
