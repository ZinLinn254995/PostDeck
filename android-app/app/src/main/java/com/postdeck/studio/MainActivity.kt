package com.postdeck.studio

import android.annotation.SuppressLint
import android.content.ClipData
import android.content.ClipboardManager
import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Environment
import android.provider.MediaStore
import android.provider.Settings
import android.util.Base64
import android.util.Log
import android.webkit.ConsoleMessage
import android.webkit.JavascriptInterface
import android.webkit.MimeTypeMap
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
import org.json.JSONObject
import java.io.ByteArrayInputStream
import java.io.File
import java.util.Locale

class MainActivity : AppCompatActivity() {

    companion object {
        const val EXTRA_EXPAND_FULLSCREEN = "extra_expand_fullscreen"
        private const val APP_HOST = "appassets.androidplatform.net"
        private const val TAG = "PostDeck"
    }

    private lateinit var webView: WebView
    private var filePathCallback: ValueCallback<Array<Uri>>? = null
    private var webReady = false

    private val fileChooserLauncher =
        registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
            val uris = WebChromeClient.FileChooserParams.parseResult(result.resultCode, result.data)
            filePathCallback?.onReceiveValue(uris)
            filePathCallback = null
        }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        PostStore.ensureLoaded(this)
        window.decorView.setBackgroundColor(Color.parseColor("#F5F6F8"))

        webView = WebView(this).apply {
            setBackgroundColor(Color.parseColor("#F5F6F8"))

            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.databaseEnabled = true
            settings.allowFileAccess = true
            settings.allowContentAccess = true
            settings.mediaPlaybackRequiresUserGesture = false

            addJavascriptInterface(WebAppBridge(), "AndroidBridge")

            webViewClient = object : WebViewClient() {
                override fun shouldInterceptRequest(
                    view: WebView,
                    request: WebResourceRequest
                ): WebResourceResponse? {
                    val uri = request.url ?: return null
                    if (uri.host != APP_HOST) return null
                    return serveLocalAsset(uri.path ?: "/")
                }

                override fun onPageFinished(view: WebView, url: String) {
                    super.onPageFinished(view, url)
                    webReady = true
                    pushNativeStoreToWeb()
                    handleIncomingIntent(intent)
                }
            }

            webChromeClient = object : WebChromeClient() {
                override fun onConsoleMessage(consoleMessage: ConsoleMessage): Boolean {
                    Log.d(
                        TAG,
                        "[JS ${consoleMessage.messageLevel()}] ${consoleMessage.message()} (${consoleMessage.sourceId()}:${consoleMessage.lineNumber()})"
                    )
                    return true
                }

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
        webView.loadUrl("https://$APP_HOST/index.html")

        wireStoreCallbacks()

        // Launch directly as the single floating Bubble when permission is already granted
        val isExpand = intent?.getBooleanExtra(EXTRA_EXPAND_FULLSCREEN, false) == true
        val isShare = intent?.action == Intent.ACTION_SEND || intent?.action == Intent.ACTION_SEND_MULTIPLE
        if (!isExpand && !isShare && Settings.canDrawOverlays(this)) {
            startBubbleService(openDialog = true)
            moveTaskToBack(true)
        } else if (isExpand) {
            stopService(Intent(this, OverlayShelfService::class.java))
        }
    }

    private fun wireStoreCallbacks() {
        PostStore.onCapturedForWeb = { postId, slot, text ->
            runOnUiThread {
                if (!webReady) return@runOnUiThread
                val safeId = JSONObject.quote(postId)
                val safeSlot = JSONObject.quote(slot)
                val safeText = JSONObject.quote(text)
                webView.evaluateJavascript(
                    "window.__postdeckNativeCapture && window.__postdeckNativeCapture($safeId, $safeSlot, $safeText);",
                    null
                )
            }
        }

        PostStore.onCreatedPostForWeb = { postJson ->
            runOnUiThread {
                if (!webReady) return@runOnUiThread
                val safeJson = JSONObject.quote(postJson)
                webView.evaluateJavascript(
                    "window.__postdeckNativeCreatePost && window.__postdeckNativeCreatePost($safeJson);",
                    null
                )
            }
        }

        PostStore.onSelectedPostForWeb = { postId ->
            runOnUiThread {
                if (!webReady) return@runOnUiThread
                val safeId = JSONObject.quote(postId)
                webView.evaluateJavascript(
                    "window.__postdeckNativeSelectPost && window.__postdeckNativeSelectPost($safeId);",
                    null
                )
            }
        }
    }

    private fun pushNativeStoreToWeb() {
        if (!webReady || PostStore.posts.isEmpty()) return
        val safePayload = JSONObject.quote(PostStore.exportAllJson())
        webView.evaluateJavascript(
            "window.__postdeckNativeHydrate && window.__postdeckNativeHydrate($safePayload);",
            null
        )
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

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        val isExpand = intent.getBooleanExtra(EXTRA_EXPAND_FULLSCREEN, false)
        if (isExpand) {
            stopService(Intent(this, OverlayShelfService::class.java))
            pushNativeStoreToWeb()
        }
        handleIncomingIntent(intent)
    }

    override fun onDestroy() {
        PostStore.onCapturedForWeb = null
        PostStore.onCreatedPostForWeb = null
        PostStore.onSelectedPostForWeb = null
        super.onDestroy()
    }

    private fun serveLocalAsset(rawPath: String): WebResourceResponse {
        val normalized = rawPath
            .substringBefore('?')
            .substringBefore('#')
            .trimStart('/')
            .ifBlank { "index.html" }

        val candidatePaths = mutableListOf("public/$normalized")
        if (normalized.startsWith("assets/public/")) {
            candidatePaths.add(normalized)
        }
        if (!normalized.contains('.')) {
            candidatePaths.add("public/index.html")
        }

        for (assetPath in candidatePaths) {
            try {
                val stream = assets.open(assetPath)
                val mime = resolveMimeType(assetPath)
                val encoding = if (isTextMime(mime)) "UTF-8" else null
                return WebResourceResponse(mime, encoding, stream)
            } catch (_: Exception) {
            }
        }

        return WebResourceResponse(
            "text/plain",
            "UTF-8",
            404,
            "Not Found",
            mapOf("Cache-Control" to "no-store"),
            ByteArrayInputStream("Not found: $normalized".toByteArray())
        )
    }

    private fun resolveMimeType(path: String): String {
        val ext = path.substringAfterLast('.', "").lowercase(Locale.ROOT)
        return when (ext) {
            "html", "htm" -> "text/html"
            "js", "mjs", "cjs" -> "application/javascript"
            "css" -> "text/css"
            "json" -> "application/json"
            "svg" -> "image/svg+xml"
            "png" -> "image/png"
            "jpg", "jpeg" -> "image/jpeg"
            "webp" -> "image/webp"
            "gif" -> "image/gif"
            "ico" -> "image/x-icon"
            "woff2" -> "font/woff2"
            "woff" -> "font/woff"
            "ttf" -> "font/ttf"
            "mp4" -> "video/mp4"
            "webm" -> "video/webm"
            else -> MimeTypeMap.getSingleton().getMimeTypeFromExtension(ext) ?: "application/octet-stream"
        }
    }

    private fun isTextMime(mime: String): Boolean {
        return mime.startsWith("text/") ||
            mime == "application/javascript" ||
            mime == "application/json" ||
            mime == "image/svg+xml"
    }

    private fun handleIncomingIntent(intent: Intent?) {
        if (intent == null) return
        val action = intent.action ?: return
        val type = intent.type ?: return

        if (action == Intent.ACTION_SEND) {
            if (type == "text/plain") {
                val sharedText = intent.getStringExtra(Intent.EXTRA_TEXT)
                if (!sharedText.isNullOrBlank()) {
                    PostStore.captureText(this, "script", sharedText)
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
        fun isOverlayGranted(): Boolean = Settings.canDrawOverlays(this@MainActivity)

        @JavascriptInterface
        fun requestOverlayPermission() {
            runOnUiThread {
                try {
                    val intent = Intent(
                        Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                        Uri.parse("package:$packageName")
                    )
                    startActivity(intent)
                } catch (_: Exception) {
                    openAppSettings()
                }
            }
        }

        @JavascriptInterface
        fun openAppSettings() {
            runOnUiThread {
                try {
                    val intent = Intent(
                        Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                        Uri.parse("package:$packageName")
                    )
                    startActivity(intent)
                } catch (_: Exception) {
                    Toast.makeText(this@MainActivity, "Could not open app settings", Toast.LENGTH_SHORT).show()
                }
            }
        }

        /**
         * Folds the fullscreen Studio directly into the single system Floating Bubble
         * and returns the user to whatever app was underneath.
         */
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
        fun closeOverlay() {
            runOnUiThread {
                stopService(Intent(this@MainActivity, OverlayShelfService::class.java))
            }
        }

        @JavascriptInterface
        fun syncAllPosts(postsJsonArray: String, activePostId: String) {
            PostStore.replaceFromWeb(this@MainActivity, postsJsonArray, activePostId)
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
