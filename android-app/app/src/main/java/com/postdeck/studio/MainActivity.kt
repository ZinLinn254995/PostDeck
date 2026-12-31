package com.postdeck.studio

import android.annotation.SuppressLint
import android.content.ClipData
import android.content.ClipboardManager
import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Environment
import android.provider.MediaStore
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
import androidx.core.content.FileProvider
import androidx.webkit.WebViewAssetLoader
import org.json.JSONObject
import java.io.File

class MainActivity : AppCompatActivity() {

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

        val assetLoader = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()

        webView = WebView(this).apply {
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.databaseEnabled = true
            settings.allowFileAccess = true
            settings.mediaPlaybackRequiresUserGesture = false

            addJavascriptInterface(WebAppBridge(), "AndroidBridge")

            webViewClient = object : WebViewClient() {
                override fun shouldInterceptRequest(
                    view: WebView,
                    request: WebResourceRequest
                ): WebResourceResponse? {
                    return assetLoader.shouldInterceptRequest(request.url)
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
        webView.loadUrl("https://appassets.androidplatform.net/assets/public/index.html")

        OverlayState.onCapturedText = { slot, text ->
            runOnUiThread {
                val safeSlot = JSONObject.quote(slot)
                val safeText = JSONObject.quote(text)
                webView.evaluateJavascript(
                    "window.__postdeckReceiveCapturedText && window.__postdeckReceiveCapturedText($safeSlot, $safeText);",
                    null
                )
            }
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        handleIncomingIntent(intent)
    }

    override fun onDestroy() {
        OverlayState.onCapturedText = null
        super.onDestroy()
    }

    private fun handleIncomingIntent(intent: Intent?) {
        if (intent == null) return
        val action = intent.action ?: return
        val type = intent.type ?: return

        if (action == Intent.ACTION_SEND) {
            if (type == "text/plain") {
                val sharedText = intent.getStringExtra(Intent.EXTRA_TEXT)
                if (!sharedText.isNullOrBlank()) {
                    val safeText = JSONObject.quote(sharedText)
                    webView.evaluateJavascript(
                        "window.__postdeckReceiveCapturedText && window.__postdeckReceiveCapturedText('script', $safeText);",
                        null
                    )
                    Toast.makeText(this, "Captured shared text", Toast.LENGTH_SHORT).show()
                }
            } else if (type.startsWith("image/") || type.startsWith("video/")) {
                val uri = getParcelableUri(intent, Intent.EXTRA_STREAM)
                if (uri != null) forwardSharedUri(uri, type)
            }
        } else if (action == Intent.ACTION_SEND_MULTIPLE) {
            val uris = getParcelableUriList(intent, Intent.EXTRA_STREAM)
            uris?.forEach { uri ->
                val resolvedType = contentResolver.getType(uri) ?: type
                forwardSharedUri(uri, resolvedType)
            }
        }
    }

    private fun forwardSharedUri(uri: Uri, mimeType: String) {
        try {
            val bytes = contentResolver.openInputStream(uri)?.use { it.readBytes() } ?: return
            val b64 = Base64.encodeToString(bytes, Base64.NO_WRAP)
            val name = "shared_${System.currentTimeMillis()}.${if (mimeType.startsWith("video/")) "mp4" else "jpg"}"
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

    inner class WebAppBridge {
        @JavascriptInterface
        fun isOverlayGranted(): Boolean {
            return Settings.canDrawOverlays(this@MainActivity)
        }

        @JavascriptInterface
        fun requestOverlayPermission() {
            val intent = Intent(
                Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                Uri.parse("package:$packageName")
            )
            startActivity(intent)
        }

        @JavascriptInterface
        fun openOverlay() {
            if (!Settings.canDrawOverlays(this@MainActivity)) {
                requestOverlayPermission()
                return
            }
            val intent = Intent(this@MainActivity, OverlayShelfService::class.java)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                startForegroundService(intent)
            } else {
                startService(intent)
            }
        }

        @JavascriptInterface
        fun closeOverlay() {
            stopService(Intent(this@MainActivity, OverlayShelfService::class.java))
        }

        @JavascriptInterface
        fun syncActivePost(jsonPayload: String) {
            OverlayState.updateFromJson(jsonPayload)
        }

        @JavascriptInterface
        fun copyText(text: String) {
            runOnUiThread {
                val cm = getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
                cm.setPrimaryClip(ClipData.newPlainText("PostDeck", text))
            }
        }

        @JavascriptInterface
        fun shareMediaBase64(
            base64: String,
            fileName: String,
            mimeType: String,
            targetPackage: String
        ) {
            try {
                val sharedDir = File(cacheDir, "shared").apply { mkdirs() }
                val outFile = File(sharedDir, fileName.ifBlank { "media_${System.currentTimeMillis()}" })
                outFile.writeBytes(Base64.decode(base64, Base64.DEFAULT))

                val uri = FileProvider.getUriForFile(
                    this@MainActivity,
                    "$packageName.fileprovider",
                    outFile
                )

                val sendIntent = Intent(Intent.ACTION_SEND).apply {
                    type = mimeType.ifBlank { "application/octet-stream" }
                    putExtra(Intent.EXTRA_STREAM, uri)
                    addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                    if (targetPackage.isNotBlank()) {
                        `package` = targetPackage
                    }
                }

                runOnUiThread {
                    try {
                        startActivity(sendIntent)
                    } catch (_: Exception) {
                        sendIntent.`package` = null
                        startActivity(Intent.createChooser(sendIntent, "Share media"))
                    }
                }
            } catch (_: Exception) {
                runOnUiThread {
                    Toast.makeText(this@MainActivity, "Share failed", Toast.LENGTH_SHORT).show()
                }
            }
        }

        @JavascriptInterface
        fun pinMediaBase64(base64: String, fileName: String, mimeType: String) {
            try {
                val bytes = Base64.decode(base64, Base64.DEFAULT)
                val isVideo = mimeType.startsWith("video/")
                val collection = if (isVideo) {
                    MediaStore.Video.Media.EXTERNAL_CONTENT_URI
                } else {
                    MediaStore.Images.Media.EXTERNAL_CONTENT_URI
                }
                val values = ContentValues().apply {
                    put(MediaStore.MediaColumns.DISPLAY_NAME, fileName)
                    put(MediaStore.MediaColumns.MIME_TYPE, mimeType)
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                        put(
                            MediaStore.MediaColumns.RELATIVE_PATH,
                            "${Environment.DIRECTORY_DCIM}/ReadyPost"
                        )
                    }
                }
                val uri = contentResolver.insert(collection, values)
                if (uri != null) {
                    contentResolver.openOutputStream(uri)?.use { it.write(bytes) }
                    runOnUiThread {
                        Toast.makeText(
                            this@MainActivity,
                            "Pinned to DCIM/ReadyPost (#1 in Gallery)",
                            Toast.LENGTH_SHORT
                        ).show()
                    }
                }
            } catch (_: Exception) {
                runOnUiThread {
                    Toast.makeText(this@MainActivity, "Could not save to Gallery", Toast.LENGTH_SHORT).show()
                }
            }
        }
    }
}
