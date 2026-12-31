# Keep AndroidBridge JavascriptInterface methods
-keepclassmembers class com.postdeck.studio.MainActivity$WebAppBridge {
    @android.webkit.JavascriptInterface <methods>;
}
