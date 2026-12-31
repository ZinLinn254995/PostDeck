import React, { useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  ClipboardPaste,
  Copy,
  Download,
  Film,
  ImagePlus,
  Pencil,
  RefreshCw,
  RotateCcw,
  Share2,
  Trash2,
  X,
} from 'lucide-react';
import { Project, ProjectItem } from '../types';
import { formatBytes, Translations } from '../i18n';
import { readClipboardText } from '../androidBridge';
import { MediaThumb } from './MediaThumb';

interface UndoInfo {
  label: string;
  restore: () => void;
}

interface ProjectWorkspaceProps {
  project: Project | null;
  compact?: boolean;
  t: Translations;
  onAddText: (text: string) => void;
  onUpdateText: (itemId: string, nextText: string) => void;
  onAddFiles: (files: FileList | File[]) => void;
  onMoveItem: (itemId: string, dir: -1 | 1) => void;
  onDeleteItem: (item: ProjectItem) => void;
  onRestoreItem: (item: ProjectItem, index: number) => void;
  onCopyText: (text: string) => void;
  onCopyImage: (item: ProjectItem) => void;
  onShareMedia: (item: ProjectItem) => void;
  onSaveMedia: (item: ProjectItem) => void;
  onCreateProject: (name: string) => void;
  onNotify: (msg: string) => void;
}

export function ProjectWorkspace({
  project,
  compact = false,
  t,
  onAddText,
  onUpdateText,
  onAddFiles,
  onMoveItem,
  onDeleteItem,
  onRestoreItem,
  onCopyText,
  onCopyImage,
  onShareMedia,
  onSaveMedia,
  onCreateProject,
  onNotify,
}: ProjectWorkspaceProps) {
  const [draft, setDraft] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');
  const [isDraggingFiles, setIsDraggingFiles] = useState(false);
  const [lightboxItem, setLightboxItem] = useState<ProjectItem | null>(null);
  const [undoInfo, setUndoInfo] = useState<UndoInfo | null>(null);
  const [newProjName, setNewProjName] = useState('');
  const fileRef = useRef<HTMLInputElement | null>(null);

  if (!project) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center px-6 py-12 text-center">
        <h2 className="text-base font-semibold text-[var(--text-primary)]">
          {t.emptyProjectsTitle}
        </h2>
        <p className="mt-1.5 max-w-xs text-xs text-[var(--text-secondary)] leading-relaxed">
          {t.emptyProjectsDesc}
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onCreateProject(newProjName.trim() || 'New Project');
            setNewProjName('');
          }}
          className="mt-5 flex w-full max-w-xs gap-2"
        >
          <input
            value={newProjName}
            onChange={(e) => setNewProjName(e.target.value)}
            placeholder={t.projectNamePlaceholder}
            className="min-h-[40px] flex-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface)] px-3 text-sm text-[var(--text-primary)] focus:outline-none focus:border-teal-600"
          />
          <button
            type="submit"
            className="min-h-[40px] rounded-xl bg-teal-600 px-4 text-xs font-semibold text-white hover:bg-teal-700 cursor-pointer whitespace-nowrap"
          >
            {t.create}
          </button>
        </form>
      </div>
    );
  }

  const handlePasteDraft = async () => {
    const clip = await readClipboardText();
    if (!clip) {
      onNotify(t.clipboardEmpty);
      return;
    }
    setDraft((prev) => (prev ? `${prev}\n${clip}` : clip));
  };

  const handleSubmitText = () => {
    const clean = draft.trim();
    if (!clean) return;
    onAddText(clean);
    setDraft('');
  };

  const handleReplaceFromClipboard = async (item: ProjectItem) => {
    const clip = await readClipboardText();
    if (!clip) {
      onNotify(t.clipboardEmpty);
      return;
    }
    const previous = item.text || '';
    onUpdateText(item.id, clip);
    setUndoInfo({
      label: t.replaced,
      restore: () => {
        onUpdateText(item.id, previous);
        setUndoInfo(null);
      },
    });
    onNotify(t.replaced);
  };

  const handleDeleteWithUndo = (item: ProjectItem, idx: number) => {
    onDeleteItem(item);
    setUndoInfo({
      label: t.itemDeleted,
      restore: () => {
        onRestoreItem(item, idx);
        setUndoInfo(null);
      },
    });
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDraggingFiles(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onAddFiles(e.dataTransfer.files);
    }
  };

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setIsDraggingFiles(true);
      }}
      onDragLeave={() => setIsDraggingFiles(false)}
      onDrop={handleDrop}
      className={`flex-1 overflow-y-auto ${compact ? 'px-4 py-3.5' : 'px-4 py-5 md:px-7'}`}
    >
      <div className={`mx-auto flex flex-col gap-4 ${compact ? 'max-w-full' : 'max-w-3xl'}`}>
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

        {isDraggingFiles && (
          <div className="rounded-xl border border-dashed border-teal-600 bg-teal-600/10 px-4 py-5 text-center text-xs font-medium text-teal-700 dark:text-teal-300">
            {t.dropHint}
          </div>
        )}

        {/* Undo bar */}
        {undoInfo && (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-teal-600/35 bg-teal-600/10 px-3.5 py-2 text-xs">
            <span className="font-medium text-[var(--text-primary)] truncate">
              {undoInfo.label}
            </span>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={undoInfo.restore}
                className="inline-flex items-center gap-1 rounded-lg border border-teal-600/40 bg-[var(--surface)] px-2.5 py-1 text-xs font-semibold text-teal-700 dark:text-teal-300 cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" />
                <span>{t.undo}</span>
              </button>
              <button
                type="button"
                onClick={() => setUndoInfo(null)}
                aria-label={t.close}
                className="p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Clean Unified Composer */}
        <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface)] p-3 flex flex-col gap-2.5">
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            rows={compact ? 3 : 3}
            placeholder={t.notePlaceholder}
            className="w-full resize-y rounded-xl border border-[var(--border-hairline)] bg-[var(--canvas)] px-3.5 py-2.5 text-sm leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-teal-600"
          />

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handlePasteDraft}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-3 text-xs font-medium text-[var(--text-primary)] hover:opacity-85 cursor-pointer"
            >
              <ClipboardPaste className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
              <span>{t.paste}</span>
            </button>

            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-3 text-xs font-medium text-[var(--text-primary)] hover:opacity-85 cursor-pointer"
            >
              <ImagePlus className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
              <span>{t.addMedia}</span>
            </button>

            <button
              type="button"
              onClick={handleSubmitText}
              disabled={!draft.trim()}
              className="ml-auto inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-teal-600 px-4 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-40 cursor-pointer"
            >
              <Check className="h-3.5 w-3.5" />
              <span>{t.addNote}</span>
            </button>
          </div>
        </section>

        {/* Unified Items List */}
        {project.items.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[var(--border-hairline)] px-5 py-10 text-center text-xs text-[var(--text-secondary)] leading-relaxed">
            {t.emptyItemsDesc}
          </div>
        ) : (
          <div className="flex flex-col gap-2.5 pb-2">
            {project.items.map((item, idx) => {
              const isEditing = editingId === item.id;
              return (
                <article
                  key={item.id}
                  className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface)] overflow-hidden"
                >
                  {item.kind === 'text' ? (
                    <div className="p-3.5 flex flex-col gap-2.5">
                      {isEditing ? (
                        <>
                          <textarea
                            value={editingText}
                            onChange={(e) => setEditingText(e.target.value)}
                            rows={4}
                            autoFocus
                            className="w-full rounded-xl border border-teal-600 bg-[var(--canvas)] px-3 py-2 text-sm leading-relaxed text-[var(--text-primary)] focus:outline-none"
                          />
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={async () => {
                                const clip = await readClipboardText();
                                if (!clip) {
                                  onNotify(t.clipboardEmpty);
                                  return;
                                }
                                setEditingText(clip);
                              }}
                              className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-2.5 text-xs font-medium text-[var(--text-primary)] cursor-pointer"
                            >
                              <ClipboardPaste className="h-3 w-3 text-teal-600 dark:text-teal-400" />
                              <span>{t.paste}</span>
                            </button>
                            <div className="ml-auto flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setEditingId(null)}
                                className="min-h-[34px] rounded-lg border border-[var(--border-hairline)] px-3 text-xs font-medium text-[var(--text-secondary)] cursor-pointer"
                              >
                                {t.cancel}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  const clean = editingText.trim();
                                  if (!clean) {
                                    handleDeleteWithUndo(item, idx);
                                  } else {
                                    const prev = item.text || '';
                                    onUpdateText(item.id, clean);
                                    setUndoInfo({
                                      label: t.save,
                                      restore: () => {
                                        onUpdateText(item.id, prev);
                                        setUndoInfo(null);
                                      },
                                    });
                                  }
                                  setEditingId(null);
                                }}
                                className="min-h-[34px] rounded-lg bg-teal-600 px-3.5 text-xs font-semibold text-white hover:bg-teal-700 cursor-pointer"
                              >
                                {t.save}
                              </button>
                            </div>
                          </div>
                        </>
                      ) : (
                        <>
                          <p
                            onClick={() => onCopyText(item.text || '')}
                            className="text-sm leading-relaxed text-[var(--text-primary)] whitespace-pre-wrap break-words cursor-pointer"
                          >
                            {item.text}
                          </p>
                          <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-[var(--border-hairline)]">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => onCopyText(item.text || '')}
                                className="inline-flex min-h-[32px] items-center gap-1 rounded-lg bg-teal-600/10 border border-teal-600/30 px-2.5 text-[11px] font-semibold text-teal-700 dark:text-teal-300 hover:bg-teal-600/20 cursor-pointer"
                              >
                                <Copy className="h-3 w-3" />
                                <span>{t.copy}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleReplaceFromClipboard(item)}
                                className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-2.5 text-[11px] font-medium text-[var(--text-primary)] hover:border-teal-600/50 cursor-pointer"
                              >
                                <RefreshCw className="h-3 w-3" />
                                <span>{t.replace}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingId(item.id);
                                  setEditingText(item.text || '');
                                }}
                                className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-2.5 text-[11px] font-medium text-[var(--text-primary)] hover:border-teal-600/50 cursor-pointer"
                              >
                                <Pencil className="h-3 w-3" />
                                <span>{t.edit}</span>
                              </button>
                            </div>

                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={() => onMoveItem(item.id, -1)}
                                aria-label={t.moveUp}
                                className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--surface-elevated)] hover:text-[var(--text-primary)] disabled:opacity-30 cursor-pointer"
                              >
                                <ArrowUp className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={idx === project.items.length - 1}
                                onClick={() => onMoveItem(item.id, 1)}
                                aria-label={t.moveDown}
                                className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--surface-elevated)] hover:text-[var(--text-primary)] disabled:opacity-30 cursor-pointer"
                              >
                                <ArrowDown className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteWithUndo(item, idx)}
                                aria-label={t.delete}
                                className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-red-500/10 hover:text-red-600 dark:hover:text-red-400 cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        </>
                      )}
                    </div>
                  ) : (
                    <div className="flex flex-col sm:flex-row">
                      <button
                        type="button"
                        onClick={() => setLightboxItem(item)}
                        className={`relative shrink-0 overflow-hidden bg-slate-900 cursor-pointer ${
                          compact ? 'h-44 w-full sm:h-28 sm:w-28' : 'h-52 w-full sm:h-32 sm:w-36'
                        }`}
                      >
                        <MediaThumb item={item} className="h-full w-full" />
                        {item.kind === 'video' && (
                          <span className="absolute bottom-2 left-2 inline-flex items-center gap-1 rounded bg-black/70 px-1.5 py-0.5 text-[10px] font-medium text-white">
                            <Film className="h-3 w-3" />
                            <span>Video</span>
                          </span>
                        )}
                      </button>

                      <div className="flex flex-1 min-w-0 flex-col justify-between gap-2.5 p-3">
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-[var(--text-primary)] truncate">
                            {item.label || item.fileName || (item.kind === 'video' ? 'Video' : 'Image')}
                          </div>
                          <div className="mt-0.5 font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
                            {item.kind.toUpperCase()} · {formatBytes(item.sizeBytes)}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-[var(--border-hairline)]">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => onShareMedia(item)}
                              className="inline-flex min-h-[32px] items-center gap-1 rounded-lg bg-teal-600 px-2.5 text-[11px] font-semibold text-white hover:bg-teal-700 cursor-pointer"
                            >
                              <Share2 className="h-3 w-3" />
                              <span>{t.share}</span>
                            </button>
                            {item.kind === 'image' && (
                              <button
                                type="button"
                                onClick={() => onCopyImage(item)}
                                className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-2.5 text-[11px] font-medium text-[var(--text-primary)] hover:border-teal-600/50 cursor-pointer"
                              >
                                <Copy className="h-3 w-3" />
                                <span>{t.copy}</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => onSaveMedia(item)}
                              className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-2.5 text-[11px] font-medium text-[var(--text-primary)] hover:border-teal-600/50 cursor-pointer"
                            >
                              <Download className="h-3 w-3" />
                              <span>{t.saveToGallery}</span>
                            </button>
                          </div>

                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => onMoveItem(item.id, -1)}
                              aria-label={t.moveUp}
                              className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--surface-elevated)] hover:text-[var(--text-primary)] disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowUp className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === project.items.length - 1}
                              onClick={() => onMoveItem(item.id, 1)}
                              aria-label={t.moveDown}
                              className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--surface-elevated)] hover:text-[var(--text-primary)] disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowDown className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteWithUndo(item, idx)}
                              aria-label={t.delete}
                              className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-red-500/10 hover:text-red-600 dark:hover:text-red-400 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Media Lightbox Preview */}
      {lightboxItem && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setLightboxItem(null)}
          className="fixed inset-0 z-[110] flex flex-col items-center justify-center bg-black/85 p-4"
        >
          <button
            type="button"
            onClick={() => setLightboxItem(null)}
            aria-label={t.close}
            className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-h-[82vh] max-w-[92vw] overflow-hidden rounded-xl bg-black"
          >
            <MediaThumb
              item={lightboxItem}
              showVideoControls
              className="max-h-[82vh] max-w-[92vw] object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );
}
