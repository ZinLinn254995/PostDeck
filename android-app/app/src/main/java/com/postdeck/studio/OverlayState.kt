package com.postdeck.studio

import org.json.JSONObject

data class ActivePostSnapshot(
    val id: String = "",
    val title: String = "PostDeck",
    val hook: String = "",
    val caption: String = "",
    val hashtags: String = "",
    val firstComment: String = "",
    val script: String = "",
    val imagePrompt: String = "",
    val videoPrompt: String = "",
    val mediaCount: Int = 0
)

object OverlayState {
    @Volatile
    var activePost: ActivePostSnapshot = ActivePostSnapshot()

    @Volatile
    var onCapturedText: ((slot: String, text: String) -> Unit)? = null

    fun updateFromJson(json: String) {
        try {
            val obj = JSONObject(json)
            activePost = ActivePostSnapshot(
                id = obj.optString("id", ""),
                title = obj.optString("title", "PostDeck"),
                hook = obj.optString("hook", ""),
                caption = obj.optString("caption", ""),
                hashtags = obj.optString("hashtags", ""),
                firstComment = obj.optString("firstComment", ""),
                script = obj.optString("script", ""),
                imagePrompt = obj.optString("imagePrompt", ""),
                videoPrompt = obj.optString("videoPrompt", ""),
                mediaCount = obj.optInt("mediaCount", 0)
            )
        } catch (_: Exception) {
            // Ignore malformed sync payloads
        }
    }

    fun getSlotValue(slot: String): String = when (slot) {
        "title" -> activePost.title
        "hook" -> activePost.hook
        "caption" -> activePost.caption
        "hashtags" -> activePost.hashtags
        "firstComment" -> activePost.firstComment
        "script" -> activePost.script
        "imagePrompt" -> activePost.imagePrompt
        "videoPrompt" -> activePost.videoPrompt
        else -> ""
    }
}
