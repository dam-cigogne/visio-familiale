package fr.damcigogne.visio;

import android.app.Activity;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.View;
import android.view.WindowManager;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

/** Ecran de la maison : ouvre la page /ecran en plein ecran et la garde ouverte. */
public class MainActivity extends Activity {
  private static final String HOTE = "visio-familiale.dam-cigogne.workers.dev";
  private static final String PAGE = "https://" + HOTE + "/ecran";
  private final Handler main = new Handler(Looper.getMainLooper());
  private WebView web;
  private long retour;

  @Override
  protected void onCreate(Bundle state) {
    super.onCreate(state);
    getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    ouvre();
  }

  private void ouvre() {
    web = new WebView(this);
    web.setBackgroundColor(0xFF0E2226);
    WebSettings s = web.getSettings();
    s.setJavaScriptEnabled(true);
    s.setDomStorageEnabled(true);
    s.setMediaPlaybackRequiresUserGesture(false);
    s.setUseWideViewPort(true);
    s.setLoadWithOverviewMode(true);
    s.setAllowFileAccess(false);
    web.setWebChromeClient(new WebChromeClient()); // aucune camera ni micro n'est accorde ici
    web.setWebViewClient(new WebViewClient() {
      @Override
      public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
        return !HOTE.equals(r.getUrl().getHost()); // l'ecran ne sort jamais de l'appli
      }
      @Override
      public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) {
        if (r.isForMainFrame()) { // pas de reseau : on reessaie tout seul
          v.loadData("<body style='background:#0E2226;color:#fff;font:32px sans-serif;display:grid;place-items:center;height:95vh'>Pas de connexion. Nouvel essai dans 5 secondes...</body>", "text/html; charset=utf-8", null);
          main.postDelayed(() -> { if (web == v) v.loadUrl(PAGE); }, 5000);
        }
      }
      @Override
      public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) { // memoire pleine : on relance l'ecran
        if (web == v) { web = null; v.destroy(); main.postDelayed(MainActivity.this::ouvre, 1000); }
        return true;
      }
    });
    setContentView(web);
    web.requestFocus();
    web.loadUrl(PAGE);
  }

  @Override
  protected void onResume() { super.onResume(); if (web != null) web.onResume(); }

  @Override
  protected void onDestroy() {
    main.removeCallbacksAndMessages(null);
    if (web != null) { web.destroy(); web = null; }
    super.onDestroy();
  }

  @Override
  public void onWindowFocusChanged(boolean focus) {
    super.onWindowFocusChanged(focus);
    if (focus) getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_FULLSCREEN
        | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);
  }

  @Override
  public void onBackPressed() { // deux appuis pour quitter, pour eviter les fausses manips
    if (System.currentTimeMillis() - retour < 2500) { finish(); return; }
    retour = System.currentTimeMillis();
    Toast.makeText(this, "Appuie encore une fois sur Retour pour quitter", Toast.LENGTH_SHORT).show();
  }
}
