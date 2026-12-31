import { ProjectItem } from './types';
import { getMediaBlob } from './db';

interface NativeAndroidBridge {
  isOverlayGranted?: () => boolean;
  isOverlayHost?: () => boolean;
  requestOverlayPermission?: () => void;
  openAppSettings?: () => void;
  minimizeOverlay?: () => void;
  collapseToBubble?: (openDialog: boolean) => void;
  expandFullscreen?: () => void;
  closeOverlay?: () => void;
  copyText?: (text: string) => void;
  readClipboard?: () => string;
  shareMediaBase64?: (base64: string, fileName: string, mimeType: string) => void;
  saveMediaBase64?: (base64: string, fileName: string, mimeType: string) => void;
}

declare global {
  interface Window {
    AndroidBridge?: NativeAndroidBridge;
    __postdeckReceiveSharedText?: (text: string) => void;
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

export function isAndroidOverlayHost(): boolean {
  try {
    return Boolean(window.AndroidBridge?.isOverlayHost?.());
  } catch {
    return false;
  }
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

export function minimizeNativeOverlay(): boolean {
  if (!window.AndroidBridge?.minimizeOverlay) return false;
  window.AndroidBridge.minimizeOverlay();
  return true;
}

export function collapseToNativeBubble(openDialog = false): boolean {
  if (!window.AndroidBridge?.collapseToBubble) return false;
  if (!isNativeOverlayGranted()) {
    window.AndroidBridge.requestOverlayPermission?.();
    return false;
  }
  window.AndroidBridge.collapseToBubble(openDialog);
  return true;
}

export function expandToNativeFullscreen(): boolean {
  if (!window.AndroidBridge?.expandFullscreen) return false;
  window.AndroidBridge.expandFullscreen();
  return true;
}

export function closeNativeOverlay(): boolean {
  if (!window.AndroidBridge?.closeOverlay) return false;
  window.AndroidBridge.closeOverlay();
  return true;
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
  if (window.AndroidBridge?.readClipboard) {
    try {
      return (window.AndroidBridge.readClipboard() || '').trim();
    } catch {
      // Fallback below
    }
  }
  try {
    return (await navigator.clipboard.readText()).trim();
  } catch {
    return '';
  }
}

async function resolveMediaBlob(item: ProjectItem): Promise<Blob | null> {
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

export async function copyMediaImageToClipboard(
  item: ProjectItem
): Promise<'copied' | 'unsupported' | 'failed'> {
  if (item.kind !== 'image') return 'unsupported';
  const blob = await resolveMediaBlob(item);
  if (!blob) return 'failed';
  if (typeof ClipboardItem === 'undefined' || !navigator.clipboard?.write) {
    return 'unsupported';
  }
  try {
    const pngBlob = blob.type === 'image/png' ? blob : await convertBlobToPng(blob);
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': pngBlob })]);
    return 'copied';
  } catch {
    return 'unsupported';
  }
}

export async function shareOrDownloadMedia(
  item: ProjectItem
): Promise<'shared' | 'downloaded' | 'failed'> {
  const blob = await resolveMediaBlob(item);
  if (!blob) return 'failed';

  const fileName = item.fileName || `media_${item.id}.${item.kind === 'video' ? 'mp4' : 'jpg'}`;
  const mimeType = item.mimeType || blob.type || (item.kind === 'video' ? 'video/mp4' : 'image/jpeg');

  if (window.AndroidBridge?.shareMediaBase64) {
    try {
      const b64 = await blobToBase64(blob);
      window.AndroidBridge.shareMediaBase64(b64, fileName, mimeType);
      return 'shared';
    } catch {
      return 'failed';
    }
  }

  const file = new File([blob], fileName, { type: mimeType });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: item.label || fileName });
      return 'shared';
    } catch (err) {
      if ((err as DOMException)?.name === 'AbortError') return 'shared';
    }
  }

  return triggerDownload(blob, fileName);
}

export async function saveToGalleryOrDownload(
  item: ProjectItem
): Promise<'saved' | 'downloaded' | 'failed'> {
  const blob = await resolveMediaBlob(item);
  if (!blob) return 'failed';

  const fileName = item.fileName || `media_${item.id}.${item.kind === 'video' ? 'mp4' : 'jpg'}`;
  const mimeType = item.mimeType || blob.type || (item.kind === 'video' ? 'video/mp4' : 'image/jpeg');

  if (window.AndroidBridge?.saveMediaBase64) {
    try {
      const b64 = await blobToBase64(blob);
      window.AndroidBridge.saveMediaBase64(b64, fileName, mimeType);
      return 'saved';
    } catch {
      return 'failed';
    }
  }

  return triggerDownload(blob, fileName);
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
