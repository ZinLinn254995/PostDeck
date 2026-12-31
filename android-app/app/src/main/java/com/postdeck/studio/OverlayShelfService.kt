package com.postdeck.studio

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
import android.graphics.drawable.GradientDrawable
import android.os.Build
import android.os.IBinder
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.WindowManager
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import android.widget.Toast

class OverlayShelfService : Service() {

    private lateinit var windowManager: WindowManager
    private var rootView: View? = null
    private var layoutParams: WindowManager.LayoutParams? = null
    private var expanded = false
    private var saveMode = true

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate()
        windowManager = getSystemService(Context.WINDOW_SERVICE) as WindowManager
        startForegroundNotification()
        renderView()
    }

    override fun onDestroy() {
        rootView?.let {
            try {
                windowManager.removeView(it)
            } catch (_: Exception) {
            }
        }
        rootView = null
        super.onDestroy()
    }

    private fun startForegroundNotification() {
        val channelId = "postdeck_overlay"
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                channelId,
                "PostDeck Overlay Shelf",
                NotificationManager.IMPORTANCE_LOW
            )
            val nm = getSystemService(NotificationManager::class.java)
            nm.createNotificationChannel(channel)
            val notification = Notification.Builder(this, channelId)
                .setContentTitle("PostDeck Overlay Shelf")
                .setContentText("Tap edge tab to capture or copy post assets")
                .setSmallIcon(android.R.drawable.ic_menu_edit)
                .build()
            startForeground(101, notification)
        }
    }

    private fun dp(value: Int): Int = (value * resources.displayMetrics.density).toInt()

    private fun renderView() {
        rootView?.let {
            try {
                windowManager.removeView(it)
            } catch (_: Exception) {
            }
        }

        val overlayType = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
        } else {
            @Suppress("DEPRECATION")
            WindowManager.LayoutParams.TYPE_PHONE
        }

        val params = layoutParams ?: WindowManager.LayoutParams(
            WindowManager.LayoutParams.WRAP_CONTENT,
            WindowManager.LayoutParams.WRAP_CONTENT,
            overlayType,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE,
            PixelFormat.TRANSLUCENT
        ).apply {
            gravity = Gravity.TOP or Gravity.END
            x = 0
            y = dp(180)
        }
        layoutParams = params

        val view = if (expanded) buildShelfView() else buildEdgeTabView()
        rootView = view
        windowManager.addView(view, params)
    }

    @SuppressLint("ClickableViewAccessibility")
    private fun buildEdgeTabView(): View {
        val tab = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            setPadding(dp(8), dp(14), dp(8), dp(14))
            background = GradientDrawable().apply {
                setColor(Color.parseColor("#E616181F"))
                setStroke(dp(1), Color.parseColor("#F59E0B"))
                cornerRadii = floatArrayOf(
                    dp(12).toFloat(), dp(12).toFloat(),
                    0f, 0f,
                    0f, 0f,
                    dp(12).toFloat(), dp(12).toFloat()
                )
            }
        }

        val label = TextView(this).apply {
            text = if (saveMode) "SAVE" else "POST"
            textSize = 10f
            setTextColor(Color.parseColor("#F59E0B"))
        }
        tab.addView(label)

        var startY = 0
        var startTouchY = 0f
        var moved = false

        tab.setOnTouchListener { _, event ->
            val p = layoutParams ?: return@setOnTouchListener false
            when (event.action) {
                MotionEvent.ACTION_DOWN -> {
                    startY = p.y
                    startTouchY = event.rawY
                    moved = false
                    true
                }
                MotionEvent.ACTION_MOVE -> {
                    val dy = (event.rawY - startTouchY).toInt()
                    if (kotlin.math.abs(dy) > dp(6)) moved = true
                    if (moved) {
                        p.y = (startY + dy).coerceAtLeast(dp(48))
                        windowManager.updateViewLayout(tab, p)
                    }
                    true
                }
                MotionEvent.ACTION_UP -> {
                    if (!moved) {
                        expanded = true
                        renderView()
                    }
                    true
                }
                else -> false
            }
        }
        return tab
    }

    private fun buildShelfView(): View {
        val container = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(10), dp(10), dp(10), dp(10))
            background = GradientDrawable().apply {
                setColor(Color.parseColor("#F214161B"))
                setStroke(dp(1), Color.parseColor("#323642"))
                cornerRadius = dp(16).toFloat()
            }
        }

        // Header
        val header = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
        }

        val title = TextView(this).apply {
            text = OverlayState.activePost.title.ifBlank { "PostDeck" }
            textSize = 12f
            setTextColor(Color.WHITE)
            maxLines = 1
            layoutParams = LinearLayout.LayoutParams(dp(170), LinearLayout.LayoutParams.WRAP_CONTENT)
        }
        header.addView(title)

        val collapseBtn = makeSmallButton("—") {
            expanded = false
            renderView()
        }
        header.addView(collapseBtn)

        val closeBtn = makeSmallButton("✕") {
            stopSelf()
        }
        header.addView(closeBtn)
        container.addView(header)

        // SAVE / POST Switcher
        val modeRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            setPadding(0, dp(8), 0, dp(8))
        }
        modeRow.addView(makeModeButton("SAVE", saveMode) {
            saveMode = true
            renderView()
        })
        modeRow.addView(makeModeButton("POST", !saveMode) {
            saveMode = false
            renderView()
        })
        container.addView(modeRow)

        val scroll = ScrollView(this).apply {
            layoutParams = LinearLayout.LayoutParams(dp(236), dp(260))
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
            for ((slotKey, slotLabel) in slots) {
                val btn = makeSlotRow("Paste → $slotLabel") {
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
            for ((slotKey, slotLabel) in slots) {
                val value = OverlayState.getSlotValue(slotKey).trim()
                if (value.isNotEmpty()) {
                    val preview = if (value.length > 34) value.take(34) + "…" else value
                    val btn = makeSlotRow("$slotLabel: $preview") {
                        copyToClipboard(value)
                        Toast.makeText(this, "Copied $slotLabel", Toast.LENGTH_SHORT).show()
                    }
                    // Long press initiates system-wide Drag & Drop on tablets / supported apps
                    btn.setOnLongClickListener { v ->
                        val data = ClipData.newPlainText(slotLabel, value)
                        val shadow = View.DragShadowBuilder(v)
                        v.startDragAndDrop(data, shadow, null, View.DRAG_FLAG_GLOBAL)
                        true
                    }
                    body.addView(btn)
                }
            }
        }

        scroll.addView(body)
        container.addView(scroll)

        // Open full Studio button
        val openAppBtn = TextView(this).apply {
            text = "Open PostDeck Studio"
            textSize = 11f
            gravity = Gravity.CENTER
            setTextColor(Color.parseColor("#F59E0B"))
            setPadding(dp(8), dp(8), dp(8), dp(4))
            setOnClickListener {
                val intent = Intent(this@OverlayShelfService, MainActivity::class.java).apply {
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
                }
                startActivity(intent)
                expanded = false
                renderView()
            }
        }
        container.addView(openAppBtn)

        return container
    }

    private fun makeSmallButton(label: String, onClick: () -> Unit): TextView {
        return TextView(this).apply {
            text = label
            textSize = 13f
            gravity = Gravity.CENTER
            setTextColor(Color.parseColor("#A1A6B3"))
            setPadding(dp(8), dp(4), dp(8), dp(4))
            setOnClickListener { onClick() }
        }
    }

    private fun makeModeButton(label: String, active: Boolean, onClick: () -> Unit): TextView {
        return TextView(this).apply {
            text = label
            textSize = 11f
            gravity = Gravity.CENTER
            setPadding(dp(8), dp(6), dp(8), dp(6))
            setTextColor(if (active) Color.BLACK else Color.parseColor("#A1A6B3"))
            background = GradientDrawable().apply {
                setColor(if (active) Color.parseColor("#F59E0B") else Color.parseColor("#1D2028"))
                cornerRadius = dp(8).toFloat()
            }
            layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f).apply {
                setMargins(dp(2), 0, dp(2), 0)
            }
            setOnClickListener { onClick() }
        }
    }

    private fun makeSlotRow(textValue: String, onClick: () -> Unit): TextView {
        return TextView(this).apply {
            text = textValue
            textSize = 11f
            setTextColor(Color.parseColor("#E5E7EB"))
            setPadding(dp(10), dp(9), dp(10), dp(9))
            background = GradientDrawable().apply {
                setColor(Color.parseColor("#1C1F27"))
                setStroke(dp(1), Color.parseColor("#2A2E38"))
                cornerRadius = dp(8).toFloat()
            }
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply {
                setMargins(0, dp(3), 0, dp(3))
            }
            setOnClickListener { onClick() }
        }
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
