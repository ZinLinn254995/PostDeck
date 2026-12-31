package com.postdeck.studio

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject
import java.io.File

data class NativePostRecord(
    val id: String,
    val title: String,
    val hook: String = "",
    val caption: String = "",
    val hashtags: String = "",
    val firstComment: String = "",
    val script: String = "",
    val imagePrompt: String = "",
    val videoPrompt: String = "",
    val status: String = "idea",
    val mediaCount: Int = 0,
    val updatedAt: Long = System.currentTimeMillis()
) {
    fun getSlot(slot: String): String = when (slot) {
        "title" -> title
        "hook" -> hook
        "caption" -> caption
        "hashtags" -> hashtags
        "firstComment" -> firstComment
        "script" -> script
        "imagePrompt" -> imagePrompt
        "videoPrompt" -> videoPrompt
        else -> ""
    }

    fun withSlot(slot: String, value: String): NativePostRecord {
        val now = System.currentTimeMillis()
        return when (slot) {
            "title" -> copy(title = value, updatedAt = now)
            "hook" -> copy(hook = value, updatedAt = now)
            "hashtags" -> copy(hashtags = value, updatedAt = now)
            "caption" -> copy(
                caption = if (caption.isBlank()) value else "$caption\n$value",
                updatedAt = now
            )
            "firstComment" -> copy(
                firstComment = if (firstComment.isBlank()) value else "$firstComment\n$value",
                updatedAt = now
            )
            "script" -> copy(
                script = if (script.isBlank()) value else "$script\n$value",
                updatedAt = now
            )
            "imagePrompt" -> copy(
                imagePrompt = if (imagePrompt.isBlank()) value else "$imagePrompt\n\n$value",
                updatedAt = now
            )
            "videoPrompt" -> copy(
                videoPrompt = if (videoPrompt.isBlank()) value else "$videoPrompt\n\n$value",
                updatedAt = now
            )
            else -> this
        }
    }

    fun toJson(): JSONObject = JSONObject().apply {
        put("id", id)
        put("title", title)
        put("hook", hook)
        put("caption", caption)
        put("hashtags", hashtags)
        put("firstComment", firstComment)
        put("script", script)
        put("imagePrompt", imagePrompt)
        put("videoPrompt", videoPrompt)
        put("status", status)
        put("mediaCount", mediaCount)
        put("updatedAt", updatedAt)
    }

    companion object {
        fun fromJson(obj: JSONObject): NativePostRecord = NativePostRecord(
            id = obj.optString("id", "post_${System.currentTimeMillis()}"),
            title = obj.optString("title", "Untitled Draft"),
            hook = obj.optString("hook", ""),
            caption = obj.optString("caption", ""),
            hashtags = obj.optString("hashtags", ""),
            firstComment = obj.optString("firstComment", ""),
            script = obj.optString("script", ""),
            imagePrompt = obj.optString("imagePrompt", ""),
            videoPrompt = obj.optString("videoPrompt", ""),
            status = obj.optString("status", "idea"),
            mediaCount = obj.optInt("mediaCount", 0),
            updatedAt = obj.optLong("updatedAt", System.currentTimeMillis())
        )
    }
}

/**
 * Single persisted store shared between MainActivity (Fullscreen Studio) and
 * OverlayShelfService (Floating Bubble), so the Bubble can create posts, switch
 * posts, save captured text, and reuse content even when the Studio is closed.
 */
object PostStore {
    private const val FILE_NAME = "postdeck_native_posts.json"

    @Volatile
    var posts: MutableList<NativePostRecord> = mutableListOf()
        private set

    @Volatile
    var activePostId: String = ""
        private set

    @Volatile
    var onStateChangedForWeb: ((activeId: String, postsJson: String) -> Unit)? = null

    @Volatile
    var onCapturedForWeb: ((postId: String, slot: String, text: String) -> Unit)? = null

    @Volatile
    var onCreatedPostForWeb: ((postJson: String) -> Unit)? = null

    @Volatile
    var onSelectedPostForWeb: ((postId: String) -> Unit)? = null

    fun ensureLoaded(context: Context) {
        if (posts.isNotEmpty()) return
        synchronized(this) {
            if (posts.isNotEmpty()) return
            try {
                val file = File(context.filesDir, FILE_NAME)
                if (file.exists()) {
                    val root = JSONObject(file.readText())
                    activePostId = root.optString("activePostId", "")
                    val arr = root.optJSONArray("posts") ?: JSONArray()
                    val loaded = mutableListOf<NativePostRecord>()
                    for (i in 0 until arr.length()) {
                        loaded.add(NativePostRecord.fromJson(arr.getJSONObject(i)))
                    }
                    posts = loaded
                }
            } catch (_: Exception) {
                // Keep empty list if file cannot be parsed
            }
            if (activePostId.isBlank() && posts.isNotEmpty()) {
                activePostId = posts[0].id
            }
        }
    }

    private fun persist(context: Context) {
        try {
            val arr = JSONArray()
            synchronized(this) {
                for (p in posts) arr.put(p.toJson())
            }
            val root = JSONObject().apply {
                put("activePostId", activePostId)
                put("posts", arr)
            }
            File(context.filesDir, FILE_NAME).writeText(root.toString())
        } catch (_: Exception) {
        }
    }

    fun getActivePost(): NativePostRecord? {
        synchronized(this) {
            return posts.firstOrNull { it.id == activePostId } ?: posts.firstOrNull()
        }
    }

    fun replaceFromWeb(context: Context, jsonArrayStr: String, newActiveId: String) {
        synchronized(this) {
            try {
                val arr = JSONArray(jsonArrayStr)
                val next = mutableListOf<NativePostRecord>()
                for (i in 0 until arr.length()) {
                    next.add(NativePostRecord.fromJson(arr.getJSONObject(i)))
                }
                posts = next
                activePostId = when {
                    newActiveId.isNotBlank() && posts.any { it.id == newActiveId } -> newActiveId
                    posts.isNotEmpty() -> posts[0].id
                    else -> ""
                }
                persist(context)
            } catch (_: Exception) {
            }
        }
    }

    fun createPost(context: Context, rawTitle: String): NativePostRecord {
        val cleanTitle = rawTitle.trim().ifBlank { "Quick Post ${posts.size + 1}" }
        val now = System.currentTimeMillis()
        val created = NativePostRecord(
            id = "post_${now}_${(100..999).random()}",
            title = cleanTitle,
            status = "idea",
            updatedAt = now
        )
        synchronized(this) {
            posts.add(0, created)
            activePostId = created.id
            persist(context)
        }
        onCreatedPostForWeb?.invoke(created.toJson().toString())
        return created
    }

    fun selectPost(context: Context, postId: String) {
        synchronized(this) {
            if (posts.any { it.id == postId }) {
                activePostId = postId
                persist(context)
            }
        }
        onSelectedPostForWeb?.invoke(postId)
    }

    fun captureText(context: Context, slot: String, text: String): NativePostRecord {
        val target = getActivePost() ?: createPost(
            context,
            if (slot == "title") text.take(40) else "Quick Draft"
        )
        val updated = target.withSlot(slot, text)
        synchronized(this) {
            val idx = posts.indexOfFirst { it.id == target.id }
            if (idx >= 0) {
                posts[idx] = updated
                posts.sortByDescending { it.updatedAt }
            } else {
                posts.add(0, updated)
            }
            activePostId = updated.id
            persist(context)
        }
        onCapturedForWeb?.invoke(updated.id, slot, text)
        return updated
    }

    fun exportAllJson(): String {
        val arr = JSONArray()
        synchronized(this) {
            for (p in posts) arr.put(p.toJson())
        }
        return JSONObject().apply {
            put("activePostId", activePostId)
            put("posts", arr)
        }.toString()
    }
}
