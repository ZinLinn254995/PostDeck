import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  ClipboardPaste,
  Copy,
  Download,
  ExternalLink,
  GripVertical,
  Image as ImageIcon,
  Plus,
  Share2,
  Upload,
  X,
} from 'lucide-react';
import {
  AppSettings,
  CaptureSlot,
  MediaItem,
  OverlayPurpose,
  OverlayViewMode,
  PlatformId,
  SimulationPost,
} from '../types';
import { Translations } from '../i18n';
import {
  isRunningInAndroidApk,
  openNativeOverlay,
  readClipboardText,
} from '../androidBridge';
import { MediaThumb } from './MediaThumb';

interface OverlayShelfProps {
  mode: OverlayViewMode;
  purpose: OverlayPurpose;
  settings: AppSettings;
  posts: SimulationPost[];
  activePost: SimulationPost | null;
  t: Translations;
  onChangeMode: (mode: OverlayViewMode) => void;
  onChangePurpose: (purpose: OverlayPurpose) => void;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onSelectPost: (postId: string) => void;
  onCreateQuickPost: (title: string) => void;
  onCaptureText: (slot: CaptureSlot, text: string) => void;
  onAddFiles: (files: FileList | File[]) => void;
  onCopy: (text: string, label: string) => void;
  onCopyImage: (item: MediaItem) => void;
  onShareMedia: (item: MediaItem, platform?: PlatformId) => void;
  onPinOrDownload: (item: MediaItem) => void;
  onNotify: (msg: string) => void;
}

const CAPTURE_SLOTS: CaptureSlot[] = [
  'title',
  'hook',
  'caption',
  'hashtags',
  'firstComment',
  'script',
  'imagePrompt',
  'videoPrompt',
];

const BUBBLE_SIZE = 56;
const EDGE_MARGIN = 12;

export function OverlayShelf({
  mode,
  purpose,
  settings,
  posts,
  activePost,
  t,
  onChangeMode,
  onChangePurpose,
  onUpdateSettings,
  onSelectPost,
  onCreateQuickPost,
  onCaptureText,
  onAddFiles,
  onCopy,
  onCopyImage,
  onShareMedia,
  onPinOrDownload,
  onNotify,
}: OverlayShelfProps) {
  const [selectedSlot, setSelectedSlot] = useState<CaptureSlot>('script');
  const [captureInput, setCaptureInput] = useState('');
  const [quickTitle, setQuickTitle] = useState('');
  const [isDroppingFiles, setIsDroppingFiles] = useState(false);

  /* Messenger Chat Head bubble drag state */
  const [bubblePos, setBubblePos] = useState<{ x: number; y: number }>(() => {
    const w = typeof window !== 'undefined' ? window.innerWidth : 400;
    const h = typeof window !== 'undefined' ? window.innerHeight : 760;
    return {
      x: settings.overlaySide === 'left' ? EDGE_MARGIN : Math.max(EDGE_MARGIN, w - BUBBLE_SIZE - EDGE_MARGIN),
      y: Math.round((h * settings.overlayEdgeY) / 100),
    };
  });
  const [isDraggingBubble, setIsDraggingBubble] = useState(false);
  const [overCloseZone, setOverCloseZone] = useState(false);
  const [snapping, setSnapping] = useState(false);
  const dragRef = useRef<{
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    moved: boolean;
  } | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  /* Keep bubble inside viewport on tablet rotation / window resize */
  useEffect(() => {
    const onResize = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      setBubblePos((prev) => ({
        x:
          settings.overlaySide === 'left'
            ? EDGE_MARGIN
            : Math.max(EDGE_MARGIN, w - BUBBLE_SIZE - EDGE_MARGIN),
        y: Math.min(Math.max(48, prev.y), Math.max(48, h - BUBBLE_SIZE - 76)),
      }));
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [settings.overlaySide]);

  if (mode === 'hidden') return null;

  const inApk = isRunningInAndroidApk();

  const handleBubblePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setSnapping(false);
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      originX: bubblePos.x,
      originY: bubblePos.y,
      moved: false,
    };
  };

  const handleBubblePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    if (!drag.moved && Math.hypot(dx, dy) > 6) {
      drag.moved = true;
      setIsDraggingBubble(true);
    }
    if (drag.moved) {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const nextX = Math.min(Math.max(4, drag.originX + dx), Math.max(4, w - BUBBLE_SIZE - 4));
      const nextY = Math.min(Math.max(16, drag.originY + dy), Math.max(16, h - BUBBLE_SIZE - 12));
      setBubblePos({ x: nextX, y: nextY });

      const cx = nextX + BUBBLE_SIZE / 2;
      const cy = nextY + BUBBLE_SIZE / 2;
      const targetX = w / 2;
      const targetY = h - 76;
      setOverCloseZone(Math.hypot(cx - targetX, cy - targetY) < 76);
    }
  };

  const handleBubblePointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current;
    dragRef.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    if (drag && drag.moved) {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const cx = bubblePos.x + BUBBLE_SIZE / 2;
      const cy = bubblePos.y + BUBBLE_SIZE / 2;
      const hitClose = Math.hypot(cx - w / 2, cy - (h - 76)) < 76;
      setIsDraggingBubble(false);
      setOverCloseZone(false);

      if (hitClose) {
        onChangeMode('hidden');
        onNotify('Bubble closed — reopen from Settings or top button');
        return;
      }

      const snapLeft = cx < w / 2;
      const snapX = snapLeft ? EDGE_MARGIN : Math.max(EDGE_MARGIN, w - BUBBLE_SIZE - EDGE_MARGIN);
      const clampedY = Math.min(Math.max(52, bubblePos.y), Math.max(52, h - BUBBLE_SIZE - 80));
      setSnapping(true);
      setBubblePos({ x: snapX, y: clampedY });
      onUpdateSettings({
        overlaySide: snapLeft ? 'left' : 'right',
        overlayEdgeY: Math.round((clampedY / Math.max(1, h)) * 100),
      });
    } else {
      setIsDraggingBubble(false);
      setOverCloseZone(false);
      onChangeMode('dialog');
    }
  };

  /* 1. FACEBOOK MESSENGER CHAT HEAD CIRCLE BUBBLE + BOTTOM CLOSE DROP TARGET */
  if (mode === 'bubble') {
    return (
      <>
        {isDraggingBubble && (
          <div className="pointer-events-none fixed inset-x-0 bottom-0 z-[72] flex items-end justify-center pb-10">
            <div
              className={`flex h-16 w-16 items-center justify-center rounded-full border-2 text-white shadow-2xl transition-transform duration-150 ${
                overCloseZone
                  ? 'scale-120 border-red-300 bg-red-600'
                  : 'scale-100 border-zinc-400 bg-[#1a1d24]/90'
              }`}
            >
              <X className="h-7 w-7" />
            </div>
          </div>
        )}

        <button
          type="button"
          onPointerDown={handleBubblePointerDown}
          onPointerMove={handleBubblePointerMove}
          onPointerUp={handleBubblePointerUp}
          onPointerCancel={handleBubblePointerUp}
          aria-label="Open Floating Overlay"
          style={{
            left: `${bubblePos.x}px`,
            top: `${bubblePos.y}px`,
            width: `${BUBBLE_SIZE}px`,
            height: `${BUBBLE_SIZE}px`,
            opacity: settings.overlayOpacity,
            transition: snapping
              ? 'left 190ms cubic-bezier(0.16, 1, 0.3, 1), top 190ms cubic-bezier(0.16, 1, 0.3, 1)'
              : 'none',
          }}
          className="fixed z-[75] flex flex-col items-center justify-center rounded-full border-2 border-amber-200 bg-amber-500 text-[#0e0f12] shadow-[0_10px_28px_rgba(0,0,0,0.48)] hover:bg-amber-400 cursor-grab active:cursor-grabbing touch-none select-none"
        >
          <span className="text-lg font-bold leading-none">P</span>
          <span className="text-[8px] font-mono font-semibold leading-none tracking-tight mt-0.5">
            {purpose === 'save' ? 'SAVE' : 'POST'}
          </span>
        </button>
      </>
    );
  }

  const handlePaste = async () => {
    const txt = await readClipboardText();
    if (!txt) {
      onNotify('Clipboard empty or permission blocked');
      return;
    }
    setCaptureInput((prev) => (prev ? `${prev}\n${txt}` : txt));
  };

  const handleSaveText = () => {
    const trimmed = captureInput.trim();
    if (!trimmed) return;
    onCaptureText(selectedSlot, trimmed);
    setCaptureInput('');
  };

  const handleDropFiles = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDroppingFiles(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onAddFiles(e.dataTransfer.files);
    }
  };

  const getSlotValue = (slot: CaptureSlot): string => {
    if (!activePost) return '';
    if (slot === 'imagePrompt') {
      return activePost.prompts.find((p) => p.kind === 'image')?.text || '';
    }
    if (slot === 'videoPrompt') {
      return activePost.prompts.find((p) => p.kind === 'video')?.text || '';
    }
    return activePost[slot] || '';
  };

  const postTextTiles: { slot: CaptureSlot; text: string }[] = activePost
    ? CAPTURE_SLOTS.map((slot) => ({ slot, text: getSlotValue(slot).trim() })).filter(
        (item) => item.text.length > 0
      )
    : [];

  /* 2. SPACIOUS CENTERED NEAR-FULLSCREEN DIALOG OVERLAY */
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Overlay Shelf Dialog"
      onClick={() => onChangeMode('bubble')}
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/70 p-3 sm:p-5 backdrop-blur-sm"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        onDragOver={(e) => {
          e.preventDefault();
          setIsDroppingFiles(true);
        }}
        onDragLeave={() => setIsDroppingFiles(false)}
        onDrop={handleDropFiles}
        className="flex h-[min(86vh,820px)] w-[min(94vw,820px)] flex-col overflow-hidden rounded-2xl border border-[#2f3442] bg-[#14161c] text-[#f2f3f5] shadow-2xl"
      >
        <input
          ref={fileRef}
          type="file"
          accept="image/*,video/*"
          multiple
          className="hidden"
          onChange={(e) => {
            if (e.target.files && e.target.files.length > 0) {
              onAddFiles(e.target.files);
            }
            e.target.value = '';
          }}
        />

        {/* Dialog Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[#252933] px-4 sm:px-6 py-3.5 shrink-0">
          <button
            type="button"
            onClick={() =>
              onChangeMode(mode === 'switcher' ? 'dialog' : 'switcher')
            }
            className="flex min-w-0 flex-1 items-center gap-3 text-left cursor-pointer"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber-500 font-bold text-sm text-[#0e0f12]">
              P
            </span>
            <div className="min-w-0">
              <div className="text-[11px] font-medium text-zinc-400">
                {t.activePostLabel}
              </div>
              <div className="text-sm sm:text-base font-semibold text-white truncate">
                {activePost ? activePost.title : t.emptyPostsTitle}
              </div>
            </div>
            <span className="hidden sm:inline-flex items-center gap-1 rounded-lg border border-[#323643] bg-[#1c1f27] px-2.5 py-1 text-xs font-medium text-amber-400 shrink-0">
              <ArrowLeftRight className="h-3 w-3" />
              <span>{t.switchPost}</span>
            </span>
          </button>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => onChangeMode('bubble')}
              className="rounded-lg border border-[#323643] bg-[#1c1f27] px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-[#252934] whitespace-nowrap cursor-pointer"
            >
              Bubble
            </button>
            <button
              type="button"
              onClick={() => onChangeMode('hidden')}
              aria-label="Close"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#323643] bg-[#1c1f27] text-zinc-300 hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Switcher View */}
        {mode === 'switcher' ? (
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 flex flex-col gap-3">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const clean = quickTitle.trim();
                if (!clean) return;
                onCreateQuickPost(clean);
                setQuickTitle('');
                onChangeMode('dialog');
              }}
              className="flex items-center gap-2 pb-3 border-b border-[#252933]"
            >
              <input
                value={quickTitle}
                onChange={(e) => setQuickTitle(e.target.value)}
                placeholder={t.quickCreateTitle}
                className="h-11 flex-1 min-w-0 rounded-xl border border-[#2d323e] bg-[#0f1115] px-3.5 text-sm text-white focus:outline-none focus:border-amber-500"
              />
              <button
                type="submit"
                disabled={!quickTitle.trim()}
                className="inline-flex h-11 items-center gap-1.5 rounded-xl bg-amber-500 px-4 text-xs font-semibold text-black hover:bg-amber-400 disabled:opacity-40 whitespace-nowrap cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                <span>{t.createBtn}</span>
              </button>
            </form>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {posts.map((p) => {
                const active = p.id === activePost?.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      onSelectPost(p.id);
                      onChangeMode('dialog');
                    }}
                    className={`flex items-center gap-3 rounded-xl p-2.5 text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-amber-500/15 border border-amber-500/60'
                        : 'bg-[#1a1d24] hover:bg-[#222630] border border-[#2a2e39]'
                    }`}
                  >
                    <div className="h-16 w-12 shrink-0 overflow-hidden rounded-lg bg-black">
                      <MediaThumb item={p.media[0]} className="h-full w-full" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-semibold text-white truncate">
                        {p.title}
                      </div>
                      <div className="mt-0.5 text-xs text-zinc-400 font-mono tabular-nums">
                        {t.statusLabels[p.status]} · {p.media.length} media
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <>
            {/* Spacious SAVE <-> POST toggle */}
            <div className="px-4 sm:px-6 pt-3.5 pb-2 shrink-0">
              <div className="grid grid-cols-2 rounded-xl border border-[#2a2e39] bg-[#0f1115] p-1">
                <button
                  type="button"
                  onClick={() => onChangePurpose('save')}
                  className={`py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors cursor-pointer ${
                    purpose === 'save'
                      ? 'bg-amber-500 text-black'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  {t.modeSave} · အမြန်မှတ်
                </button>
                <button
                  type="button"
                  onClick={() => onChangePurpose('post')}
                  className={`py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors cursor-pointer ${
                    purpose === 'post'
                      ? 'bg-amber-500 text-black'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  {t.modePost} · ပြန်ယူသုံး
                </button>
              </div>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-3 flex flex-col gap-4">
              {isDroppingFiles && (
                <div className="rounded-xl border border-dashed border-amber-400 bg-amber-500/15 px-4 py-6 text-center text-sm font-medium text-amber-300">
                  {t.dropMediaOverlay}
                </div>
              )}

              {!activePost ? (
                <div className="py-12 text-center text-sm text-zinc-400">
                  {t.emptyPostsDesc}
                </div>
              ) : purpose === 'save' ? (
                /* SAVE MODE */
                <div className="grid grid-cols-1 md:grid-cols-[1fr_280px] gap-4">
                  <div className="flex flex-col gap-3">
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {CAPTURE_SLOTS.map((slot) => (
                        <button
                          key={slot}
                          type="button"
                          onClick={() => setSelectedSlot(slot)}
                          className={`rounded-lg border px-2.5 py-2 text-xs font-medium truncate transition-colors cursor-pointer ${
                            selectedSlot === slot
                              ? 'border-amber-500 bg-amber-500/15 text-amber-300'
                              : 'border-[#272b35] bg-[#1a1d24] text-zinc-300 hover:border-zinc-500'
                          }`}
                        >
                          {t.slotLabels[slot]}
                        </button>
                      ))}
                    </div>

                    <textarea
                      value={captureInput}
                      onChange={(e) => setCaptureInput(e.target.value)}
                      rows={7}
                      placeholder={`${t.slotLabels[selectedSlot]}...`}
                      className="w-full flex-1 rounded-xl border border-[#2c313d] bg-[#0e1014] p-3.5 text-sm leading-relaxed text-white placeholder:text-zinc-500 focus:outline-none focus:border-amber-500"
                    />

                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={handlePaste}
                        className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-[#2f3442] bg-[#1c1f27] px-3 text-xs sm:text-sm font-medium text-zinc-200 hover:bg-[#252933] cursor-pointer"
                      >
                        <ClipboardPaste className="h-4 w-4" />
                        <span>{t.pasteFromClipboard}</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleSaveText}
                        disabled={!captureInput.trim()}
                        className="inline-flex h-11 items-center justify-center rounded-xl bg-amber-500 px-3 text-xs sm:text-sm font-semibold text-black hover:bg-amber-400 disabled:opacity-40 cursor-pointer"
                      >
                        {t.saveToPost}
                      </button>
                    </div>
                  </div>

                  {/* Attach media dropzone */}
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="flex min-h-[180px] flex-col items-center justify-center gap-2.5 rounded-2xl border border-dashed border-[#343947] bg-[#181b22] px-4 py-6 text-center hover:border-amber-500/80 transition-colors cursor-pointer"
                  >
                    <Upload className="h-6 w-6 text-amber-400" />
                    <span className="text-sm font-medium text-zinc-100">
                      {t.addMedia}
                    </span>
                    <span className="text-xs text-zinc-400 leading-relaxed">
                      {t.dropMediaOverlay}
                    </span>
                  </button>
                </div>
              ) : (
                /* POST MODE: Wide spacious tiles for rapid manual Copy / Drag / Share */
                <div className="grid grid-cols-1 md:grid-cols-[1.15fr_1fr] gap-5">
                  <div className="flex flex-col gap-2.5">
                    <div className="text-xs text-zinc-400">{t.dragHint}</div>
                    {postTextTiles.length === 0 ? (
                      <div className="rounded-xl bg-[#1a1d24] px-4 py-6 text-xs text-zinc-400">
                        No text saved yet. Switch to SAVE to capture text.
                      </div>
                    ) : (
                      postTextTiles.map(({ slot, text }) => (
                        <div
                          key={slot}
                          draggable
                          onDragStart={(e) => {
                            e.dataTransfer.setData('text/plain', text);
                            e.dataTransfer.effectAllowed = 'copy';
                          }}
                          onClick={() => onCopy(text, t.slotLabels[slot])}
                          className="group flex items-start gap-2.5 rounded-xl border border-[#282c37] bg-[#1a1d24] p-3 hover:border-amber-500/70 transition-colors cursor-pointer"
                        >
                          <GripVertical className="mt-0.5 h-4 w-4 text-zinc-500 shrink-0 cursor-grab" />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-semibold text-amber-400">
                                {t.slotLabels[slot]}
                              </span>
                              <Copy className="h-3.5 w-3.5 text-zinc-500 group-hover:text-white shrink-0" />
                            </div>
                            <p className="mt-1 text-xs text-zinc-200 line-clamp-3 leading-relaxed whitespace-pre-line">
                              {text}
                            </p>
                          </div>
                        </div>
                      ))
                    )}
                  </div>

                  {/* Media Grid */}
                  <div className="flex flex-col gap-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-zinc-200">
                        Media ({activePost.media.length})
                      </span>
                      <button
                        type="button"
                        onClick={() => fileRef.current?.click()}
                        className="text-xs font-medium text-amber-400 hover:text-amber-300 cursor-pointer"
                      >
                        + {t.addMedia}
                      </button>
                    </div>

                    {activePost.media.length === 0 ? (
                      <div className="rounded-xl bg-[#1a1d24] px-4 py-6 text-xs text-zinc-400">
                        {t.noPreviewMedia}
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 gap-2.5">
                        {activePost.media.map((m, idx) => (
                          <div
                            key={m.id}
                            draggable
                            onDragStart={(e) => {
                              e.dataTransfer.setData('text/plain', m.fileName);
                              if (m.staticUrl) {
                                e.dataTransfer.setData('text/uri-list', m.staticUrl);
                              }
                            }}
                            className="flex flex-col overflow-hidden rounded-xl border border-[#282c37] bg-[#1a1d24]"
                          >
                            <div className="relative aspect-[4/5] w-full bg-black">
                              <MediaThumb item={m} className="h-full w-full" />
                              <span className="absolute left-1.5 top-1.5 rounded bg-black/75 px-1.5 py-0.5 font-mono text-[10px] tabular-nums text-white">
                                {String(idx + 1).padStart(2, '0')}
                              </span>
                            </div>
                            <div className="p-2 flex flex-col gap-1.5">
                              <div className="text-[11px] font-medium text-zinc-200 truncate">
                                {m.label}
                              </div>
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() =>
                                    onShareMedia(m, activePost.activePreviewPlatform)
                                  }
                                  className="flex-1 inline-flex items-center justify-center gap-1 rounded-md bg-amber-500 py-1.5 text-[10px] font-semibold text-black hover:bg-amber-400 cursor-pointer"
                                >
                                  <Share2 className="h-3 w-3" />
                                  <span>{t.shareMedia}</span>
                                </button>
                                {m.kind === 'image' && (
                                  <button
                                    type="button"
                                    onClick={() => onCopyImage(m)}
                                    title={t.copyImage}
                                    className="rounded-md border border-[#343947] p-1.5 text-zinc-200 hover:bg-white/10 cursor-pointer"
                                  >
                                    <ImageIcon className="h-3 w-3" />
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => onPinOrDownload(m)}
                                  title={inApk ? t.pinTopLabel : t.downloadLabel}
                                  className="rounded-md border border-[#343947] p-1.5 text-zinc-200 hover:bg-white/10 cursor-pointer"
                                >
                                  <Download className="h-3 w-3" />
                                </button>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Footer */}
            {inApk && (
              <div className="border-t border-[#252933] bg-[#111318] px-4 sm:px-6 py-3 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    const ok = openNativeOverlay();
                    if (!ok) {
                      onNotify('Enable Display over other apps permission');
                    }
                  }}
                  className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-amber-500/50 bg-amber-500/15 text-xs font-semibold text-amber-300 hover:bg-amber-500/25 cursor-pointer"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>{t.launchNativeOverlay}</span>
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
