package com.postdeck.studio

import android.animation.ValueAnimator
import android.annotation.SuppressLint
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.Service
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.util.DisplayMetrics
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.WindowManager
import android.view.animation.DecelerateInterpolator
import android.webkit.JavascriptInterface
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import android.widget.TextView
import kotlin.math.abs
import kotlin.math.hypot

/**
 * Single unified PostDeck Floating Bubble (Messenger Chat Head style).
 * When tapped, it displays a transparent floating WebView running the EXACT SAME
 * React Bubble Dialog UI shown in Google AI Studio Preview (?mode=overlay).
 */
class OverlayShelfService : Service() {

    companion object {
        const val EXTRA_OPEN_DIALOG = "extra_open_dialog"
        private const val ACCENT_HEX = "#0D9488"
        private const val ACCENT_LIGHT_HEX = "#CCFBF1"
    }

    private val mainHandler = Handler(Looper.getMainLooper())
    private lateinit var windowManager: WindowManager
    private var activeRootView: View? = null
    private var dialogWebView: WebView? = null
    private var closeTargetView: View? = null
    private var closeTargetCircle: TextView? = null
    private var bubbleParams: WindowManager.LayoutParams? = null
    private var expanded = false
    private var lastBubbleX = 0
    private var lastBubbleY = 0
    private var bubbleInitialized = false

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate()
        windowManager = getSystemService(Context.WINDOW_SERVICE) as WindowManager
        startForegroundNotification()
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.hasExtra(EXTRA_OPEN_DIALOG) == true) {
            expanded = intent.getBooleanExtra(EXTRA_OPEN_DIALOG, false)
        }
        renderView()
        return START_STICKY
    }

    override fun onDestroy() {
        clearOverlayViews()
        destroyWebView()
        super.onDestroy()
    }

    private fun clearOverlayViews() {
        removeViewSafe(closeTargetView)
        closeTargetView = null
        closeTargetCircle = null
        removeViewSafe(activeRootView)
        activeRootView = null
    }

    private fun destroyWebView() {
        val wv = dialogWebView
        dialogWebView = null
        if (wv != null) {
            try {
                wv.stopLoading()
                wv.destroy()
            } catch (_: Exception) {
            }
        }
    }

    private fun removeViewSafe(view: View?) {
        if (view == null) return
        try {
            windowManager.removeView(view)
        } catch (_: Exception) {
        }
    }

    private fun startForegroundNotification() {
        val channelId = "postdeck_overlay"
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                channelId,
                "PostDeck Bubble",
                NotificationManager.IMPORTANCE_LOW
            )
            val nm = getSystemService(NotificationManager::class.java)
            nm.createNotificationChannel(channel)
            val notification = Notification.Builder(this, channelId)
                .setContentTitle("PostDeck Bubble Active")
                .setContentText("Tap bubble to open · Drag to bottom X to close")
                .setSmallIcon(android.R.drawable.ic_menu_edit)
                .build()
            startForeground(101, notification)
        }
    }

    private fun dp(value: Int): Int = (value * resources.displayMetrics.density).toInt()

    private fun screenSize(): Pair<Int, Int> {
        val metrics = DisplayMetrics()
        @Suppress("DEPRECATION")
        windowManager.defaultDisplay.getMetrics(metrics)
        return Pair(metrics.widthPixels, metrics.heightPixels)
    }

    private fun overlayWindowType(): Int {
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
        } else {
            @Suppress("DEPRECATION")
            WindowManager.LayoutParams.TYPE_PHONE
        }
    }

    private fun renderView() {
        clearOverlayViews()

        if (expanded) {
            val container = FrameLayout(this).apply {
                setBackgroundColor(Color.TRANSPARENT)
            }
            val wv = obtainDialogWebView()
            (wv.parent as? FrameLayout)?.removeView(wv)
            container.addView(
                wv,
                FrameLayout.LayoutParams(
                    FrameLayout.LayoutParams.MATCH_PARENT,
                    FrameLayout.LayoutParams.MATCH_PARENT
                )
            )
            val params = WindowManager.LayoutParams(
                WindowManager.LayoutParams.MATCH_PARENT,
                WindowManager.LayoutParams.MATCH_PARENT,
                overlayWindowType(),
                WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
                PixelFormat.TRANSLUCENT
            ).apply {
                gravity = Gravity.CENTER
                softInputMode = WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE
            }
            activeRootView = container
            windowManager.addView(container, params)
        } else {
            val (sw, sh) = screenSize()
            val sizePx = dp(58)
            if (!bubbleInitialized) {
                lastBubbleX = sw - sizePx - dp(12)
                lastBubbleY = (sh * 0.36f).toInt()
                bubbleInitialized = true
            }
            val bubble = buildChatHeadBubble(sizePx)
            val params = WindowManager.LayoutParams(
                sizePx,
                sizePx,
                overlayWindowType(),
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or
                    WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS,
                PixelFormat.TRANSLUCENT
            ).apply {
                gravity = Gravity.TOP or Gravity.START
                x = lastBubbleX.coerceIn(dp(8), (sw - sizePx - dp(8)).coerceAtLeast(dp(8)))
                y = lastBubbleY.coerceIn(dp(48), (sh - sizePx - dp(56)).coerceAtLeast(dp(48)))
            }
            bubbleParams = params
            activeRootView = bubble
            windowManager.addView(bubble, params)
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun obtainDialogWebView(): WebView {
        dialogWebView?.let { return it }

        val wv = WebView(this).apply {
            setBackgroundColor(Color.TRANSPARENT)
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.databaseEnabled = true
            settings.allowFileAccess = true
            settings.allowContentAccess = true
            settings.mediaPlaybackRequiresUserGesture = false

            addJavascriptInterface(OverlayWebBridge(), "AndroidBridge")

            webViewClient = object : WebViewClient() {
                override fun shouldInterceptRequest(
                    view: WebView,
                    request: WebResourceRequest
                ): WebResourceResponse? {
                    val uri = request.url ?: return null
                    if (uri.host != LocalAssets.APP_HOST) return null
                    return LocalAssets.serve(this@OverlayShelfService, uri.path ?: "/")
                }
            }

            webChromeClient = object : WebChromeClient() {
                override fun onShowFileChooser(
                    webView: WebView,
                    callback: ValueCallback<Array<Uri>>,
                    params: FileChooserParams
                ): Boolean {
                    FilePickerActivity.pendingCallback?.onReceiveValue(null)
                    FilePickerActivity.pendingCallback = callback
                    return try {
                        val intent = Intent(this@OverlayShelfService, FilePickerActivity::class.java).apply {
                            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                        }
                        startActivity(intent)
                        true
                    } catch (_: Exception) {
                        FilePickerActivity.pendingCallback = null
                        false
                    }
                }
            }

            loadUrl("https://${LocalAssets.APP_HOST}/index.html?mode=overlay")
        }

        dialogWebView = wv
        return wv
    }

    private fun showCloseDropTarget() {
        if (closeTargetView != null) return
        val circleSize = dp(64)
        val circle = TextView(this).apply {
            text = "✕"
            textSize = 22f
            gravity = Gravity.CENTER
            setTextColor(Color.WHITE)
            background = GradientDrawable().apply {
                shape = GradientDrawable.OVAL
                setColor(Color.parseColor("#CC1F2937"))
                setStroke(dp(2), Color.parseColor("#CBD5E1"))
            }
            layoutParams = FrameLayout.LayoutParams(circleSize, circleSize, Gravity.CENTER)
        }
        closeTargetCircle = circle

        val wrapper = FrameLayout(this).apply {
            setPadding(0, 0, 0, dp(34))
            addView(circle)
        }

        val params = WindowManager.LayoutParams(
            WindowManager.LayoutParams.MATCH_PARENT,
            dp(120),
            overlayWindowType(),
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or
                WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE,
            PixelFormat.TRANSLUCENT
        ).apply {
            gravity = Gravity.BOTTOM or Gravity.CENTER_HORIZONTAL
        }
        closeTargetView = wrapper
        windowManager.addView(wrapper, params)
    }

    private fun setCloseTargetActive(active: Boolean) {
        val circle = closeTargetCircle ?: return
        circle.background = GradientDrawable().apply {
            shape = GradientDrawable.OVAL
            if (active) {
                setColor(Color.parseColor("#E6DC2626"))
                setStroke(dp(2), Color.parseColor("#FCA5A5"))
            } else {
                setColor(Color.parseColor("#CC1F2937"))
                setStroke(dp(2), Color.parseColor("#CBD5E1"))
            }
        }
        val scale = if (active) 1.2f else 1.0f
        circle.animate().scaleX(scale).scaleY(scale).setDuration(120).start()
    }

    private fun hideCloseDropTarget() {
        removeViewSafe(closeTargetView)
        closeTargetView = null
        closeTargetCircle = null
    }

    @SuppressLint("ClickableViewAccessibility")
    private fun buildChatHeadBubble(sizePx: Int): View {
        val bubble = FrameLayout(this).apply {
            background = GradientDrawable().apply {
                shape = GradientDrawable.OVAL
                setColor(Color.parseColor(ACCENT_HEX))
                setStroke(dp(2), Color.parseColor(ACCENT_LIGHT_HEX))
            }
            elevation = dp(10).toFloat()
        }

        val glyph = TextView(this).apply {
            text = "P"
            textSize = 22f
            typeface = Typeface.DEFAULT_BOLD
            gravity = Gravity.CENTER
            setTextColor(Color.WHITE)
            layoutParams = FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT
            )
        }
        bubble.addView(glyph)

        var startX = 0
        var startY = 0
        var touchX = 0f
        var touchY = 0f
        var moved = false
        var overClose = false

        bubble.setOnTouchListener { _, event ->
            val p = bubbleParams ?: return@setOnTouchListener false
            val (sw, sh) = screenSize()
            when (event.action) {
                MotionEvent.ACTION_DOWN -> {
                    startX = p.x
                    startY = p.y
                    touchX = event.rawX
                    touchY = event.rawY
                    moved = false
                    overClose = false
                    true
                }
                MotionEvent.ACTION_MOVE -> {
                    val dx = (event.rawX - touchX).toInt()
                    val dy = (event.rawY - touchY).toInt()
                    if (!moved && (abs(dx) > dp(6) || abs(dy) > dp(6))) {
                        moved = true
                        showCloseDropTarget()
                    }
                    if (moved) {
                        p.x = (startX + dx).coerceIn(0, (sw - sizePx).coerceAtLeast(0))
                        p.y = (startY + dy).coerceIn(dp(24), (sh - sizePx - dp(10)).coerceAtLeast(dp(24)))
                        try {
                            windowManager.updateViewLayout(bubble, p)
                        } catch (_: Exception) {
                        }
                        val bubbleCenterX = p.x + sizePx / 2f
                        val bubbleCenterY = p.y + sizePx / 2f
                        val targetCenterX = sw / 2f
                        val targetCenterY = sh - dp(66)
                        val dist = hypot(bubbleCenterX - targetCenterX, bubbleCenterY - targetCenterY)
                        val nowOver = dist < dp(82)
                        if (nowOver != overClose) {
                            overClose = nowOver
                            setCloseTargetActive(overClose)
                        }
                    }
                    true
                }
                MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
                    if (moved) {
                        hideCloseDropTarget()
                        if (overClose) {
                            stopSelf()
                            return@setOnTouchListener true
                        }
                        val snapX = if (p.x + sizePx / 2 < sw / 2) dp(10) else sw - sizePx - dp(10)
                        val clampedY = p.y.coerceIn(dp(48), (sh - sizePx - dp(64)).coerceAtLeast(dp(48)))
                        lastBubbleY = clampedY
                        ValueAnimator.ofInt(p.x, snapX).apply {
                            duration = 190
                            interpolator = DecelerateInterpolator()
                            addUpdateListener { va ->
                                val cur = va.animatedValue as Int
                                p.x = cur
                                p.y = clampedY
                                lastBubbleX = cur
                                try {
                                    windowManager.updateViewLayout(bubble, p)
                                } catch (_: Exception) {
                                }
                            }
                            start()
                        }
                    } else {
                        expanded = true
                        renderView()
                    }
                    true
                }
                else -> false
            }
        }
        return bubble
    }

    inner class OverlayWebBridge {
        @JavascriptInterface
        fun isOverlayGranted(): Boolean = true

        @JavascriptInterface
        fun isOverlayHost(): Boolean = true

        @JavascriptInterface
        fun requestOverlayPermission() {
            mainHandler.post { LocalAssets.openOverlayPermissionSettings(this@OverlayShelfService) }
        }

        @JavascriptInterface
        fun openAppSettings() {
            mainHandler.post { LocalAssets.openAppSettings(this@OverlayShelfService) }
        }

        @JavascriptInterface
        fun minimizeOverlay() {
            mainHandler.post {
                expanded = false
                renderView()
            }
        }

        @JavascriptInterface
        fun collapseToBubble(openDialog: Boolean) {
            mainHandler.post {
                expanded = openDialog
                renderView()
            }
        }

        @JavascriptInterface
        fun expandFullscreen() {
            mainHandler.post {
                val intent = Intent(this@OverlayShelfService, MainActivity::class.java).apply {
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
                    putExtra(MainActivity.EXTRA_EXPAND_FULLSCREEN, true)
                }
                startActivity(intent)
                stopSelf()
            }
        }

        @JavascriptInterface
        fun closeOverlay() {
            mainHandler.post { stopSelf() }
        }

        @JavascriptInterface
        fun copyText(text: String) {
            mainHandler.post { LocalAssets.copyText(this@OverlayShelfService, text) }
        }

        @JavascriptInterface
        fun readClipboard(): String = LocalAssets.readClipboard(this@OverlayShelfService)

        @JavascriptInterface
        fun shareMediaBase64(base64: String, fileName: String, mimeType: String) {
            mainHandler.post {
                LocalAssets.shareMediaBase64(this@OverlayShelfService, base64, fileName, mimeType)
            }
        }

        @JavascriptInterface
        fun saveMediaBase64(base64: String, fileName: String, mimeType: String) {
            mainHandler.post {
                LocalAssets.saveMediaBase64(this@OverlayShelfService, base64, fileName, mimeType)
            }
        }
    }
}
