import React, { useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  Download,
  Image as ImageIcon,
  Plus,
  Share2,
  Star,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  MediaItem,
  PlatformId,
  PostStatus,
  PromptItem,
  SimulationPost,
} from '../types';
import { Translations, formatBytes } from '../i18n';
import { MediaThumb } from './MediaThumb';

type InspectorTab = 'kit' | 'script' | 'media' | 'checklist';

interface PostInspectorProps {
  post: SimulationPost;
  t: Translations;
  fileInputRef?: React.RefObject<HTMLInputElement | null>;
  onUpdatePost: (patch: Partial<SimulationPost>) => void;
  onAddFiles: (files: FileList | File[]) => void;
  onDeleteMedia: (mediaId: string) => void;
  onMoveMedia: (mediaId: string, dir: -1 | 1) => void;
  onSetCover: (mediaId: string) => void;
  onRenameMedia: (mediaId: string, label: string) => void;
  onCopy: (text: string, label: string) => void;
  onCopyImage: (item: MediaItem) => void;
  onShareMedia: (item: MediaItem, platform?: PlatformId) => void;
  onPinOrDownload: (item: MediaItem) => void;
}

const STATUS_OPTIONS: PostStatus[] = [
  'idea',
  'scripting',
  'generating',
  'editing',
  'ready',
  'posted',
];

export function PostInspector({
  post,
  t,
  fileInputRef,
  onUpdatePost,
  onAddFiles,
  onDeleteMedia,
  onMoveMedia,
  onSetCover,
  onRenameMedia,
  onCopy,
  onCopyImage,
  onShareMedia,
  onPinOrDownload,
}: PostInspectorProps) {
  const [tab, setTab] = useState<InspectorTab>('kit');
  const [isDragging, setIsDragging] = useState(false);
  const [newCheckLabel, setNewCheckLabel] = useState('');
  const [newPromptKind, setNewPromptKind] = useState<'image' | 'video'>('image');
  const [newPromptTool, setNewPromptTool] = useState('Veo / Kling');
  const [newPromptScene, setNewPromptScene] = useState('');
  const [newPromptText, setNewPromptText] = useState('');
  const localFileInput = useRef<HTMLInputElement | null>(null);
  const inputRef = fileInputRef || localFileInput;

  const tabs: { id: InspectorTab; label: string; count?: number }[] = [
    { id: 'kit', label: t.tabPostKit },
    { id: 'script', label: t.tabScriptPrompts, count: post.prompts.length },
    { id: 'media', label: t.tabMedia, count: post.media.length },
    {
      id: 'checklist',
      label: t.tabChecklist,
      count: post.checklist.filter((c) => c.done).length,
    },
  ];

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onAddFiles(e.dataTransfer.files);
      setTab('media');
    }
  };

  const handleAddPrompt = () => {
    const trimmed = newPromptText.trim();
    if (!trimmed) return;
    const item: PromptItem = {
      id: `pr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      kind: newPromptKind,
      tool: newPromptTool.trim() || 'AI Tool',
      sceneLabel: newPromptScene.trim() || `Scene ${post.prompts.length + 1}`,
      text: trimmed,
      createdAt: Date.now(),
    };
    onUpdatePost({ prompts: [item, ...post.prompts] });
    setNewPromptScene('');
    setNewPromptText('');
  };

  const handleDeletePrompt = (id: string) => {
    onUpdatePost({ prompts: post.prompts.filter((p) => p.id !== id) });
  };

  const handleAddChecklist = () => {
    const trimmed = newCheckLabel.trim();
    if (!trimmed) return;
    onUpdatePost({
      checklist: [
        ...post.checklist,
        { id: `ck_${Date.now()}`, label: trimmed, done: false },
      ],
    });
    setNewCheckLabel('');
  };

  const handleTogglePlatformPosted = (platform: PlatformId) => {
    const current = post.platforms[platform];
    const nextPosted = !current.posted;
    const nextPlatforms = {
      ...post.platforms,
      [platform]: {
        ...current,
        posted: nextPosted,
        postedAt: nextPosted ? Date.now() : undefined,
      },
    };
    const allEnabledPosted = (Object.keys(nextPlatforms) as PlatformId[])
      .filter((k) => nextPlatforms[k].enabled)
      .every((k) => nextPlatforms[k].posted);
    onUpdatePost({
      platforms: nextPlatforms,
      status: allEnabledPosted && post.status === 'ready' ? 'posted' : post.status,
    });
  };

  return (
    <div
      className="flex flex-col gap-5"
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={handleDrop}
    >
      {/* Hidden shared file input */}
      <input
        ref={inputRef}
        type="file"
        accept="image/*,video/*"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            onAddFiles(e.target.files);
            setTab('media');
          }
          e.target.value = '';
        }}
      />

      {/* Inspector Tab Bar */}
      <div className="flex items-center justify-between gap-2 border-b border-[var(--border-hairline)] overflow-x-auto">
        <div className="flex items-center gap-5">
          {tabs.map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`relative pb-3 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'text-[var(--text-primary)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <span>{item.label}</span>
                {typeof item.count === 'number' && (
                  <span className="ml-1.5 font-mono text-[11px] tabular-nums text-[var(--text-muted)]">
                    {item.count}
                  </span>
                )}
                {active && (
                  <span className="absolute inset-x-0 bottom-0 h-[2px] bg-teal-600" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Drag drop visual hint */}
      {isDragging && (
        <div className="rounded-xl border border-dashed border-teal-600 bg-teal-600/10 px-4 py-6 text-center text-sm font-medium text-teal-700 dark:text-teal-400">
          {t.uploadMediaHint}
        </div>
      )}

      {/* TAB 1: POST KIT */}
      {tab === 'kit' && (
        <div className="flex flex-col gap-4">
          {/* Status + Aspect Ratio */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-[var(--text-secondary)]">
                Status
              </span>
              <select
                value={post.status}
                onChange={(e) =>
                  onUpdatePost({ status: e.target.value as PostStatus })
                }
                className="min-h-[42px] rounded-lg border border-[var(--border-hairline)] bg-[var(--surface)] px-3 text-sm text-[var(--text-primary)] focus:outline-none focus:border-teal-600"
              >
                {STATUS_OPTIONS.map((st) => (
                  <option key={st} value={st}>
                    {t.statusLabels[st]}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-[var(--text-secondary)]">
                Frame Ratio
              </span>
              <select
                value={post.aspectRatio}
                onChange={(e) =>
                  onUpdatePost({
                    aspectRatio: e.target.value as '9:16' | '4:5' | '1:1',
                  })
                }
                className="min-h-[42px] rounded-lg border border-[var(--border-hairline)] bg-[var(--surface)] px-3 text-sm text-[var(--text-primary)] focus:outline-none focus:border-teal-600"
              >
                <option value="9:16">9:16 · Reels / TikTok / Shorts</option>
                <option value="4:5">4:5 · Facebook Feed Portrait</option>
                <option value="1:1">1:1 · Square Post</option>
              </select>
            </label>
          </div>

          <FieldBlock
            label={t.slotLabels.title}
            value={post.title}
            onChange={(v) => onUpdatePost({ title: v })}
            onCopy={() => onCopy(post.title, t.slotLabels.title)}
            copyLabel={t.copyText}
            placeholder="Episode / Post title..."
          />

          <FieldBlock
            label={t.slotLabels.hook}
            value={post.hook}
            onChange={(v) => onUpdatePost({ hook: v })}
            onCopy={() => onCopy(post.hook, t.slotLabels.hook)}
            copyLabel={t.copyText}
            placeholder="First 3 seconds opening line..."
          />

          <FieldBlock
            label={t.slotLabels.caption}
            value={post.caption}
            onChange={(v) => onUpdatePost({ caption: v })}
            onCopy={() => onCopy(post.caption, t.slotLabels.caption)}
            copyLabel={t.copyText}
            multiline
            rows={4}
            placeholder="Post caption text..."
          />

          <FieldBlock
            label={t.slotLabels.hashtags}
            value={post.hashtags}
            onChange={(v) => onUpdatePost({ hashtags: v })}
            onCopy={() => onCopy(post.hashtags, t.slotLabels.hashtags)}
            copyLabel={t.copyText}
            placeholder="#tiktok #reels #ai"
          />

          <FieldBlock
            label={t.slotLabels.firstComment}
            value={post.firstComment}
            onChange={(v) => onUpdatePost({ firstComment: v })}
            onCopy={() => onCopy(post.firstComment, t.slotLabels.firstComment)}
            copyLabel={t.copyText}
            multiline
            rows={2}
            placeholder="Pinned comment or link..."
          />

          {/* Platform Publish Tracker */}
          <div className="border-t border-[var(--border-hairline)] pt-4">
            <div className="text-xs font-medium text-[var(--text-secondary)] mb-2.5">
              {t.targetPlatforms}
            </div>
            <div className="divide-y divide-[var(--border-hairline)]">
              {(['tiktok', 'facebook', 'youtube'] as PlatformId[]).map((pid) => {
                const pState = post.platforms[pid];
                const label =
                  pid === 'tiktok'
                    ? 'TikTok'
                    : pid === 'facebook'
                    ? 'Facebook Reels / Post'
                    : 'YouTube Shorts';
                return (
                  <div
                    key={pid}
                    className="flex flex-wrap items-center justify-between gap-2 py-2.5"
                  >
                    <button
                      type="button"
                      onClick={() => handleTogglePlatformPosted(pid)}
                      className="flex items-center gap-2.5 text-sm text-[var(--text-primary)] cursor-pointer"
                    >
                      <span
                        className={`flex h-5 w-5 items-center justify-center rounded border transition-colors ${
                          pState.posted
                            ? 'border-emerald-600 bg-emerald-600 text-white'
                            : 'border-[var(--border-hairline)] bg-[var(--surface)]'
                        }`}
                      >
                        {pState.posted && <Check className="h-3.5 w-3.5 stroke-[2.5]" />}
                      </span>
                      <span className={pState.posted ? 'line-through text-[var(--text-muted)]' : ''}>
                        {label}
                      </span>
                      <span className="text-xs text-[var(--text-muted)]">
                        {pState.posted ? `· ${t.postedCheck}` : ''}
                      </span>
                    </button>

                    {post.media[0] && (
                      <button
                        type="button"
                        onClick={() => onShareMedia(post.media[0], pid)}
                        className="inline-flex items-center gap-1 rounded-md border border-[var(--border-hairline)] px-2.5 py-1 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-elevated)] whitespace-nowrap cursor-pointer"
                      >
                        <Share2 className="h-3 w-3" />
                        <span>{t.shareMedia}</span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: SCRIPT & PROMPTS */}
      {tab === 'script' && (
        <div className="flex flex-col gap-5">
          <FieldBlock
            label={t.slotLabels.script}
            value={post.script}
            onChange={(v) => onUpdatePost({ script: v })}
            onCopy={() => onCopy(post.script, t.slotLabels.script)}
            copyLabel={t.copyText}
            multiline
            rows={7}
            placeholder="[0:00-0:03] Hook... VO..."
          />

          <FieldBlock
            label={t.voiceoverNotes}
            value={post.voiceoverNotes}
            onChange={(v) => onUpdatePost({ voiceoverNotes: v })}
            onCopy={() => onCopy(post.voiceoverNotes, t.voiceoverNotes)}
            copyLabel={t.copyText}
            multiline
            rows={2}
            placeholder="Tone, pacing, music SFX cues..."
          />

          {/* AI Prompt Vault */}
          <div className="border-t border-[var(--border-hairline)] pt-4 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                Image & Video Prompts
              </h3>
              <span className="font-mono text-xs tabular-nums text-[var(--text-muted)]">
                {post.prompts.length} saved
              </span>
            </div>

            {/* Add prompt composer */}
            <div className="rounded-xl bg-[var(--surface-elevated)] p-3.5 flex flex-col gap-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex rounded-md border border-[var(--border-hairline)] bg-[var(--surface)] p-0.5">
                  <button
                    type="button"
                    onClick={() => setNewPromptKind('image')}
                    className={`px-2.5 py-1 text-xs font-medium rounded cursor-pointer ${
                      newPromptKind === 'image'
                        ? 'bg-teal-600 text-white'
                        : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    Image
                  </button>
                  <button
                    type="button"
                    onClick={() => setNewPromptKind('video')}
                    className={`px-2.5 py-1 text-xs font-medium rounded cursor-pointer ${
                      newPromptKind === 'video'
                        ? 'bg-teal-600 text-white'
                        : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    Video
                  </button>
                </div>
                <input
                  value={newPromptScene}
                  onChange={(e) => setNewPromptScene(e.target.value)}
                  placeholder="Scene label"
                  className="h-8 flex-1 min-w-[110px] rounded-md border border-[var(--border-hairline)] bg-[var(--surface)] px-2.5 text-xs text-[var(--text-primary)] focus:outline-none focus:border-teal-600"
                />
                <input
                  value={newPromptTool}
                  onChange={(e) => setNewPromptTool(e.target.value)}
                  placeholder="Tool (Veo / Midjourney)"
                  className="h-8 w-36 rounded-md border border-[var(--border-hairline)] bg-[var(--surface)] px-2.5 text-xs text-[var(--text-primary)] focus:outline-none focus:border-teal-600"
                />
              </div>
              <textarea
                value={newPromptText}
                onChange={(e) => setNewPromptText(e.target.value)}
                rows={3}
                placeholder="Paste AI image or video prompt..."
                className="w-full rounded-md border border-[var(--border-hairline)] bg-[var(--surface)] p-2.5 text-xs text-[var(--text-primary)] leading-relaxed focus:outline-none focus:border-teal-600"
              />
              <button
                type="button"
                onClick={handleAddPrompt}
                disabled={!newPromptText.trim()}
                className="self-end inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-40 transition-colors whitespace-nowrap cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{t.addPrompt}</span>
              </button>
            </div>

            {/* Saved Prompt list */}
            <div className="divide-y divide-[var(--border-hairline)]">
              {post.prompts.map((pr) => (
                <div key={pr.id} className="py-3 flex flex-col gap-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs text-[var(--text-secondary)]">
                      <span className="font-semibold text-[var(--text-primary)]">
                        {pr.sceneLabel}
                      </span>
                      <span className="mx-1.5 text-[var(--text-muted)]">·</span>
                      <span>{pr.kind === 'image' ? 'Image' : 'Video'}</span>
                      <span className="mx-1.5 text-[var(--text-muted)]">·</span>
                      <span className="text-[var(--text-muted)]">{pr.tool}</span>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onCopy(pr.text, `${pr.sceneLabel} prompt`)}
                        className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium text-[var(--text-secondary)] hover:text-teal-600 dark:hover:text-teal-400 hover:bg-[var(--surface-elevated)] cursor-pointer"
                      >
                        <Copy className="h-3 w-3" />
                        <span>{t.copyText}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeletePrompt(pr.id)}
                        aria-label="Delete prompt"
                        className="rounded p-1 text-[var(--text-muted)] hover:text-red-400 hover:bg-[var(--surface-elevated)] cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  <p className="text-xs leading-relaxed text-[var(--text-secondary)] whitespace-pre-wrap">
                    {pr.text}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: MEDIA SLOTS */}
      {tab === 'media' && (
        <div className="flex flex-col gap-4">
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[var(--border-hairline)] bg-[var(--surface)] px-4 py-6 text-center hover:border-teal-600/70 hover:bg-[var(--surface-elevated)] transition-colors cursor-pointer"
          >
            <Upload className="h-5 w-5 text-teal-600 dark:text-teal-400" />
            <span className="text-sm font-medium text-[var(--text-primary)]">
              {t.addMedia}
            </span>
            <span className="text-xs text-[var(--text-muted)]">
              {t.uploadMediaHint}
            </span>
          </button>

          {post.media.length === 0 ? (
            <div className="py-8 text-center text-sm text-[var(--text-muted)]">
              {t.noPreviewMedia}
            </div>
          ) : (
            <div className="divide-y divide-[var(--border-hairline)]">
              {post.media.map((m, idx) => (
                <div key={m.id} className="flex items-start gap-3 py-3">
                  <div className="relative h-20 w-16 shrink-0 overflow-hidden rounded-lg bg-black">
                    <MediaThumb item={m} className="h-full w-full" />
                  </div>
                  <div className="flex-1 min-w-0 flex flex-col gap-1.5">
                    <div className="flex items-center gap-2">
                      <input
                        value={m.label}
                        onChange={(e) => onRenameMedia(m.id, e.target.value)}
                        className="flex-1 min-w-0 bg-transparent text-sm font-medium text-[var(--text-primary)] border-b border-transparent focus:border-teal-600 focus:outline-none truncate"
                      />
                      <span className="font-mono text-[11px] tabular-nums text-[var(--text-muted)] shrink-0">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)] font-mono tabular-nums truncate">
                      {m.kind === 'video' ? 'Video' : 'Image'} · {formatBytes(m.sizeBytes)}
                      {idx === 0 ? ` · ${t.coverLabel}` : ''}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                      <button
                        type="button"
                        onClick={() => onShareMedia(m, post.activePreviewPlatform)}
                        className="inline-flex items-center gap-1 rounded-md border border-[var(--border-hairline)] px-2 py-1 text-[11px] font-medium text-[var(--text-primary)] hover:bg-[var(--surface-elevated)] cursor-pointer"
                      >
                        <Share2 className="h-3 w-3" />
                        <span>{t.shareMedia}</span>
                      </button>
                      {m.kind === 'image' && (
                        <button
                          type="button"
                          onClick={() => onCopyImage(m)}
                          className="inline-flex items-center gap-1 rounded-md border border-[var(--border-hairline)] px-2 py-1 text-[11px] font-medium text-[var(--text-primary)] hover:bg-[var(--surface-elevated)] cursor-pointer"
                        >
                          <ImageIcon className="h-3 w-3" />
                          <span>{t.copyImage}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onPinOrDownload(m)}
                        className="inline-flex items-center gap-1 rounded-md border border-[var(--border-hairline)] px-2 py-1 text-[11px] font-medium text-[var(--text-primary)] hover:bg-[var(--surface-elevated)] cursor-pointer"
                      >
                        <Download className="h-3 w-3" />
                        <span>{t.downloadLabel}</span>
                      </button>
                      {idx > 0 && (
                        <button
                          type="button"
                          onClick={() => onSetCover(m.id)}
                          title={t.setCover}
                          className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] text-[var(--text-secondary)] hover:text-teal-600 dark:hover:text-teal-400 hover:bg-[var(--surface-elevated)] cursor-pointer"
                        >
                          <Star className="h-3 w-3" />
                          <span>{t.setCover}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onMoveMedia(m.id, -1)}
                        disabled={idx === 0}
                        aria-label="Move up"
                        className="rounded p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onMoveMedia(m.id, 1)}
                        disabled={idx === post.media.length - 1}
                        aria-label="Move down"
                        className="rounded p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteMedia(m.id)}
                        aria-label="Delete media"
                        className="rounded p-1 text-[var(--text-muted)] hover:text-red-400 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: CHECKLIST */}
      {tab === 'checklist' && (
        <div className="flex flex-col gap-3">
          <div className="divide-y divide-[var(--border-hairline)]">
            {post.checklist.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-2 py-2.5"
              >
                <button
                  type="button"
                  onClick={() =>
                    onUpdatePost({
                      checklist: post.checklist.map((c) =>
                        c.id === item.id ? { ...c, done: !c.done } : c
                      ),
                    })
                  }
                  className="flex items-center gap-3 text-sm text-left flex-1 cursor-pointer"
                >
                  <span
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border transition-colors ${
                      item.done
                        ? 'border-teal-600 bg-teal-600 text-white'
                        : 'border-[var(--border-hairline)] bg-[var(--surface)]'
                    }`}
                  >
                    {item.done && <Check className="h-3.5 w-3.5 stroke-[2.5]" />}
                  </span>
                  <span
                    className={
                      item.done
                        ? 'line-through text-[var(--text-muted)]'
                        : 'text-[var(--text-primary)]'
                    }
                  >
                    {item.label}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onUpdatePost({
                      checklist: post.checklist.filter((c) => c.id !== item.id),
                    })
                  }
                  aria-label="Remove check item"
                  className="rounded p-1 text-[var(--text-muted)] hover:text-red-400 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleAddChecklist();
            }}
            className="flex items-center gap-2 pt-2"
          >
            <input
              value={newCheckLabel}
              onChange={(e) => setNewCheckLabel(e.target.value)}
              placeholder={t.addCheckItem}
              className="min-h-[42px] flex-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface)] px-3 text-sm text-[var(--text-primary)] focus:outline-none focus:border-teal-600"
            />
            <button
              type="submit"
              disabled={!newCheckLabel.trim()}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg bg-[var(--surface-elevated)] border border-[var(--border-hairline)] px-3.5 text-xs font-medium text-[var(--text-primary)] hover:border-teal-600 disabled:opacity-40 whitespace-nowrap cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add</span>
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

interface FieldBlockProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  onCopy: () => void;
  copyLabel: string;
  placeholder?: string;
  multiline?: boolean;
  rows?: number;
}

function FieldBlock({
  label,
  value,
  onChange,
  onCopy,
  copyLabel,
  placeholder,
  multiline = false,
  rows = 3,
}: FieldBlockProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-2">
        <label className="text-xs font-medium text-[var(--text-secondary)]">
          {label}
        </label>
        <button
          type="button"
          onClick={onCopy}
          disabled={!value.trim()}
          className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--text-muted)] hover:text-teal-600 dark:hover:text-teal-400 disabled:opacity-35 transition-colors whitespace-nowrap cursor-pointer"
        >
          <Copy className="h-3 w-3" />
          <span>{copyLabel}</span>
        </button>
      </div>
      {multiline ? (
        <textarea
          value={value}
          rows={rows}
          placeholder={placeholder}
          onChange={(e) => onChange(e.target.value)}
          className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--surface)] px-3 py-2.5 text-sm leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-teal-600"
        />
      ) : (
        <input
          value={value}
          placeholder={placeholder}
          onChange={(e) => onChange(e.target.value)}
          className="min-h-[42px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--surface)] px-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-teal-600"
        />
      )}
    </div>
  );
}
