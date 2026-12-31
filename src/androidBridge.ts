import { CaptureSlot, MediaItem, PlatformId, SimulationPost } from './types';
import { getMediaBlob } from './db';

export interface NativePostPayload {
  id: string;
  title: string;
  hook: string;
  caption: string;
  hashtags: string;
  firstComment: string;
  script: string;
  imagePrompt: string;
  videoPrompt: string;
  status: string;
  mediaCount: number;
  updatedAt: number;
}

interface NativeAndroidBridge {
  isOverlayGranted?: () => boolean;
  requestOverlayPermission?: () => void;
  openAppSettings?: () => void;
  collapseToBubble?: (openDialog: boolean) => void;
  closeOverlay?: () => void;
  syncAllPosts?: (postsJsonArray: string, activePostId: string) => void;
  copyText?: (text: string) => void;
  shareMediaBase64?: (
    base64: string,
    fileName: string,
    mimeType: string,
    targetPackage: string
  ) => void;
  pinMediaBase64?: (base64: string, fileName: string, mimeType: string) => void;
}

declare global {
  interface Window {
    AndroidBridge?: NativeAndroidBridge;
    __postdeckNativeHydrate?: (payloadJson: string) => void;
    __postdeckNativeCapture?: (postId: string, slot: CaptureSlot, text: string) => void;
    __postdeckNativeCreatePost?: (postJson: string) => void;
    __postdeckNativeSelectPost?: (postId: string) => void;
    __postdeckReceiveSharedFile?: (
      fileName: string,
      mimeType: string,
      base64: string
    ) => void;
  }
}

export function isRunningInAndroidApk(): boolean {
  return typeof window !== 'undefined' && Boolean(window.AndroidBridge);
}

export function isNativeOverlayGranted(): boolean {
  try {
    return Boolean(window.AndroidBridge?.isOverlayGranted?.());
  } catch {
    return false;
  }
}

export function requestOverlayPermission(): boolean {
  if (!window.AndroidBridge?.requestOverlayPermission) return false;
  window.AndroidBridge.requestOverlayPermission();
  return true;
}

export function openAppPermissionSettings(): boolean {
  if (!window.AndroidBridge?.openAppSettings) return false;
  window.AndroidBridge.openAppSettings();
  return true;
}

/**
 * Folds the fullscreen Android Studio directly into the single system Floating Bubble.
 */
export function collapseToNativeBubble(openDialog = false): boolean {
  if (!window.AndroidBridge?.collapseToBubble) return false;
  if (!isNativeOverlayGranted()) {
    window.AndroidBridge.requestOverlayPermission?.();
    return false;
  }
  window.AndroidBridge.collapseToBubble(openDialog);
  return true;
}

export function closeNativeOverlay(): boolean {
  if (!window.AndroidBridge?.closeOverlay) return false;
  window.AndroidBridge.closeOverlay();
  return true;
}

export function syncAllPostsToNative(
  posts: SimulationPost[],
  activePostId: string
): void {
  if (!window.AndroidBridge?.syncAllPosts) return;
  try {
    const compact: NativePostPayload[] = posts.map((post) => ({
      id: post.id,
      title: post.title,
      hook: post.hook,
      caption: post.caption,
      hashtags: post.hashtags,
      firstComment: post.firstComment,
      script: post.script,
      imagePrompt: post.prompts.find((p) => p.kind === 'image')?.text ?? '',
      videoPrompt: post.prompts.find((p) => p.kind === 'video')?.text ?? '',
      status: post.status,
      mediaCount: post.media.length,
      updatedAt: post.updatedAt,
    }));
    window.AndroidBridge.syncAllPosts(JSON.stringify(compact), activePostId);
  } catch {
    // Ignore serialization errors
  }
}

export async function copyPlainText(text: string): Promise<boolean> {
  if (!text) return false;
  if (window.AndroidBridge?.copyText) {
    window.AndroidBridge.copyText(text);
    return true;
  }
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch {
      return false;
    }
  }
}

export async function readClipboardText(): Promise<string> {
  try {
    return await navigator.clipboard.readText();
  } catch {
    return '';
  }
}

async function resolveMediaBlob(item: MediaItem): Promise<Blob | null> {
  if (item.hasBlob) {
    return await getMediaBlob(item.id);
  }
  if (item.staticUrl) {
    try {
      const res = await fetch(item.staticUrl);
      if (res.ok) return await res.blob();
    } catch {
      return null;
    }
  }
  return null;
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = String(reader.result || '');
      const idx = result.indexOf(',');
      resolve(idx >= 0 ? result.slice(idx + 1) : result);
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

function platformToPackage(platform?: PlatformId): string {
  if (platform === 'tiktok') return 'com.zhiliaoapp.musically';
  if (platform === 'facebook') return 'com.facebook.katana';
  if (platform === 'youtube') return 'com.google.android.youtube';
  return '';
}

export async function copyMediaImageToClipboard(
  item: MediaItem
): Promise<'copied' | 'unsupported' | 'failed'> {
  if (item.kind !== 'image') return 'unsupported';
  const blob = await resolveMediaBlob(item);
  if (!blob) return 'failed';
  if (typeof ClipboardItem === 'undefined' || !navigator.clipboard?.write) {
    return 'unsupported';
  }
  try {
    let pngBlob = blob;
    if (blob.type !== 'image/png') {
      pngBlob = await convertBlobToPng(blob);
    }
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': pngBlob })]);
    return 'copied';
  } catch {
    return 'unsupported';
  }
}

function convertBlobToPng(blob: Blob): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        URL.revokeObjectURL(url);
        reject(new Error('No 2D context'));
        return;
      }
      ctx.drawImage(img, 0, 0);
      canvas.toBlob((out) => {
        URL.revokeObjectURL(url);
        if (out) resolve(out);
        else reject(new Error('PNG conversion failed'));
      }, 'image/png');
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Image load failed'));
    };
    img.src = url;
  });
}

export async function shareOrDownloadMedia(
  item: MediaItem,
  targetPlatform?: PlatformId
): Promise<'shared' | 'downloaded' | 'failed'> {
  const blob = await resolveMediaBlob(item);
  if (!blob) return 'failed';

  if (window.AndroidBridge?.shareMediaBase64) {
    try {
      const b64 = await blobToBase64(blob);
      window.AndroidBridge.shareMediaBase64(
        b64,
        item.fileName,
        item.mimeType || blob.type,
        platformToPackage(targetPlatform)
      );
      return 'shared';
    } catch {
      return 'failed';
    }
  }

  const file = new File([blob], item.fileName, { type: item.mimeType || blob.type });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: item.label });
      return 'shared';
    } catch (err) {
      if ((err as DOMException)?.name === 'AbortError') return 'shared';
    }
  }

  return triggerDownload(blob, item.fileName);
}

export async function pinTopOrDownloadMedia(
  item: MediaItem
): Promise<'pinned' | 'downloaded' | 'failed'> {
  const blob = await resolveMediaBlob(item);
  if (!blob) return 'failed';

  if (window.AndroidBridge?.pinMediaBase64) {
    try {
      const b64 = await blobToBase64(blob);
      window.AndroidBridge.pinMediaBase64(
        b64,
        item.fileName,
        item.mimeType || blob.type
      );
      return 'pinned';
    } catch {
      return 'failed';
    }
  }

  return triggerDownload(blob, item.fileName);
}

function triggerDownload(blob: Blob, fileName: string): 'downloaded' {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
  return 'downloaded';
}
