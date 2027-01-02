package my.mathdefenders;

import android.app.Activity;
import android.os.Bundle;
import android.view.View;
import android.webkit.*;
import java.io.IOException;

/** Shows the game from the APK's assets. The game is inside the app; internet is only for the optional sign-in. */
public class MainActivity extends Activity {
    private WebView web;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        web = new WebView(this);
        web.getSettings().setJavaScriptEnabled(true);
        CookieManager.getInstance().setAcceptThirdPartyCookies(web, true);   // keeps the parent signed in
        web.getSettings().setDomStorageEnabled(true);   // saves year and progress
        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                if (!"app.local".equals(r.getUrl().getHost())) return null;
                String name = r.getUrl().getPath().substring(1);
                try {
                    return new WebResourceResponse(name.endsWith(".js") ? "text/javascript" : "text/html", "utf-8", getAssets().open(name));
                } catch (IOException e) { return null; }
            }
        });
        setContentView(web);
        web.loadUrl("https://app.local/index.html");
    }

    @Override public void onWindowFocusChanged(boolean focus) {
        super.onWindowFocusChanged(focus);
        if (focus) getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
            | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION);
    }
    @Override protected void onPause() { super.onPause(); web.onPause(); web.pauseTimers(); }
    @Override protected void onResume() { super.onResume(); web.onResume(); web.resumeTimers(); }
}
