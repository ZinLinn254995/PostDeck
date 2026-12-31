import React, { useRef, useState } from 'react';
import {
  ArrowLeftRight,
  ChevronRight,
  ClipboardPaste,
  Copy,
  Download,
  ExternalLink,
  GripVertical,
  Image as ImageIcon,
  Layers,
  PanelLeft,
  PanelRight,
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
  const [isDropping, setIsDropping] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const draggingEdgeRef = useRef<{ startY: number; startPct: number; moved: boolean } | null>(null);

  if (mode === 'hidden') return null;

  const isLeft = settings.overlaySide === 'left';
  const sidePosition = isLeft ? 'left-0' : 'right-0';
  const panelSidePosition = isLeft ? 'left-2 sm:left-3' : 'right-2 sm:right-3';
  const inApk = isRunningInAndroidApk();

  const handleEdgePointerDown = (e: React.PointerEvent) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    draggingEdgeRef.current = {
      startY: e.clientY,
      startPct: settings.overlayEdgeY,
      moved: false,
    };
  };

  const handleEdgePointerMove = (e: React.PointerEvent) => {
    const drag = draggingEdgeRef.current;
    if (!drag) return;
    const dy = e.clientY - drag.startY;
    if (Math.abs(dy) > 6) drag.moved = true;
    if (drag.moved) {
      const nextPct = Math.min(82, Math.max(14, drag.startPct + (dy / window.innerHeight) * 100));
      onUpdateSettings({ overlayEdgeY: nextPct });
    }
  };

  const handleEdgePointerUp = () => {
    const drag = draggingEdgeRef.current;
    draggingEdgeRef.current = null;
    if (drag && !drag.moved) {
      onChangeMode('shelf');
    }
  };

  /* Slim translucent Edge Tab docked left or right */
  if (mode === 'edge') {
    return (
      <button
        type="button"
        onPointerDown={handleEdgePointerDown}
        onPointerMove={handleEdgePointerMove}
        onPointerUp={handleEdgePointerUp}
        style={{ top: `${settings.overlayEdgeY}%`, opacity: settings.overlayOpacity }}
        aria-label="Open Overlay Shelf"
        className={`fixed ${sidePosition} z-[70] -translate-y-1/2 flex flex-col items-center gap-1.5 py-4 px-1.5 bg-[#191b22]/95 border border-[#323642] text-amber-400 shadow-2xl backdrop-blur-md cursor-grab active:cursor-grabbing touch-none ${
          isLeft ? 'rounded-r-xl border-l-0' : 'rounded-l-xl border-r-0'
        }`}
      >
        <Layers className="h-4 w-4" />
        <span className="h-7 w-1 rounded-full bg-amber-500/80" />
        <span className="text-[9px] font-mono tracking-wider text-zinc-300 [writing-mode:vertical-rl]">
          {purpose === 'save' ? 'SAVE' : 'POST'}
        </span>
      </button>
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
    setIsDropping(false);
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

  return (
    <aside
      aria-label="Overlay Shelf"
      style={{ opacity: settings.overlayOpacity }}
      onDragOver={(e) => {
        e.preventDefault();
        setIsDropping(true);
      }}
      onDragLeave={() => setIsDropping(false)}
      onDrop={handleDropFiles}
      className={`fixed top-16 bottom-20 md:bottom-4 ${panelSidePosition} z-[75] w-[min(320px,calc(100vw-16px))] flex flex-col overflow-hidden rounded-2xl border border-[#2f3440] bg-[#14161b]/96 text-[#f2f3f5] shadow-2xl backdrop-blur-xl`}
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

      {/* Overlay Header */}
      <div className="flex items-center justify-between gap-2 border-b border-[#252933] px-3 py-2.5 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <Layers className="h-4 w-4 text-amber-400 shrink-0" />
          <span className="text-xs font-semibold tracking-tight truncate">
            {t.overlayShelf}
          </span>
        </div>

        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            title={isLeft ? t.dockRight : t.dockLeft}
            onClick={() =>
              onUpdateSettings({ overlaySide: isLeft ? 'right' : 'left' })
            }
            className="flex h-7 w-7 items-center justify-center rounded-md text-zinc-400 hover:bg-white/10 hover:text-white cursor-pointer"
          >
            {isLeft ? (
              <PanelRight className="h-3.5 w-3.5" />
            ) : (
              <PanelLeft className="h-3.5 w-3.5" />
            )}
          </button>
          <button
            type="button"
            title={t.collapseToEdge}
            onClick={() => onChangeMode('edge')}
            className="flex h-7 w-7 items-center justify-center rounded-md text-zinc-400 hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <ChevronRight className={`h-4 w-4 ${isLeft ? 'rotate-180' : ''}`} />
          </button>
          <button
            type="button"
            title="Close Overlay"
            onClick={() => onChangeMode('hidden')}
            className="flex h-7 w-7 items-center justify-center rounded-md text-zinc-400 hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Active Post Selector */}
      <button
        type="button"
        onClick={() =>
          onChangeMode(mode === 'switcher' ? 'shelf' : 'switcher')
        }
        className="flex items-center justify-between gap-2 border-b border-[#252933] bg-[#1a1d24]/80 px-3 py-2 text-left hover:bg-[#20242d] transition-colors shrink-0 cursor-pointer"
      >
        <div className="min-w-0">
          <div className="text-[10px] font-medium text-zinc-400">
            {t.activePostLabel}
          </div>
          <div className="text-xs font-semibold text-white truncate">
            {activePost ? activePost.title : t.emptyPostsTitle}
          </div>
        </div>
        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-400 shrink-0">
          <ArrowLeftRight className="h-3 w-3" />
          <span>{t.switchPost}</span>
        </span>
      </button>

      {/* Switcher Mode */}
      {mode === 'switcher' ? (
        <div className="flex-1 overflow-y-auto p-3 flex flex-col gap-2">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const clean = quickTitle.trim();
              if (!clean) return;
              onCreateQuickPost(clean);
              setQuickTitle('');
              onChangeMode('shelf');
            }}
            className="flex items-center gap-1.5 pb-2 border-b border-[#252933]"
          >
            <input
              value={quickTitle}
              onChange={(e) => setQuickTitle(e.target.value)}
              placeholder={t.quickCreateTitle}
              className="h-9 flex-1 min-w-0 rounded-lg border border-[#2d323e] bg-[#0f1115] px-2.5 text-xs text-white focus:outline-none focus:border-amber-500"
            />
            <button
              type="submit"
              disabled={!quickTitle.trim()}
              className="inline-flex h-9 items-center gap-1 rounded-lg bg-amber-500 px-2.5 text-xs font-semibold text-black hover:bg-amber-400 disabled:opacity-40 whitespace-nowrap cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </form>

          {posts.map((p) => {
            const active = p.id === activePost?.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  onSelectPost(p.id);
                  onChangeMode('shelf');
                }}
                className={`flex items-center gap-2.5 rounded-lg p-2 text-left transition-colors cursor-pointer ${
                  active
                    ? 'bg-amber-500/15 border border-amber-500/50'
                    : 'hover:bg-white/5 border border-transparent'
                }`}
              >
                <div className="h-11 w-9 shrink-0 overflow-hidden rounded bg-black">
                  <MediaThumb item={p.media[0]} className="h-full w-full" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-medium text-white truncate">
                    {p.title}
                  </div>
                  <div className="text-[10px] text-zinc-400">
                    {t.statusLabels[p.status]} · {p.media.length} media
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      ) : (
        <>
          {/* SAVE <-> POST Segmented Toggle */}
          <div className="px-3 pt-2.5 pb-2 shrink-0">
            <div className="grid grid-cols-2 rounded-lg border border-[#2a2e39] bg-[#0f1115] p-0.5">
              <button
                type="button"
                onClick={() => onChangePurpose('save')}
                className={`py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  purpose === 'save'
                    ? 'bg-amber-500 text-black'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                {t.modeSave}
              </button>
              <button
                type="button"
                onClick={() => onChangePurpose('post')}
                className={`py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  purpose === 'post'
                    ? 'bg-amber-500 text-black'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                {t.modePost}
              </button>
            </div>
          </div>

          {/* Shelf Body */}
          <div className="flex-1 overflow-y-auto px-3 pb-3 flex flex-col gap-3">
            {isDropping && (
              <div className="rounded-lg border border-dashed border-amber-400 bg-amber-500/15 px-3 py-4 text-center text-xs font-medium text-amber-300">
                {t.dropMediaOverlay}
              </div>
            )}

            {!activePost ? (
              <div className="py-10 text-center text-xs text-zinc-400">
                {t.emptyPostsDesc}
              </div>
            ) : purpose === 'save' ? (
              /* SAVE MODE: Rapid capture from AI apps */
              <>
                <div className="grid grid-cols-2 gap-1.5">
                  {CAPTURE_SLOTS.map((slot) => (
                    <button
                      key={slot}
                      type="button"
                      onClick={() => setSelectedSlot(slot)}
                      className={`rounded-md border px-2 py-1.5 text-[11px] font-medium text-left truncate transition-colors cursor-pointer ${
                        selectedSlot === slot
                          ? 'border-amber-500 bg-amber-500/15 text-amber-300'
                          : 'border-[#272b35] bg-[#1a1d24] text-zinc-300 hover:border-zinc-500'
                      }`}
                    >
                      {t.slotLabels[slot]}
                    </button>
                  ))}
                </div>

                <div className="flex flex-col gap-2">
                  <textarea
                    value={captureInput}
                    onChange={(e) => setCaptureInput(e.target.value)}
                    rows={4}
                    placeholder={`${t.slotLabels[selectedSlot]}...`}
                    className="w-full rounded-lg border border-[#2c313d] bg-[#0e1014] p-2.5 text-xs leading-relaxed text-white placeholder:text-zinc-500 focus:outline-none focus:border-amber-500"
                  />
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={handlePaste}
                      className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-[#2f3442] bg-[#1c1f27] px-2.5 text-xs font-medium text-zinc-200 hover:bg-[#252933] whitespace-nowrap cursor-pointer"
                    >
                      <ClipboardPaste className="h-3.5 w-3.5" />
                      <span>Clipboard</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveText}
                      disabled={!captureInput.trim()}
                      className="inline-flex h-9 items-center justify-center rounded-lg bg-amber-500 px-2.5 text-xs font-semibold text-black hover:bg-amber-400 disabled:opacity-40 whitespace-nowrap cursor-pointer"
                    >
                      {t.saveToPost}
                    </button>
                  </div>
                </div>

                {/* Drop / Attach Image or Video directly into active post */}
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="flex flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-[#343947] bg-[#181b22] px-3 py-4 text-center hover:border-amber-500/80 transition-colors cursor-pointer"
                >
                  <Upload className="h-4 w-4 text-amber-400" />
                  <span className="text-[11px] font-medium text-zinc-200">
                    {t.dropMediaOverlay}
                  </span>
                </button>
              </>
            ) : (
              /* POST MODE: Rapid manual insert (Tap Copy + Drag & Drop + Media Strip) */
              <>
                <div className="text-[11px] text-zinc-400">{t.dragHint}</div>

                {/* Draggable Text Tiles */}
                <div className="flex flex-col gap-1.5">
                  {postTextTiles.length === 0 ? (
                    <div className="rounded-lg bg-[#1a1d24] px-3 py-3 text-[11px] text-zinc-400">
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
                        className="group flex items-start gap-2 rounded-lg border border-[#282c37] bg-[#1a1d24] p-2 hover:border-amber-500/70 transition-colors cursor-pointer active:scale-[0.99]"
                      >
                        <GripVertical className="mt-0.5 h-3.5 w-3.5 text-zinc-500 shrink-0 cursor-grab" />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-semibold text-amber-400">
                              {t.slotLabels[slot]}
                            </span>
                            <Copy className="h-3 w-3 text-zinc-500 group-hover:text-white shrink-0" />
                          </div>
                          <p className="mt-0.5 text-[11px] text-zinc-300 line-clamp-2 leading-snug">
                            {text}
                          </p>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {/* Media Strip: manual insert image / video */}
                <div className="border-t border-[#252933] pt-2.5 flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-zinc-300">
                      Media ({activePost.media.length})
                    </span>
                    <button
                      type="button"
                      onClick={() => fileRef.current?.click()}
                      className="text-[11px] font-medium text-amber-400 hover:text-amber-300 cursor-pointer"
                    >
                      + {t.addMedia}
                    </button>
                  </div>

                  {activePost.media.length === 0 ? (
                    <div className="rounded-lg bg-[#1a1d24] px-3 py-3 text-[11px] text-zinc-400">
                      {t.noPreviewMedia}
                    </div>
                  ) : (
                    <div className="flex flex-col gap-2">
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
                          className="flex items-center gap-2 rounded-lg border border-[#282c37] bg-[#1a1d24] p-1.5"
                        >
                          <div className="relative h-14 w-11 shrink-0 overflow-hidden rounded bg-black">
                            <MediaThumb item={m} className="h-full w-full" />
                            <span className="absolute left-0.5 top-0.5 rounded bg-black/75 px-1 font-mono text-[9px] tabular-nums text-white">
                              {String(idx + 1).padStart(2, '0')}
                            </span>
                          </div>
                          <div className="min-w-0 flex-1 flex flex-col gap-1">
                            <div className="text-[11px] font-medium text-zinc-200 truncate">
                              {m.label}
                            </div>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() =>
                                  onShareMedia(m, activePost.activePreviewPlatform)
                                }
                                className="inline-flex items-center gap-1 rounded bg-amber-500 px-1.5 py-1 text-[10px] font-semibold text-black hover:bg-amber-400 cursor-pointer"
                              >
                                <Share2 className="h-2.5 w-2.5" />
                                <span>{t.shareMedia}</span>
                              </button>
                              {m.kind === 'image' && (
                                <button
                                  type="button"
                                  onClick={() => onCopyImage(m)}
                                  title={t.copyImage}
                                  className="inline-flex items-center justify-center rounded border border-[#343947] p-1 text-zinc-200 hover:bg-white/10 cursor-pointer"
                                >
                                  <ImageIcon className="h-3 w-3" />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => onPinOrDownload(m)}
                                title={inApk ? t.pinTopLabel : t.downloadLabel}
                                className="inline-flex items-center justify-center rounded border border-[#343947] p-1 text-zinc-200 hover:bg-white/10 cursor-pointer"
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
              </>
            )}
          </div>

          {/* Compact Footer: Opacity + Native Android Overlay trigger */}
          <div className="border-t border-[#252933] bg-[#111318] px-3 py-2 flex flex-col gap-2 shrink-0">
            <div className="flex items-center gap-2 text-[10px] text-zinc-400">
              <span>{t.overlayOpacity}</span>
              <input
                type="range"
                min={0.62}
                max={1}
                step={0.02}
                value={settings.overlayOpacity}
                onChange={(e) =>
                  onUpdateSettings({ overlayOpacity: Number(e.target.value) })
                }
                className="flex-1 accent-amber-500 h-1 cursor-pointer"
              />
              <span className="font-mono tabular-nums w-8 text-right">
                {Math.round(settings.overlayOpacity * 100)}%
              </span>
            </div>
            {inApk && (
              <button
                type="button"
                onClick={() => {
                  const ok = openNativeOverlay();
                  if (!ok) {
                    onNotify('Enable Display over other apps permission');
                  }
                }}
                className="inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-lg border border-amber-500/50 bg-amber-500/15 text-[11px] font-semibold text-amber-300 hover:bg-amber-500/25 cursor-pointer"
              >
                <ExternalLink className="h-3 w-3" />
                <span>{t.launchNativeOverlay}</span>
              </button>
            )}
          </div>
        </>
      )}
    </aside>
  );
}
