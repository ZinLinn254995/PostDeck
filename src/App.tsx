import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Layers,
  Maximize2,
  Pencil,
  Plus,
  Settings,
  Trash2,
  X,
} from 'lucide-react';
import { AppSettings, AppViewMode, Project, ProjectItem } from './types';
import { formatRelativeTime, getTranslations } from './i18n';
import {
  deleteMediaBlob,
  deleteProjectById,
  loadAllProjects,
  loadSettings,
  putMediaBlob,
  replaceAllProjects,
  saveProject,
  saveSettings,
} from './db';
import { createEmptyProject } from './seedData';
import {
  closeNativeOverlay,
  collapseToNativeBubble,
  copyMediaImageToClipboard,
  copyPlainText,
  expandToNativeFullscreen,
  isAndroidOverlayHost,
  isRunningInAndroidApk,
  minimizeNativeOverlay,
  saveToGalleryOrDownload,
  shareOrDownloadMedia,
} from './androidBridge';
import { ProjectWorkspace } from './components/ProjectWorkspace';
import { SettingsModal } from './components/SettingsModal';
import { Toast } from './components/Toast';

const BUBBLE_SIZE = 56;
const EDGE_MARGIN = 12;

function getInitialViewMode(): AppViewMode {
  if (typeof window === 'undefined') return 'dialog';
  const params = new URLSearchParams(window.location.search);
  const modeParam = params.get('mode');
  if (modeParam === 'full') return 'full';
  if (modeParam === 'overlay') return 'dialog';
  // Start in Bubble Dialog version by default
  return 'dialog';
}

export default function App() {
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<AppViewMode>(() => getInitialViewMode());
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [newProjectName, setNewProjectName] = useState('');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState('');
  const [confirmDeleteProjId, setConfirmDeleteProjId] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [bubbleClosedInWeb, setBubbleClosedInWeb] = useState(false);

  // Draggable circle bubble state for web preview / non-overlay fallback
  const [bubblePos, setBubblePos] = useState<{ x: number; y: number }>(() => {
    const w = typeof window !== 'undefined' ? window.innerWidth : 420;
    const h = typeof window !== 'undefined' ? window.innerHeight : 760;
    return {
      x:
        settings.bubbleSide === 'left'
          ? EDGE_MARGIN
          : Math.max(EDGE_MARGIN, w - BUBBLE_SIZE - EDGE_MARGIN),
      y: Math.round((h * settings.bubbleYPercent) / 100),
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
  const toastTimer = useRef<number | null>(null);

  const inOverlayHost = useMemo(() => {
    if (typeof window === 'undefined') return false;
    const p = new URLSearchParams(window.location.search).get('mode');
    return p === 'overlay' || isAndroidOverlayHost();
  }, []);

  const t = getTranslations(settings.lang);

  const notify = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToastMsg(null), 2100);
  }, []);

  /* Sync theme, lang & transparent overlay class */
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
    root.lang = settings.lang;
    if (inOverlayHost) root.classList.add('overlay-host');
    else root.classList.remove('overlay-host');
    saveSettings(settings);
  }, [inOverlayHost, settings]);

  /* Load unified IndexedDB store */
  useEffect(() => {
    let mounted = true;
    loadAllProjects()
      .then((loaded) => {
        if (!mounted) return;
        setProjects(loaded);
        if (loaded.length > 0) setActiveProjectId(loaded[0].id);
        setLoading(false);
      })
      .catch(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const activeProject = useMemo(
    () => projects.find((p) => p.id === activeProjectId) || projects[0] || null,
    [activeProjectId, projects]
  );

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const persistUpdate = useCallback((projId: string, updater: (p: Project) => Project) => {
    setProjects((prev) =>
      prev
        .map((p) => {
          if (p.id !== projId) return p;
          const next = updater(p);
          void saveProject(next);
          return next;
        })
        .sort((a, b) => b.updatedAt - a.updatedAt)
    );
  }, []);

  const handleCreateProject = useCallback(
    (name: string) => {
      const next = createEmptyProject(name);
      setProjects((prev) => [next, ...prev]);
      setActiveProjectId(next.id);
      setSwitcherOpen(false);
      setNewProjectName('');
      void saveProject(next);
      notify(`${t.newProject}: ${next.name}`);
    },
    [notify, t.newProject]
  );

  const handleRenameProject = useCallback(
    (projId: string, name: string) => {
      const clean = name.trim();
      if (!clean) return;
      persistUpdate(projId, (p) => ({ ...p, name: clean, updatedAt: Date.now() }));
      setRenamingId(null);
    },
    [persistUpdate]
  );

  const handleDeleteProject = useCallback(
    async (project: Project) => {
      await deleteProjectById(project);
      setProjects((prev) => {
        const next = prev.filter((p) => p.id !== project.id);
        if (activeProjectId === project.id) {
          setActiveProjectId(next[0]?.id || null);
        }
        return next;
      });
      setConfirmDeleteProjId(null);
      notify(t.delete);
    },
    [activeProjectId, notify, t.delete]
  );

  const handleAddText = useCallback(
    (text: string) => {
      if (!activeProject) return;
      const now = Date.now();
      const item: ProjectItem = {
        id: `item_${now}_${Math.random().toString(36).slice(2, 6)}`,
        kind: 'text',
        text,
        createdAt: now,
        updatedAt: now,
      };
      persistUpdate(activeProject.id, (p) => ({
        ...p,
        items: [item, ...p.items],
        updatedAt: now,
      }));
    },
    [activeProject, persistUpdate]
  );

  const handleUpdateText = useCallback(
    (itemId: string, nextText: string) => {
      if (!activeProject) return;
      const now = Date.now();
      persistUpdate(activeProject.id, (p) => ({
        ...p,
        items: p.items.map((it) =>
          it.id === itemId ? { ...it, text: nextText, updatedAt: now } : it
        ),
        updatedAt: now,
      }));
    },
    [activeProject, persistUpdate]
  );

  const handleAddFiles = useCallback(
    async (files: FileList | File[]) => {
      if (!activeProject) return;
      const valid = Array.from(files).filter(
        (f) => f.type.startsWith('image/') || f.type.startsWith('video/')
      );
      if (valid.length === 0) return;

      const added: ProjectItem[] = [];
      for (const file of valid) {
        const now = Date.now();
        const id = `media_${now}_${Math.random().toString(36).slice(2, 7)}`;
        await putMediaBlob(id, file);
        added.push({
          id,
          kind: file.type.startsWith('video/') ? 'video' : 'image',
          label: file.name.replace(/\.[^/.]+$/, '') || 'Media',
          fileName: file.name,
          mimeType: file.type,
          sizeBytes: file.size,
          hasBlob: true,
          createdAt: now,
          updatedAt: now,
        });
      }

      persistUpdate(activeProject.id, (p) => ({
        ...p,
        items: [...added, ...p.items],
        updatedAt: Date.now(),
      }));
      notify(`+${added.length} media`);
    },
    [activeProject, notify, persistUpdate]
  );

  const handleMoveItem = useCallback(
    (itemId: string, dir: -1 | 1) => {
      if (!activeProject) return;
      persistUpdate(activeProject.id, (p) => {
        const idx = p.items.findIndex((i) => i.id === itemId);
        const target = idx + dir;
        if (idx < 0 || target < 0 || target >= p.items.length) return p;
        const arr = [...p.items];
        const [moved] = arr.splice(idx, 1);
        arr.splice(target, 0, moved);
        return { ...p, items: arr, updatedAt: Date.now() };
      });
    },
    [activeProject, persistUpdate]
  );

  const handleDeleteItem = useCallback(
    (item: ProjectItem) => {
      if (!activeProject) return;
      persistUpdate(activeProject.id, (p) => ({
        ...p,
        items: p.items.filter((i) => i.id !== item.id),
        updatedAt: Date.now(),
      }));
    },
    [activeProject, persistUpdate]
  );

  const handleRestoreItem = useCallback(
    (item: ProjectItem, index: number) => {
      if (!activeProject) return;
      persistUpdate(activeProject.id, (p) => {
        if (p.items.some((i) => i.id === item.id)) return p;
        const arr = [...p.items];
        arr.splice(Math.min(Math.max(0, index), arr.length), 0, item);
        return { ...p, items: arr, updatedAt: Date.now() };
      });
    },
    [activeProject, persistUpdate]
  );

  /* Android Share-to-PostDeck listeners */
  useEffect(() => {
    window.__postdeckReceiveSharedText = (text: string) => {
      if (text?.trim()) {
        handleAddText(text.trim());
        notify('Added shared text');
      }
    };
    window.__postdeckReceiveSharedFile = (fileName, mimeType, base64) => {
      try {
        const binary = atob(base64);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
        const file = new File([bytes], fileName, { type: mimeType });
        void handleAddFiles([file]);
      } catch {
        notify('Could not import shared file');
      }
    };
    return () => {
      delete window.__postdeckReceiveSharedText;
      delete window.__postdeckReceiveSharedFile;
    };
  }, [handleAddFiles, handleAddText, notify]);

  const handleCopyText = useCallback(
    async (text: string) => {
      const ok = await copyPlainText(text);
      notify(ok ? t.copied : 'Copy failed');
    },
    [notify, t.copied]
  );

  const handleCopyImage = useCallback(
    async (item: ProjectItem) => {
      const res = await copyMediaImageToClipboard(item);
      if (res === 'copied') notify(t.copied);
      else if (res === 'unsupported') notify('Use Share or Save for this image');
      else notify('Copy failed');
    },
    [notify, t.copied]
  );

  const handleShareMedia = useCallback(
    async (item: ProjectItem) => {
      const res = await shareOrDownloadMedia(item);
      if (res === 'downloaded') notify('Downloaded');
      else if (res === 'failed') notify('Share failed');
    },
    [notify]
  );

  const handleSaveMedia = useCallback(
    async (item: ProjectItem) => {
      const res = await saveToGalleryOrDownload(item);
      if (res === 'saved') notify('Saved to Gallery');
      else if (res === 'downloaded') notify('Downloaded');
      else notify('Save failed');
    },
    [notify]
  );

  const handleExportBackup = useCallback(() => {
    const payload = {
      app: 'PostDeck',
      version: 2,
      exportedAt: new Date().toISOString(),
      projects,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `postdeck-projects-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    notify('Backup exported');
  }, [notify, projects]);

  const handleImportBackup = useCallback(
    async (file: File) => {
      try {
        const text = await file.text();
        const parsed = JSON.parse(text) as { projects?: Project[] };
        if (!Array.isArray(parsed.projects)) {
          notify('Invalid backup JSON');
          return;
        }
        await replaceAllProjects(parsed.projects);
        setProjects(parsed.projects);
        setActiveProjectId(parsed.projects[0]?.id || null);
        notify(`Imported ${parsed.projects.length} projects`);
      } catch {
        notify('Could not read backup file');
      }
    },
    [notify]
  );

  /* Mode Transitions (Unified across Android Overlay Host, Android Fullscreen, and Web Preview) */
  const handleMinimizeToBubble = () => {
    if (inOverlayHost) {
      minimizeNativeOverlay();
      return;
    }
    setSwitcherOpen(false);
    setViewMode('bubble');
  };

  const handleExpandFullscreen = () => {
    if (inOverlayHost) {
      expandToNativeFullscreen();
      return;
    }
    setSwitcherOpen(false);
    setViewMode('full');
  };

  const handleSwitchToBubbleDialog = () => {
    if (isRunningInAndroidApk() && !inOverlayHost) {
      const ok = collapseToNativeBubble(true);
      if (ok) return;
    }
    setSwitcherOpen(false);
    setBubbleClosedInWeb(false);
    setViewMode('dialog');
  };

  const handleCloseBubbleCompletely = () => {
    if (inOverlayHost) {
      closeNativeOverlay();
      return;
    }
    setBubbleClosedInWeb(true);
    setViewMode('full');
  };

  /* Keep WebView media blob cleanup safe on project deletion (already handled in deleteProjectById) */
  void deleteMediaBlob;

  /* Web preview draggable Chat Head handlers */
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
      setOverCloseZone(Math.hypot(cx - w / 2, cy - (h - 76)) < 76);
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
        setBubbleClosedInWeb(true);
        setViewMode('full');
        return;
      }
      const snapLeft = cx < w / 2;
      const snapX = snapLeft ? EDGE_MARGIN : Math.max(EDGE_MARGIN, w - BUBBLE_SIZE - EDGE_MARGIN);
      const clampedY = Math.min(Math.max(48, bubblePos.y), Math.max(48, h - BUBBLE_SIZE - 76));
      setSnapping(true);
      setBubblePos({ x: snapX, y: clampedY });
      updateSettings({
        bubbleSide: snapLeft ? 'left' : 'right',
        bubbleYPercent: Math.round((clampedY / Math.max(1, h)) * 100),
      });
    } else {
      setIsDraggingBubble(false);
      setOverCloseZone(false);
      setViewMode('dialog');
    }
  };

  const renderProjectList = (onPick?: () => void) => (
    <div className="flex flex-col gap-3">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleCreateProject(newProjectName.trim() || `${t.projects} ${projects.length + 1}`);
          onPick?.();
        }}
        className="flex items-center gap-2"
      >
        <input
          value={newProjectName}
          onChange={(e) => setNewProjectName(e.target.value)}
          placeholder={t.projectNamePlaceholder}
          className="min-h-[38px] min-w-0 flex-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--canvas)] px-3 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-teal-600"
        />
        <button
          type="submit"
          className="inline-flex min-h-[38px] shrink-0 items-center gap-1 rounded-xl bg-teal-600 px-3 text-xs font-semibold text-white hover:bg-teal-700 cursor-pointer whitespace-nowrap"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>{t.create}</span>
        </button>
      </form>

      <div className="flex flex-col gap-1.5">
        {projects.map((p) => {
          const active = p.id === activeProject?.id;
          const isRenaming = renamingId === p.id;
          const isConfirmDel = confirmDeleteProjId === p.id;
          return (
            <div
              key={p.id}
              className={`rounded-xl border transition-colors ${
                active
                  ? 'border-teal-600/50 bg-teal-600/10'
                  : 'border-[var(--border-hairline)] bg-[var(--surface)] hover:bg-[var(--surface-elevated)]/60'
              }`}
            >
              {isRenaming ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleRenameProject(p.id, renameText);
                  }}
                  className="flex items-center gap-1.5 p-2"
                >
                  <input
                    value={renameText}
                    onChange={(e) => setRenameText(e.target.value)}
                    autoFocus
                    className="min-w-0 flex-1 rounded-lg border border-teal-600 bg-[var(--canvas)] px-2 py-1 text-xs text-[var(--text-primary)] focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="rounded-lg bg-teal-600 px-2.5 py-1 text-[11px] font-semibold text-white cursor-pointer"
                  >
                    {t.save}
                  </button>
                  <button
                    type="button"
                    onClick={() => setRenamingId(null)}
                    className="rounded-lg border border-[var(--border-hairline)] px-2 py-1 text-[11px] text-[var(--text-secondary)] cursor-pointer"
                  >
                    {t.cancel}
                  </button>
                </form>
              ) : isConfirmDel ? (
                <div className="flex items-center justify-between gap-2 px-3 py-2 text-xs">
                  <span className="text-red-700 dark:text-red-300 truncate">
                    {t.delete}?
                  </span>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteProjId(null)}
                      className="rounded-md border border-[var(--border-hairline)] bg-[var(--surface)] px-2 py-1 text-[11px] text-[var(--text-primary)] cursor-pointer"
                    >
                      {t.cancel}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteProject(p)}
                      className="rounded-md bg-red-600 px-2 py-1 text-[11px] font-semibold text-white cursor-pointer"
                    >
                      {t.delete}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-2 px-3 py-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveProjectId(p.id);
                      onPick?.();
                    }}
                    className="min-w-0 flex-1 text-left cursor-pointer"
                  >
                    <div
                      className={`text-xs font-semibold truncate ${
                        active
                          ? 'text-teal-700 dark:text-teal-300'
                          : 'text-[var(--text-primary)]'
                      }`}
                    >
                      {p.name}
                    </div>
                    <div className="mt-0.5 font-mono text-[10px] text-[var(--text-muted)] tabular-nums">
                      {p.items.length} items · {formatRelativeTime(p.updatedAt)}
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRenamingId(p.id);
                      setRenameText(p.name);
                    }}
                    aria-label={t.rename}
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--surface-elevated)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    <Pencil className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteProjId(p.id)}
                    aria-label={t.delete}
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-red-500/10 hover:text-red-600 dark:hover:text-red-400 cursor-pointer"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );

  /* Loading state */
  if (loading) {
    return (
      <div
        className={`flex h-screen w-full items-center justify-center ${
          inOverlayHost ? 'bg-transparent' : 'bg-[var(--canvas)]'
        }`}
      >
        <div className="h-7 w-7 animate-spin rounded-full border-2 border-teal-600/25 border-t-teal-600" />
      </div>
    );
  }

  /* 1. BUBBLE DIALOG VERSION (Default on launch AND 100% identical inside Android Overlay WebView!) */
  if (viewMode === 'dialog' || inOverlayHost) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label="PostDeck Bubble Dialog"
        onClick={handleMinimizeToBubble}
        className="fixed inset-0 flex items-center justify-center bg-slate-900/45 dark:bg-black/65 p-3 sm:p-5 backdrop-blur-xs"
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="flex h-[min(86vh,820px)] w-[min(94vw,680px)] flex-col overflow-hidden rounded-2xl border border-[var(--border-hairline)] bg-[var(--canvas)] text-[var(--text-primary)] shadow-2xl"
        >
          {/* Compact Dialog Header */}
          <header className="flex shrink-0 items-center justify-between gap-2 border-b border-[var(--border-hairline)] bg-[var(--surface)] px-4 py-3">
            <button
              type="button"
              onClick={() => setSwitcherOpen((v) => !v)}
              className="flex min-w-0 flex-1 items-center gap-2.5 text-left cursor-pointer"
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-teal-600 text-xs font-bold text-white">
                P
              </span>
              <div className="min-w-0">
                <div className="flex items-center gap-1 text-[11px] font-medium text-teal-700 dark:text-teal-400">
                  <span>{switcherOpen ? t.done : t.switchProject}</span>
                  <ArrowLeftRight className="h-3 w-3" />
                  <span className="font-mono tabular-nums">({projects.length})</span>
                </div>
                <div className="text-sm font-semibold text-[var(--text-primary)] truncate">
                  {activeProject ? activeProject.name : t.emptyProjectsTitle}
                </div>
              </div>
            </button>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                aria-label={t.settings}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <Settings className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={handleMinimizeToBubble}
                aria-label={t.minimize}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-elevated)] text-sm font-semibold text-[var(--text-primary)] hover:opacity-85 cursor-pointer"
              >
                —
              </button>
            </div>
          </header>

          {/* Body: Switcher OR Single Project Workspace */}
          {switcherOpen ? (
            <div className="flex-1 overflow-y-auto p-4">
              {renderProjectList(() => setSwitcherOpen(false))}
            </div>
          ) : (
            <ProjectWorkspace
              project={activeProject}
              compact
              t={t}
              onAddText={handleAddText}
              onUpdateText={handleUpdateText}
              onAddFiles={(files) => void handleAddFiles(files)}
              onMoveItem={handleMoveItem}
              onDeleteItem={handleDeleteItem}
              onRestoreItem={handleRestoreItem}
              onCopyText={(txt) => void handleCopyText(txt)}
              onCopyImage={(item) => void handleCopyImage(item)}
              onShareMedia={(item) => void handleShareMedia(item)}
              onSaveMedia={(item) => void handleSaveMedia(item)}
              onCreateProject={handleCreateProject}
              onNotify={notify}
            />
          )}

          {/* Bottom Bar: Expand Fullscreen & Close */}
          <footer className="flex shrink-0 items-center gap-2 border-t border-[var(--border-hairline)] bg-[var(--surface)] px-4 py-2.5">
            <button
              type="button"
              onClick={handleExpandFullscreen}
              className="flex min-h-[40px] flex-1 items-center justify-center gap-2 rounded-xl bg-teal-600 px-3 text-xs font-semibold text-white hover:bg-teal-700 cursor-pointer"
            >
              <Maximize2 className="h-3.5 w-3.5" />
              <span>{t.expandFull}</span>
            </button>
            <button
              type="button"
              onClick={handleCloseBubbleCompletely}
              aria-label={t.close}
              className="flex h-[40px] w-[40px] items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </footer>
        </div>

        <SettingsModal
          open={settingsOpen}
          settings={settings}
          t={t}
          onClose={() => setSettingsOpen(false)}
          onUpdateSettings={updateSettings}
          onExportBackup={handleExportBackup}
          onImportBackup={(f) => void handleImportBackup(f)}
          onNotify={notify}
        />
        <Toast message={toastMsg} />
      </div>
    );
  }

  /* 2. FULLSCREEN VERSION (also hosts the minimized circular Bubble on Web Preview) */
  return (
    <div className="flex h-screen w-full overflow-hidden bg-[var(--canvas)] text-[var(--text-primary)]">
      {/* Tablet/Desktop Left Project Rail */}
      <aside className="hidden md:flex md:w-[252px] lg:w-[276px] shrink-0 flex-col border-r border-[var(--border-hairline)] bg-[var(--surface)]">
        <div className="flex items-center justify-between gap-2 border-b border-[var(--border-hairline)] px-4 py-3.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-teal-600 text-xs font-bold text-white">
              P
            </span>
            <span className="text-sm font-bold tracking-tight truncate">{t.appName}</span>
          </div>
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            aria-label={t.settings}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--surface-elevated)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <Settings className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-3">{renderProjectList()}</div>

        <div className="border-t border-[var(--border-hairline)] p-3">
          <button
            type="button"
            onClick={handleSwitchToBubbleDialog}
            className="flex min-h-[40px] w-full items-center justify-center gap-2 rounded-xl bg-teal-600 px-3 text-xs font-semibold text-white hover:bg-teal-700 cursor-pointer"
          >
            <Layers className="h-4 w-4" />
            <span>{t.toBubble}</span>
          </button>
        </div>
      </aside>

      {/* Main Active Project Area */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <header className="flex shrink-0 items-center justify-between gap-2 border-b border-[var(--border-hairline)] bg-[var(--surface)] px-4 py-3 md:px-6">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            {/* Mobile Project Switcher Trigger */}
            <button
              type="button"
              onClick={() => setSwitcherOpen((v) => !v)}
              className="flex md:hidden min-w-0 items-center gap-2 text-left cursor-pointer"
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-teal-600 text-[11px] font-bold text-white">
                P
              </span>
              <span className="text-sm font-semibold text-[var(--text-primary)] truncate">
                {activeProject ? activeProject.name : t.appName}
              </span>
              <ArrowLeftRight className="h-3.5 w-3.5 shrink-0 text-teal-600 dark:text-teal-400" />
            </button>

            <h1 className="hidden md:block text-sm font-semibold text-[var(--text-primary)] truncate">
              {activeProject ? activeProject.name : t.emptyProjectsTitle}
            </h1>
            {activeProject && (
              <span className="hidden md:inline font-mono text-[11px] text-[var(--text-muted)] tabular-nums shrink-0">
                {activeProject.items.length} items
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              aria-label={t.settings}
              className="flex md:hidden h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-elevated)] text-[var(--text-secondary)] cursor-pointer"
            >
              <Settings className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={handleSwitchToBubbleDialog}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-teal-600 px-3 text-xs font-semibold text-white hover:bg-teal-700 cursor-pointer whitespace-nowrap"
            >
              <Layers className="h-3.5 w-3.5" />
              <span>{t.toBubble}</span>
            </button>
          </div>
        </header>

        {/* Mobile Project Drawer Sheet */}
        {switcherOpen && (
          <div className="md:hidden max-h-[55vh] overflow-y-auto border-b border-[var(--border-hairline)] bg-[var(--surface)] p-4">
            {renderProjectList(() => setSwitcherOpen(false))}
          </div>
        )}

        <ProjectWorkspace
          project={activeProject}
          t={t}
          onAddText={handleAddText}
          onUpdateText={handleUpdateText}
          onAddFiles={(files) => void handleAddFiles(files)}
          onMoveItem={handleMoveItem}
          onDeleteItem={handleDeleteItem}
          onRestoreItem={handleRestoreItem}
          onCopyText={(txt) => void handleCopyText(txt)}
          onCopyImage={(item) => void handleCopyImage(item)}
          onShareMedia={(item) => void handleShareMedia(item)}
          onSaveMedia={(item) => void handleSaveMedia(item)}
          onCreateProject={handleCreateProject}
          onNotify={notify}
        />
      </div>

      {/* Minimized Draggable Chat Head Bubble (Web Preview / Fallback) */}
      {viewMode === 'bubble' && !bubbleClosedInWeb && (
        <>
          {isDraggingBubble && (
            <div className="pointer-events-none fixed inset-x-0 bottom-0 z-[72] flex items-end justify-center pb-10">
              <div
                className={`flex h-16 w-16 items-center justify-center rounded-full border-2 text-white shadow-2xl transition-transform duration-150 ${
                  overCloseZone
                    ? 'scale-120 border-red-300 bg-red-600'
                    : 'scale-100 border-slate-300 bg-slate-800/90'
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
            aria-label="Open PostDeck Bubble"
            style={{
              left: `${bubblePos.x}px`,
              top: `${bubblePos.y}px`,
              width: `${BUBBLE_SIZE}px`,
              height: `${BUBBLE_SIZE}px`,
              transition: snapping
                ? 'left 190ms cubic-bezier(0.16, 1, 0.3, 1), top 190ms cubic-bezier(0.16, 1, 0.3, 1)'
                : 'none',
            }}
            className="fixed z-[75] flex items-center justify-center rounded-full border-2 border-teal-200 bg-teal-600 text-lg font-bold text-white shadow-[0_8px_24px_rgba(13,148,136,0.34)] hover:bg-teal-700 cursor-grab active:cursor-grabbing touch-none select-none"
          >
            P
          </button>
        </>
      )}

      <SettingsModal
        open={settingsOpen}
        settings={settings}
        t={t}
        onClose={() => setSettingsOpen(false)}
        onUpdateSettings={updateSettings}
        onExportBackup={handleExportBackup}
        onImportBackup={(f) => void handleImportBackup(f)}
        onNotify={notify}
      />
      <Toast message={toastMsg} />
    </div>
  );
}
