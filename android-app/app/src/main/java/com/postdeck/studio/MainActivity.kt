package com.postdeck.studio

import android.annotation.SuppressLint
import android.content.Intent
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.util.Base64
import android.webkit.JavascriptInterface
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Toast
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import org.json.JSONObject

class MainActivity : AppCompatActivity() {

    companion object {
        const val EXTRA_EXPAND_FULLSCREEN = "extra_expand_fullscreen"
    }

    private lateinit var webView: WebView
    private var filePathCallback: ValueCallback<Array<Uri>>? = null

    private val fileChooserLauncher =
        registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
            val uris = WebChromeClient.FileChooserParams.parseResult(result.resultCode, result.data)
            filePathCallback?.onReceiveValue(uris)
            filePathCallback = null
        }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        window.decorView.setBackgroundColor(Color.parseColor("#F5F6F8"))

        val isExpand = intent?.getBooleanExtra(EXTRA_EXPAND_FULLSCREEN, false) == true
        val isShare = intent?.action == Intent.ACTION_SEND || intent?.action == Intent.ACTION_SEND_MULTIPLE

        webView = WebView(this).apply {
            setBackgroundColor(Color.parseColor("#F5F6F8"))
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.databaseEnabled = true
            settings.allowFileAccess = true
            settings.allowContentAccess = true
            settings.mediaPlaybackRequiresUserGesture = false

            addJavascriptInterface(MainWebBridge(), "AndroidBridge")

            webViewClient = object : WebViewClient() {
                override fun shouldInterceptRequest(
                    view: WebView,
                    request: WebResourceRequest
                ): WebResourceResponse? {
                    val uri = request.url ?: return null
                    if (uri.host != LocalAssets.APP_HOST) return null
                    return LocalAssets.serve(this@MainActivity, uri.path ?: "/")
                }

                override fun onPageFinished(view: WebView, url: String) {
                    super.onPageFinished(view, url)
                    handleIncomingIntent(intent)
                }
            }

            webChromeClient = object : WebChromeClient() {
                override fun onShowFileChooser(
                    webView: WebView,
                    callback: ValueCallback<Array<Uri>>,
                    params: FileChooserParams
                ): Boolean {
                    filePathCallback?.onReceiveValue(null)
                    filePathCallback = callback
                    return try {
                        fileChooserLauncher.launch(params.createIntent())
                        true
                    } catch (_: Exception) {
                        filePathCallback = null
                        false
                    }
                }
            }
        }

        setContentView(webView)

        if (isExpand) {
            stopService(Intent(this, OverlayShelfService::class.java))
            webView.loadUrl("https://${LocalAssets.APP_HOST}/index.html?mode=full&t=${System.currentTimeMillis()}")
        } else if (!isShare && Settings.canDrawOverlays(this)) {
            // Launch immediately as the floating Bubble Dialog over whatever app is open
            startBubbleService(openDialog = true)
            moveTaskToBack(true)
        } else {
            // Permission not granted yet (or opened via Share): show exact Bubble Dialog inside app
            webView.loadUrl("https://${LocalAssets.APP_HOST}/index.html")
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        val isExpand = intent.getBooleanExtra(EXTRA_EXPAND_FULLSCREEN, false)
        if (isExpand) {
            stopService(Intent(this, OverlayShelfService::class.java))
            webView.loadUrl("https://${LocalAssets.APP_HOST}/index.html?mode=full&t=${System.currentTimeMillis()}")
        }
        handleIncomingIntent(intent)
    }

    private fun startBubbleService(openDialog: Boolean) {
        val svc = Intent(this, OverlayShelfService::class.java).apply {
            putExtra(OverlayShelfService.EXTRA_OPEN_DIALOG, openDialog)
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            startForegroundService(svc)
        } else {
            startService(svc)
        }
    }

    private fun handleIncomingIntent(intent: Intent?) {
        if (intent == null) return
        val action = intent.action ?: return
        val type = intent.type ?: return

        if (action == Intent.ACTION_SEND) {
            if (type == "text/plain") {
                val sharedText = intent.getStringExtra(Intent.EXTRA_TEXT)
                if (!sharedText.isNullOrBlank()) {
                    val safe = JSONObject.quote(sharedText)
                    webView.evaluateJavascript(
                        "window.__postdeckReceiveSharedText && window.__postdeckReceiveSharedText($safe);",
                        null
                    )
                }
            } else if (type.startsWith("image/") || type.startsWith("video/")) {
                getParcelableUri(intent, Intent.EXTRA_STREAM)?.let { forwardSharedUri(it, type) }
            }
        } else if (action == Intent.ACTION_SEND_MULTIPLE) {
            getParcelableUriList(intent, Intent.EXTRA_STREAM)?.forEach { uri ->
                val resolvedType = contentResolver.getType(uri) ?: type
                forwardSharedUri(uri, resolvedType)
            }
        }
    }

    private fun forwardSharedUri(uri: Uri, mimeType: String) {
        try {
            val bytes = contentResolver.openInputStream(uri)?.use { it.readBytes() } ?: return
            val b64 = Base64.encodeToString(bytes, Base64.NO_WRAP)
            val ext = if (mimeType.startsWith("video/")) "mp4" else "jpg"
            val name = "shared_${System.currentTimeMillis()}.$ext"
            val safeName = JSONObject.quote(name)
            val safeMime = JSONObject.quote(mimeType)
            val safeB64 = JSONObject.quote(b64)
            webView.evaluateJavascript(
                "window.__postdeckReceiveSharedFile && window.__postdeckReceiveSharedFile($safeName, $safeMime, $safeB64);",
                null
            )
            Toast.makeText(this, "Added shared media", Toast.LENGTH_SHORT).show()
        } catch (_: Exception) {
            Toast.makeText(this, "Could not read shared file", Toast.LENGTH_SHORT).show()
        }
    }

    @Suppress("DEPRECATION")
    private fun getParcelableUri(intent: Intent, key: String): Uri? {
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            intent.getParcelableExtra(key, Uri::class.java)
        } else {
            intent.getParcelableExtra(key)
        }
    }

    @Suppress("DEPRECATION")
    private fun getParcelableUriList(intent: Intent, key: String): ArrayList<Uri>? {
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            intent.getParcelableArrayListExtra(key, Uri::class.java)
        } else {
            intent.getParcelableArrayListExtra(key)
        }
    }

    inner class MainWebBridge {
        @JavascriptInterface
        fun isOverlayGranted(): Boolean = Settings.canDrawOverlays(this@MainActivity)

        @JavascriptInterface
        fun isOverlayHost(): Boolean = false

        @JavascriptInterface
        fun requestOverlayPermission() {
            runOnUiThread { LocalAssets.openOverlayPermissionSettings(this@MainActivity) }
        }

        @JavascriptInterface
        fun openAppSettings() {
            runOnUiThread { LocalAssets.openAppSettings(this@MainActivity) }
        }

        @JavascriptInterface
        fun minimizeOverlay() {
            collapseToBubble(false)
        }

        @JavascriptInterface
        fun collapseToBubble(openDialog: Boolean) {
            if (!Settings.canDrawOverlays(this@MainActivity)) {
                requestOverlayPermission()
                return
            }
            runOnUiThread {
                startBubbleService(openDialog = openDialog)
                moveTaskToBack(true)
            }
        }

        @JavascriptInterface
        fun expandFullscreen() {
            runOnUiThread {
                stopService(Intent(this@MainActivity, OverlayShelfService::class.java))
            }
        }

        @JavascriptInterface
        fun closeOverlay() {
            runOnUiThread {
                stopService(Intent(this@MainActivity, OverlayShelfService::class.java))
            }
        }

        @JavascriptInterface
        fun copyText(text: String) {
            runOnUiThread { LocalAssets.copyText(this@MainActivity, text) }
        }

        @JavascriptInterface
        fun readClipboard(): String = LocalAssets.readClipboard(this@MainActivity)

        @JavascriptInterface
        fun shareMediaBase64(base64: String, fileName: String, mimeType: String) {
            runOnUiThread {
                LocalAssets.shareMediaBase64(this@MainActivity, base64, fileName, mimeType)
            }
        }

        @JavascriptInterface
        fun saveMediaBase64(base64: String, fileName: String, mimeType: String) {
            runOnUiThread {
                LocalAssets.saveMediaBase64(this@MainActivity, base64, fileName, mimeType)
            }
        }
    }
}
