package com.postdeck.studio

import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.webkit.ValueCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity

/**
 * Tiny translucent helper Activity that lets the floating Bubble Dialog WebView
 * open Android's system Gallery/File picker for images and videos without leaving the overlay.
 */
class FilePickerActivity : AppCompatActivity() {

    companion object {
        @Volatile
        var pendingCallback: ValueCallback<Array<Uri>>? = null
    }

    private val pickerLauncher =
        registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
            val cb = pendingCallback
            pendingCallback = null
            if (cb != null) {
                val uris = mutableListOf<Uri>()
                val data = result.data
                if (result.resultCode == RESULT_OK && data != null) {
                    val clip = data.clipData
                    if (clip != null) {
                        for (i in 0 until clip.itemCount) {
                            clip.getItemAt(i).uri?.let { uris.add(it) }
                        }
                    } else {
                        data.data?.let { uris.add(it) }
                    }
                }
                cb.onReceiveValue(if (uris.isEmpty()) null else uris.toTypedArray())
            }
            finish()
        }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        if (pendingCallback == null) {
            finish()
            return
        }
        val intent = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
            addCategory(Intent.CATEGORY_OPENABLE)
            type = "*/*"
            putExtra(Intent.EXTRA_MIME_TYPES, arrayOf("image/*", "video/*"))
            putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true)
        }
        try {
            pickerLauncher.launch(intent)
        } catch (_: Exception) {
            pendingCallback?.onReceiveValue(null)
            pendingCallback = null
            finish()
        }
    }

    override fun onDestroy() {
        // Ensure callback is never left hanging if activity is killed unexpectedly
        if (isFinishing) {
            pendingCallback?.onReceiveValue(null)
            pendingCallback = null
        }
        super.onDestroy()
    }
}
