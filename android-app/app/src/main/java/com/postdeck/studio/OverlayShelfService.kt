package com.postdeck.studio

import android.animation.ValueAnimator
import android.annotation.SuppressLint
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.Service
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Build
import android.os.IBinder
import android.util.DisplayMetrics
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.WindowManager
import android.view.animation.DecelerateInterpolator
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import android.widget.Toast
import kotlin.math.abs
import kotlin.math.hypot

class OverlayShelfService : Service() {

    private lateinit var windowManager: WindowManager
    private var rootView: View? = null
    private var closeTargetView: View? = null
    private var closeTargetCircle: TextView? = null
    private var bubbleParams: WindowManager.LayoutParams? = null
    private var expanded = false
    private var saveMode = true
    private var lastBubbleX = 0
    private var lastBubbleY = 0
    private var bubbleInitialized = false

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate()
        windowManager = getSystemService(Context.WINDOW_SERVICE) as WindowManager
        startForegroundNotification()
        renderView()
    }

    override fun onDestroy() {
        removeViewSafe(closeTargetView)
        closeTargetView = null
        removeViewSafe(rootView)
        rootView = null
        super.onDestroy()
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
                "PostDeck Floating Bubble",
                NotificationManager.IMPORTANCE_LOW
            )
            val nm = getSystemService(NotificationManager::class.java)
            nm.createNotificationChannel(channel)
            val notification = Notification.Builder(this, channelId)
                .setContentTitle("PostDeck Bubble Active")
                .setContentText("Tap bubble to open dialog, drag to bottom X to close")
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
        removeViewSafe(closeTargetView)
        closeTargetView = null
        removeViewSafe(rootView)
        rootView = null

        if (expanded) {
            val view = buildCenteredDialogView()
            val params = WindowManager.LayoutParams(
                WindowManager.LayoutParams.MATCH_PARENT,
                WindowManager.LayoutParams.MATCH_PARENT,
                overlayWindowType(),
                WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
                PixelFormat.TRANSLUCENT
            ).apply {
                gravity = Gravity.CENTER
            }
            rootView = view
            windowManager.addView(view, params)
        } else {
            val (sw, sh) = screenSize()
            val sizePx = dp(58)
            if (!bubbleInitialized) {
                lastBubbleX = sw - sizePx - dp(10)
                lastBubbleY = (sh * 0.35f).toInt()
                bubbleInitialized = true
            }
            val view = buildChatHeadBubble(sizePx)
            val params = WindowManager.LayoutParams(
                sizePx,
                sizePx,
                overlayWindowType(),
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or
                    WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS,
                PixelFormat.TRANSLUCENT
            ).apply {
                gravity = Gravity.TOP or Gravity.START
                x = lastBubbleX.coerceIn(dp(6), (sw - sizePx - dp(6)).coerceAtLeast(dp(6)))
                y = lastBubbleY.coerceIn(dp(48), (sh - sizePx - dp(48)).coerceAtLeast(dp(48)))
            }
            bubbleParams = params
            rootView = view
            windowManager.addView(view, params)
        }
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
                setColor(Color.parseColor("#CC1F242D"))
                setStroke(dp(2), Color.parseColor("#9CA3AF"))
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
        val bg = GradientDrawable().apply {
            shape = GradientDrawable.OVAL
            if (active) {
                setColor(Color.parseColor("#E6DC2626"))
                setStroke(dp(2), Color.parseColor("#FCA5A5"))
            } else {
                setColor(Color.parseColor("#CC1F242D"))
                setStroke(dp(2), Color.parseColor("#9CA3AF"))
            }
        }
        circle.background = bg
        val scale = if (active) 1.18f else 1.0f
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
                setColor(Color.parseColor("#F59E0B"))
                setStroke(dp(2), Color.parseColor("#FDE68A"))
            }
            elevation = dp(10).toFloat()
        }

        val glyph = TextView(this).apply {
            text = "P"
            textSize = 22f
            typeface = Typeface.DEFAULT_BOLD
            gravity = Gravity.CENTER
            setTextColor(Color.parseColor("#0E0F12"))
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
                        // Snap smoothly to nearest left or right edge
                        val snapX = if (p.x + sizePx / 2 < sw / 2) dp(10) else sw - sizePx - dp(10)
                        val clampedY = p.y.coerceIn(dp(48), (sh - sizePx - dp(64)).coerceAtLeast(dp(48)))
                        lastBubbleY = clampedY
                        val anim = ValueAnimator.ofInt(p.x, snapX).apply {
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
                        }
                        anim.start()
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

    /**
     * Spacious centered near-fullscreen Dialog overlay for rapid manual capture & retrieval.
     */
    private fun buildCenteredDialogView(): View {
        val (sw, sh) = screenSize()
        val dialogWidth = (sw * 0.92f).toInt().coerceAtMost(dp(720))
        val dialogHeight = (sh * 0.84f).toInt().coerceAtMost(dp(860))

        val backdrop = FrameLayout(this).apply {
            setBackgroundColor(Color.parseColor("#B3000000"))
            setOnClickListener {
                expanded = false
                renderView()
            }
        }

        val card = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(18), dp(16), dp(18), dp(14))
            background = GradientDrawable().apply {
                setColor(Color.parseColor("#FA14161C"))
                setStroke(dp(1), Color.parseColor("#2F3440"))
                cornerRadius = dp(22).toFloat()
            }
            layoutParams = FrameLayout.LayoutParams(dialogWidth, dialogHeight, Gravity.CENTER)
            // Absorb taps inside the dialog so backdrop doesn't dismiss it
            setOnClickListener { }
        }

        // Header
        val header = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
        }

        val titleWrap = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
        }
        titleWrap.addView(TextView(this).apply {
            text = "ACTIVE SIMULATION POST"
            textSize = 10f
            setTextColor(Color.parseColor("#9CA3AF"))
        })
        titleWrap.addView(TextView(this).apply {
            text = OverlayState.activePost.title.ifBlank { "PostDeck" }
            textSize = 16f
            typeface = Typeface.DEFAULT_BOLD
            setTextColor(Color.WHITE)
            maxLines = 1
        })
        header.addView(titleWrap)

        header.addView(makeHeaderButton("Bubble") {
            expanded = false
            renderView()
        })
        header.addView(makeHeaderButton("✕") {
            stopSelf()
        })
        card.addView(header)

        // SAVE <-> POST segmented switch
        val modeRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            setPadding(0, dp(14), 0, dp(12))
        }
        modeRow.addView(makeModeButton("SAVE (အမြန်မှတ်)", saveMode) {
            saveMode = true
            renderView()
        })
        modeRow.addView(makeModeButton("POST (ပြန်ယူသုံး)", !saveMode) {
            saveMode = false
            renderView()
        })
        card.addView(modeRow)

        val scroll = ScrollView(this).apply {
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                0,
                1f
            )
        }
        val body = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
        }

        val slots = listOf(
            "title" to "Title",
            "hook" to "Hook",
            "caption" to "Caption",
            "hashtags" to "Hashtags",
            "firstComment" to "First Comment",
            "script" to "Script",
            "imagePrompt" to "Image Prompt",
            "videoPrompt" to "Video Prompt"
        )

        if (saveMode) {
            body.addView(TextView(this).apply {
                text = "Tap any slot below to paste your copied text straight into the active Simulation Post."
                textSize = 12f
                setTextColor(Color.parseColor("#9CA3AF"))
                setPadding(dp(2), 0, dp(2), dp(10))
            })
            for ((slotKey, slotLabel) in slots) {
                val btn = makeSlotCard("Paste from Clipboard → $slotLabel", OverlayState.getSlotValue(slotKey)) {
                    val clip = readClipboard()
                    if (clip.isBlank()) {
                        Toast.makeText(this, "Clipboard is empty", Toast.LENGTH_SHORT).show()
                    } else {
                        OverlayState.onCapturedText?.invoke(slotKey, clip)
                        Toast.makeText(this, "Saved → $slotLabel", Toast.LENGTH_SHORT).show()
                    }
                }
                body.addView(btn)
            }
        } else {
            body.addView(TextView(this).apply {
                text = "Tap to copy · Long-press to drag straight into another app."
                textSize = 12f
                setTextColor(Color.parseColor("#9CA3AF"))
                setPadding(dp(2), 0, dp(2), dp(10))
            })
            var count = 0
            for ((slotKey, slotLabel) in slots) {
                val value = OverlayState.getSlotValue(slotKey).trim()
                if (value.isNotEmpty()) {
                    count++
                    val btn = makeSlotCard(slotLabel, value) {
                        copyToClipboard(value)
                        Toast.makeText(this, "Copied $slotLabel", Toast.LENGTH_SHORT).show()
                    }
                    btn.setOnLongClickListener { v ->
                        val data = ClipData.newPlainText(slotLabel, value)
                        val shadow = View.DragShadowBuilder(v)
                        v.startDragAndDrop(data, shadow, null, View.DRAG_FLAG_GLOBAL)
                        true
                    }
                    body.addView(btn)
                }
            }
            if (count == 0) {
                body.addView(TextView(this).apply {
                    text = "No text saved yet. Switch to SAVE to paste your script, caption, or prompts."
                    textSize = 13f
                    setTextColor(Color.parseColor("#9CA3AF"))
                    setPadding(dp(8), dp(24), dp(8), dp(24))
                    gravity = Gravity.CENTER
                })
            }
        }

        scroll.addView(body)
        card.addView(scroll)

        // Footer bar
        val footer = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(0, dp(12), 0, 0)
        }
        val openStudioBtn = TextView(this).apply {
            text = "Open Full PostDeck Studio"
            textSize = 13f
            typeface = Typeface.DEFAULT_BOLD
            gravity = Gravity.CENTER
            setTextColor(Color.parseColor("#0E0F12"))
            setPadding(dp(16), dp(12), dp(16), dp(12))
            background = GradientDrawable().apply {
                setColor(Color.parseColor("#F59E0B"))
                cornerRadius = dp(12).toFloat()
            }
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            )
            setOnClickListener {
                val intent = Intent(this@OverlayShelfService, MainActivity::class.java).apply {
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
                }
                startActivity(intent)
                expanded = false
                renderView()
            }
        }
        footer.addView(openStudioBtn)
        card.addView(footer)

        backdrop.addView(card)
        return backdrop
    }

    private fun makeHeaderButton(label: String, onClick: () -> Unit): TextView {
        return TextView(this).apply {
            text = label
            textSize = 12f
            gravity = Gravity.CENTER
            setTextColor(Color.parseColor("#D1D5DB"))
            setPadding(dp(12), dp(8), dp(12), dp(8))
            background = GradientDrawable().apply {
                setColor(Color.parseColor("#20242E"))
                cornerRadius = dp(10).toFloat()
            }
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply {
                setMargins(dp(6), 0, 0, 0)
            }
            setOnClickListener { onClick() }
        }
    }

    private fun makeModeButton(label: String, active: Boolean, onClick: () -> Unit): TextView {
        return TextView(this).apply {
            text = label
            textSize = 12f
            typeface = Typeface.DEFAULT_BOLD
            gravity = Gravity.CENTER
            setPadding(dp(12), dp(11), dp(12), dp(11))
            setTextColor(if (active) Color.parseColor("#0E0F12") else Color.parseColor("#A1A6B3"))
            background = GradientDrawable().apply {
                setColor(if (active) Color.parseColor("#F59E0B") else Color.parseColor("#1D2028"))
                cornerRadius = dp(12).toFloat()
            }
            layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f).apply {
                setMargins(dp(4), 0, dp(4), 0)
            }
            setOnClickListener { onClick() }
        }
    }

    private fun makeSlotCard(titleText: String, previewText: String, onClick: () -> Unit): View {
        val box = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(14), dp(12), dp(14), dp(12))
            background = GradientDrawable().apply {
                setColor(Color.parseColor("#1B1E26"))
                setStroke(dp(1), Color.parseColor("#2A2F3B"))
                cornerRadius = dp(12).toFloat()
            }
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply {
                setMargins(0, dp(4), 0, dp(4))
            }
            setOnClickListener { onClick() }
        }
        box.addView(TextView(this).apply {
            text = titleText
            textSize = 13f
            typeface = Typeface.DEFAULT_BOLD
            setTextColor(Color.parseColor("#F59E0B"))
        })
        if (previewText.isNotBlank()) {
            box.addView(TextView(this).apply {
                text = previewText.trim()
                textSize = 12f
                maxLines = 2
                setTextColor(Color.parseColor("#E5E7EB"))
                setPadding(0, dp(4), 0, 0)
            })
        }
        return box
    }

    private fun readClipboard(): String {
        val cm = getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
        val item = cm.primaryClip?.getItemAt(0) ?: return ""
        return item.coerceToText(this)?.toString()?.trim() ?: ""
    }

    private fun copyToClipboard(text: String) {
        val cm = getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
        cm.setPrimaryClip(ClipData.newPlainText("PostDeck", text))
    }
}
