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
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import android.widget.Toast
import kotlin.math.abs
import kotlin.math.hypot

/**
 * Single unified PostDeck Bubble (Facebook Messenger Chat Head style).
 * Calm light-friendly surface with soothing teal (#0D9488) accent.
 */
class OverlayShelfService : Service() {

    companion object {
        const val EXTRA_OPEN_DIALOG = "extra_open_dialog"
        private const val ACCENT_HEX = "#0D9488"
        private const val ACCENT_LIGHT_HEX = "#CCFBF1"
        private const val ACCENT_SOFT_BG = "#E6F6F4"
        private const val ACCENT_DARK_TEXT = "#0F766E"
        private const val CARD_BG = "#FFFFFF"
        private const val SUBTLE_BG = "#F3F5F7"
        private const val BORDER_HEX = "#DCE1E8"
        private const val TEXT_PRIMARY = "#181C23"
        private const val TEXT_SECONDARY = "#5B6372"
    }

    private lateinit var windowManager: WindowManager
    private var activeRootView: View? = null
    private var closeTargetView: View? = null
    private var closeTargetCircle: TextView? = null
    private var bubbleParams: WindowManager.LayoutParams? = null
    private var expanded = false
    private var switcherOpen = false
    private var saveMode = true
    private var lastBubbleX = 0
    private var lastBubbleY = 0
    private var bubbleInitialized = false

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate()
        windowManager = getSystemService(Context.WINDOW_SERVICE) as WindowManager
        PostStore.ensureLoaded(this)
        startForegroundNotification()
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        PostStore.ensureLoaded(this)
        if (intent?.hasExtra(EXTRA_OPEN_DIALOG) == true) {
            expanded = intent.getBooleanExtra(EXTRA_OPEN_DIALOG, false)
            switcherOpen = false
        }
        renderView()
        return START_STICKY
    }

    override fun onDestroy() {
        clearOverlayViews()
        super.onDestroy()
    }

    private fun clearOverlayViews() {
        removeViewSafe(closeTargetView)
        closeTargetView = null
        closeTargetCircle = null
        removeViewSafe(activeRootView)
        activeRootView = null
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
                .setContentText("Tap to manage posts, drag to bottom X to close")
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
            val view = buildCenteredDialogView()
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
            activeRootView = view
            windowManager.addView(view, params)
        } else {
            val (sw, sh) = screenSize()
            val sizePx = dp(58)
            if (!bubbleInitialized) {
                lastBubbleX = sw - sizePx - dp(12)
                lastBubbleY = (sh * 0.36f).toInt()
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
                x = lastBubbleX.coerceIn(dp(8), (sw - sizePx - dp(8)).coerceAtLeast(dp(8)))
                y = lastBubbleY.coerceIn(dp(48), (sh - sizePx - dp(56)).coerceAtLeast(dp(48)))
            }
            bubbleParams = params
            activeRootView = view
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
        val bg = GradientDrawable().apply {
            shape = GradientDrawable.OVAL
            if (active) {
                setColor(Color.parseColor("#E6DC2626"))
                setStroke(dp(2), Color.parseColor("#FCA5A5"))
            } else {
                setColor(Color.parseColor("#CC1F2937"))
                setStroke(dp(2), Color.parseColor("#CBD5E1"))
            }
        }
        circle.background = bg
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
                        switcherOpen = false
                        renderView()
                    }
                    true
                }
                else -> false
            }
        }
        return bubble
    }

    private fun buildCenteredDialogView(): View {
        val (sw, sh) = screenSize()
        val dialogWidth = (sw * 0.92f).toInt().coerceAtMost(dp(740))
        val dialogHeight = (sh * 0.85f).toInt().coerceAtMost(dp(860))
        val activePost = PostStore.getActivePost()

        val backdrop = FrameLayout(this).apply {
            setBackgroundColor(Color.parseColor("#800F172A"))
            setOnClickListener {
                expanded = false
                switcherOpen = false
                renderView()
            }
        }

        val card = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(18), dp(16), dp(18), dp(14))
            background = GradientDrawable().apply {
                setColor(Color.parseColor(CARD_BG))
                setStroke(dp(1), Color.parseColor(BORDER_HEX))
                cornerRadius = dp(20).toFloat()
            }
            layoutParams = FrameLayout.LayoutParams(dialogWidth, dialogHeight, Gravity.CENTER)
            setOnClickListener { }
        }

        // Top Header
        val header = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
        }

        val postSwitchArea = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
            setOnClickListener {
                switcherOpen = !switcherOpen
                renderView()
            }
        }
        postSwitchArea.addView(TextView(this).apply {
            text = if (switcherOpen) "Tap back when done" else "Active Post · Switch (${PostStore.posts.size})"
            textSize = 11f
            setTextColor(Color.parseColor(ACCENT_DARK_TEXT))
            setPadding(0, dp(2), 0, dp(2))
        })
        postSwitchArea.addView(TextView(this).apply {
            text = activePost?.title ?: "No Post Yet"
            textSize = 16f
            typeface = Typeface.DEFAULT_BOLD
            setTextColor(Color.parseColor(TEXT_PRIMARY))
            setLineSpacing(0f, 1.35f)
            setPadding(0, dp(2), 0, dp(4))
            maxLines = 1
        })
        header.addView(postSwitchArea)

        header.addView(makeHeaderButton(if (switcherOpen) "Done" else "Switch") {
            switcherOpen = !switcherOpen
            renderView()
        })
        header.addView(makeHeaderButton("—") {
            expanded = false
            switcherOpen = false
            renderView()
        })
        card.addView(header)

        val scroll = ScrollView(this).apply {
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                0,
                1f
            ).apply {
                setMargins(0, dp(10), 0, dp(10))
            }
        }
        val body = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
        }

        if (switcherOpen) {
            val newRow = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER_VERTICAL
                setPadding(0, 0, 0, dp(12))
            }
            val titleInput = EditText(this).apply {
                hint = "New post title..."
                setHintTextColor(Color.parseColor("#8A93A2"))
                setTextColor(Color.parseColor(TEXT_PRIMARY))
                textSize = 13f
                setPadding(dp(12), dp(12), dp(12), dp(12))
                background = GradientDrawable().apply {
                    setColor(Color.parseColor(SUBTLE_BG))
                    setStroke(dp(1), Color.parseColor(BORDER_HEX))
                    cornerRadius = dp(10).toFloat()
                }
                layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
            }
            val createBtn = TextView(this).apply {
                text = "+ Create"
                textSize = 12f
                typeface = Typeface.DEFAULT_BOLD
                setTextColor(Color.WHITE)
                setPadding(dp(14), dp(12), dp(14), dp(12))
                background = GradientDrawable().apply {
                    setColor(Color.parseColor(ACCENT_HEX))
                    cornerRadius = dp(10).toFloat()
                }
                layoutParams = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.WRAP_CONTENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT
                ).apply { setMargins(dp(8), 0, 0, 0) }
                setOnClickListener {
                    val name = titleInput.text.toString().trim()
                    PostStore.createPost(this@OverlayShelfService, name)
                    Toast.makeText(this@OverlayShelfService, "Post created", Toast.LENGTH_SHORT).show()
                    switcherOpen = false
                    saveMode = true
                    renderView()
                }
            }
            newRow.addView(titleInput)
            newRow.addView(createBtn)
            body.addView(newRow)

            if (PostStore.posts.isEmpty()) {
                body.addView(TextView(this).apply {
                    text = "No posts yet. Enter a title above and tap + Create."
                    textSize = 13f
                    setTextColor(Color.parseColor(TEXT_SECONDARY))
                    gravity = Gravity.CENTER
                    setPadding(dp(12), dp(24), dp(12), dp(24))
                })
            } else {
                for (p in PostStore.posts) {
                    val isSelected = p.id == activePost?.id
                    val row = LinearLayout(this).apply {
                        orientation = LinearLayout.VERTICAL
                        setPadding(dp(14), dp(12), dp(14), dp(12))
                        background = GradientDrawable().apply {
                            setColor(Color.parseColor(if (isSelected) ACCENT_SOFT_BG else SUBTLE_BG))
                            setStroke(dp(1), Color.parseColor(if (isSelected) ACCENT_HEX else BORDER_HEX))
                            cornerRadius = dp(12).toFloat()
                        }
                        layoutParams = LinearLayout.LayoutParams(
                            LinearLayout.LayoutParams.MATCH_PARENT,
                            LinearLayout.LayoutParams.WRAP_CONTENT
                        ).apply { setMargins(0, dp(3), 0, dp(3)) }
                        setOnClickListener {
                            PostStore.selectPost(this@OverlayShelfService, p.id)
                            switcherOpen = false
                            renderView()
                        }
                    }
                    row.addView(TextView(this).apply {
                        text = p.title
                        textSize = 14f
                        typeface = Typeface.DEFAULT_BOLD
                        setLineSpacing(0f, 1.35f)
                        setPadding(0, dp(2), 0, dp(2))
                        setTextColor(Color.parseColor(if (isSelected) ACCENT_DARK_TEXT else TEXT_PRIMARY))
                    })
                    row.addView(TextView(this).apply {
                        text = "${p.status.replaceFirstChar { it.uppercase() }} · ${p.mediaCount} media"
                        textSize = 11f
                        setTextColor(Color.parseColor(TEXT_SECONDARY))
                        setPadding(0, dp(2), 0, 0)
                    })
                    body.addView(row)
                }
            }
        } else {
            val modeRow = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                setPadding(0, 0, 0, dp(10))
            }
            modeRow.addView(makeModeButton("SAVE (အမြန်မှတ်)", saveMode) {
                saveMode = true
                renderView()
            })
            modeRow.addView(makeModeButton("POST (ပြန်ယူသုံး)", !saveMode) {
                saveMode = false
                renderView()
            })
            card.addView(modeRow, 1)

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
                    text = "Tap any slot to paste copied text into \"${activePost?.title ?: "New Post"}\"."
                    textSize = 12f
                    setLineSpacing(0f, 1.3f)
                    setTextColor(Color.parseColor(TEXT_SECONDARY))
                    setPadding(dp(2), 0, dp(2), dp(8))
                })
                for ((slotKey, slotLabel) in slots) {
                    val existing = activePost?.getSlot(slotKey) ?: ""
                    val btn = makeSlotCard("Paste Clipboard → $slotLabel", existing) {
                        val clip = readClipboard()
                        if (clip.isBlank()) {
                            Toast.makeText(this, "Clipboard is empty", Toast.LENGTH_SHORT).show()
                        } else {
                            PostStore.captureText(this, slotKey, clip)
                            Toast.makeText(this, "Saved → $slotLabel", Toast.LENGTH_SHORT).show()
                            renderView()
                        }
                    }
                    body.addView(btn)
                }
            } else {
                body.addView(TextView(this).apply {
                    text = "Tap to copy · Long-press to drag directly into another app."
                    textSize = 12f
                    setLineSpacing(0f, 1.3f)
                    setTextColor(Color.parseColor(TEXT_SECONDARY))
                    setPadding(dp(2), 0, dp(2), dp(8))
                })
                var count = 0
                for ((slotKey, slotLabel) in slots) {
                    val value = activePost?.getSlot(slotKey)?.trim() ?: ""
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
                        text = "Nothing saved in this post yet. Switch to SAVE to capture text."
                        textSize = 13f
                        setTextColor(Color.parseColor(TEXT_SECONDARY))
                        setPadding(dp(8), dp(24), dp(8), dp(24))
                        gravity = Gravity.CENTER
                    })
                }
            }
        }

        scroll.addView(body)
        card.addView(scroll)

        // Bottom Footer
        val footer = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
        }

        val expandBtn = TextView(this).apply {
            text = "Expand Fullscreen Studio"
            textSize = 13f
            typeface = Typeface.DEFAULT_BOLD
            gravity = Gravity.CENTER
            setTextColor(Color.WHITE)
            setPadding(dp(16), dp(12), dp(16), dp(12))
            background = GradientDrawable().apply {
                setColor(Color.parseColor(ACCENT_HEX))
                cornerRadius = dp(12).toFloat()
            }
            layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
            setOnClickListener {
                val intent = Intent(this@OverlayShelfService, MainActivity::class.java).apply {
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
                    putExtra(MainActivity.EXTRA_EXPAND_FULLSCREEN, true)
                }
                startActivity(intent)
                expanded = false
                switcherOpen = false
                clearOverlayViews()
                stopSelf()
            }
        }
        footer.addView(expandBtn)

        val closeBtn = TextView(this).apply {
            text = "✕"
            textSize = 15f
            gravity = Gravity.CENTER
            setTextColor(Color.parseColor(TEXT_SECONDARY))
            setPadding(dp(16), dp(11), dp(16), dp(11))
            background = GradientDrawable().apply {
                setColor(Color.parseColor(SUBTLE_BG))
                setStroke(dp(1), Color.parseColor(BORDER_HEX))
                cornerRadius = dp(12).toFloat()
            }
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply { setMargins(dp(8), 0, 0, 0) }
            setOnClickListener { stopSelf() }
        }
        footer.addView(closeBtn)

        card.addView(footer)
        backdrop.addView(card)
        return backdrop
    }

    private fun makeHeaderButton(label: String, onClick: () -> Unit): TextView {
        return TextView(this).apply {
            text = label
            textSize = 12f
            gravity = Gravity.CENTER
            setTextColor(Color.parseColor(TEXT_PRIMARY))
            setPadding(dp(12), dp(8), dp(12), dp(8))
            background = GradientDrawable().apply {
                setColor(Color.parseColor(SUBTLE_BG))
                setStroke(dp(1), Color.parseColor(BORDER_HEX))
                cornerRadius = dp(10).toFloat()
            }
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply { setMargins(dp(6), 0, 0, 0) }
            setOnClickListener { onClick() }
        }
    }

    private fun makeModeButton(label: String, active: Boolean, onClick: () -> Unit): TextView {
        return TextView(this).apply {
            text = label
            textSize = 12f
            typeface = Typeface.DEFAULT_BOLD
            gravity = Gravity.CENTER
            setLineSpacing(0f, 1.35f)
            setPadding(dp(10), dp(11), dp(10), dp(11))
            setTextColor(if (active) Color.WHITE else Color.parseColor(TEXT_SECONDARY))
            background = GradientDrawable().apply {
                setColor(Color.parseColor(if (active) ACCENT_HEX else SUBTLE_BG))
                cornerRadius = dp(12).toFloat()
            }
            layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f).apply {
                setMargins(dp(3), 0, dp(3), 0)
            }
            setOnClickListener { onClick() }
        }
    }

    private fun makeSlotCard(titleText: String, previewText: String, onClick: () -> Unit): View {
        val box = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(14), dp(12), dp(14), dp(12))
            background = GradientDrawable().apply {
                setColor(Color.parseColor(SUBTLE_BG))
                setStroke(dp(1), Color.parseColor(BORDER_HEX))
                cornerRadius = dp(12).toFloat()
            }
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply { setMargins(0, dp(4), 0, dp(4)) }
            setOnClickListener { onClick() }
        }
        box.addView(TextView(this).apply {
            text = titleText
            textSize = 13f
            typeface = Typeface.DEFAULT_BOLD
            setTextColor(Color.parseColor(ACCENT_DARK_TEXT))
            setPadding(0, dp(1), 0, dp(2))
        })
        if (previewText.isNotBlank()) {
            box.addView(TextView(this).apply {
                text = previewText.trim()
                textSize = 12f
                maxLines = 2
                setLineSpacing(0f, 1.38f)
                setTextColor(Color.parseColor(TEXT_PRIMARY))
                setPadding(0, dp(4), 0, dp(2))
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
