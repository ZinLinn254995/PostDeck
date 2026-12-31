import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  CopyPlus,
  Film,
  Layers,
  LayoutGrid,
  Plus,
  Search,
  Settings,
  Trash2,
} from 'lucide-react';
import {
  AppSettings,
  CaptureSlot,
  MediaItem,
  NavView,
  OverlayPurpose,
  OverlayViewMode,
  PlatformId,
  PostStatus,
  SimulationPost,
} from './types';
import {
  formatRelativeTime,
  getTranslations,
} from './i18n';
import {
  deleteMediaBlob,
  deletePostById,
  loadAllPosts,
  loadSettings,
  putMediaBlob,
  replaceAllPosts,
  restoreSeedSamples,
  savePost,
  saveSettings,
} from './db';
import { createEmptyPost } from './seedData';
import {
  collapseToNativeBubble,
  copyMediaImageToClipboard,
  copyPlainText,
  isRunningInAndroidApk,
  NativePostPayload,
  pinTopOrDownloadMedia,
  shareOrDownloadMedia,
  syncAllPostsToNative,
} from './androidBridge';
import { MediaThumb } from './components/MediaThumb';
import { SimulationPostCard } from './components/SimulationPostCard';
import { PostInspector } from './components/PostInspector';
import { OverlayShelf } from './components/OverlayShelf';
import { MediaVaultView } from './components/MediaVaultView';
import { SettingsView } from './components/OverlayGuideAndSettings';
import { Toast } from './components/Toast';

type QueueFilter = 'all' | 'drafts' | 'ready' | 'posted';

const STATUS_DOT_COLOR: Record<PostStatus, string> = {
  idea: 'text-slate-500 dark:text-slate-400',
  scripting: 'text-sky-700 dark:text-sky-400',
  generating: 'text-teal-700 dark:text-teal-400',
  editing: 'text-indigo-600 dark:text-indigo-400',
  ready: 'text-emerald-700 dark:text-emerald-400',
  posted: 'text-slate-500 dark:text-slate-400',
};

export default function App() {
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [posts, setPosts] = useState<SimulationPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [nav, setNav] = useState<NavView>('feed');
  const [selectedPostId, setSelectedPostId] = useState<string | null>(null);
  const [mobileShowDetail, setMobileShowDetail] = useState(false);
  const [search, setSearch] = useState('');
  const [queueFilter, setQueueFilter] = useState<QueueFilter>('all');
  const [platformFilter, setPlatformFilter] = useState<'all' | PlatformId>('all');
  const [overlayMode, setOverlayMode] = useState<OverlayViewMode>('bubble');
  const [overlayPurpose, setOverlayPurpose] = useState<OverlayPurpose>('save');
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const toastTimer = useRef<number | null>(null);
  const mediaInputRef = useRef<HTMLInputElement | null>(null);
  const t = getTranslations(settings.lang);

  const notify = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToastMsg(null), 2200);
  }, []);

  /* Sync theme & lang on <html> */
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    root.lang = settings.lang;
    saveSettings(settings);
  }, [settings]);

  /* Initial IndexedDB load */
  useEffect(() => {
    let mounted = true;
    loadAllPosts()
      .then((loaded) => {
        if (!mounted) return;
        setPosts(loaded);
        if (loaded.length > 0) setSelectedPostId(loaded[0].id);
        setLoading(false);
      })
      .catch(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const activePost = useMemo(
    () => posts.find((p) => p.id === selectedPostId) || posts[0] || null,
    [posts, selectedPostId]
  );

  /* Keep single native Android PostStore synced with all Simulation Posts */
  useEffect(() => {
    if (!loading) {
      syncAllPostsToNative(posts, activePost?.id || '');
    }
  }, [posts, activePost?.id, loading]);

  const handleOpenBubble = useCallback(
    (purpose?: OverlayPurpose) => {
      if (purpose) setOverlayPurpose(purpose);
      if (isRunningInAndroidApk()) {
        const ok = collapseToNativeBubble(true);
        if (!ok) {
          notify('Please allow Display over other apps first');
        }
        return;
      }
      setOverlayMode((m) => (m === 'dialog' || m === 'switcher' ? 'bubble' : 'dialog'));
    },
    [notify]
  );

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const updatePost = useCallback((postId: string, patch: Partial<SimulationPost>) => {
    setPosts((prev) =>
      prev
        .map((p) => {
          if (p.id !== postId) return p;
          const updated: SimulationPost = {
            ...p,
            ...patch,
            updatedAt: Date.now(),
          };
          void savePost(updated);
          return updated;
        })
        .sort((a, b) => b.updatedAt - a.updatedAt)
    );
  }, []);

  const createNewPost = useCallback(
    (title?: string) => {
      const next = createEmptyPost(title || t.newPost);
      setPosts((prev) => [next, ...prev]);
      setSelectedPostId(next.id);
      setNav('feed');
      setMobileShowDetail(true);
      void savePost(next);
      notify(`${t.newPost}: ${next.title}`);
    },
    [notify, t.newPost]
  );

  const handleDuplicatePost = useCallback(
    (post: SimulationPost) => {
      const now = Date.now();
      const copy: SimulationPost = {
        ...post,
        id: `post_${now}_${Math.random().toString(36).slice(2, 6)}`,
        title: `${post.title} (Copy)`,
        status: 'idea',
        platforms: {
          tiktok: { ...post.platforms.tiktok, posted: false, postedAt: undefined },
          facebook: { ...post.platforms.facebook, posted: false, postedAt: undefined },
          youtube: { ...post.platforms.youtube, posted: false, postedAt: undefined },
        },
        media: post.media.map((m) => ({ ...m, hasBlob: false })),
        createdAt: now,
        updatedAt: now,
      };
      setPosts((prev) => [copy, ...prev]);
      setSelectedPostId(copy.id);
      void savePost(copy);
      notify(t.duplicatePost);
    },
    [notify, t.duplicatePost]
  );

  const handleDeletePost = useCallback(
    async (post: SimulationPost) => {
      await deletePostById(post);
      setPosts((prev) => {
        const next = prev.filter((p) => p.id !== post.id);
        if (selectedPostId === post.id) {
          setSelectedPostId(next[0]?.id || null);
          setMobileShowDetail(false);
        }
        return next;
      });
      setConfirmDeleteId(null);
      notify(t.deletePost);
    },
    [notify, selectedPostId, t.deletePost]
  );

  const handleAddFiles = useCallback(
    async (postId: string, files: FileList | File[]) => {
      const list = Array.from(files).filter(
        (f) => f.type.startsWith('image/') || f.type.startsWith('video/')
      );
      if (list.length === 0) {
        notify('Select image or video files');
        return;
      }

      const added: MediaItem[] = [];
      for (const file of list) {
        const id = `media_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
        await putMediaBlob(id, file);
        const kind = file.type.startsWith('video/') ? 'video' : 'image';
        const baseName = file.name.replace(/\.[^/.]+$/, '');
        added.push({
          id,
          kind,
          label: baseName || (kind === 'video' ? 'Video Clip' : 'Image'),
          fileName: file.name,
          mimeType: file.type,
          sizeBytes: file.size,
          hasBlob: true,
          createdAt: Date.now(),
        });
      }

      setPosts((prev) =>
        prev.map((p) => {
          if (p.id !== postId) return p;
          const updated: SimulationPost = {
            ...p,
            media: [...p.media, ...added],
            updatedAt: Date.now(),
          };
          void savePost(updated);
          return updated;
        })
      );
      notify(`+${added.length} media saved`);
    },
    [notify]
  );

  const handleCaptureText = useCallback(
    (slot: CaptureSlot, text: string) => {
      const target = activePost;
      if (!target) {
        const fresh = createEmptyPost(slot === 'title' ? text.slice(0, 48) : 'Quick Draft');
        if (slot === 'imagePrompt' || slot === 'videoPrompt') {
          fresh.prompts = [
            {
              id: `pr_${Date.now()}`,
              kind: slot === 'imagePrompt' ? 'image' : 'video',
              tool: 'AI Tool',
              sceneLabel: 'Captured',
              text,
              createdAt: Date.now(),
            },
          ];
        } else {
          fresh[slot] = text;
        }
        setPosts((prev) => [fresh, ...prev]);
        setSelectedPostId(fresh.id);
        void savePost(fresh);
        notify(`Saved to ${t.slotLabels[slot]}`);
        return;
      }

      if (slot === 'imagePrompt' || slot === 'videoPrompt') {
        const newPrompt = {
          id: `pr_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          kind: (slot === 'imagePrompt' ? 'image' : 'video') as 'image' | 'video',
          tool: 'AI Tool',
          sceneLabel: `Scene ${target.prompts.length + 1}`,
          text,
          createdAt: Date.now(),
        };
        updatePost(target.id, { prompts: [newPrompt, ...target.prompts] });
      } else if (slot === 'title' || slot === 'hook' || slot === 'hashtags') {
        updatePost(target.id, { [slot]: text });
      } else {
        const prevVal = target[slot];
        updatePost(target.id, {
          [slot]: prevVal ? `${prevVal}\n${text}` : text,
        });
      }
      notify(`Saved → ${t.slotLabels[slot]}`);
    },
    [activePost, notify, t.slotLabels, updatePost]
  );

  /* Two-way native callbacks: anything done inside the single Android Bubble updates IndexedDB */
  useEffect(() => {
    const mergeNativeCapture = (postId: string, slot: CaptureSlot, text: string) => {
      setPosts((prev) => {
        const exists = prev.some((p) => p.id === postId);
        if (!exists) return prev;
        return prev
          .map((p) => {
            if (p.id !== postId) return p;
            let updated: SimulationPost = { ...p, updatedAt: Date.now() };
            if (slot === 'imagePrompt' || slot === 'videoPrompt') {
              const newPrompt = {
                id: `pr_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
                kind: (slot === 'imagePrompt' ? 'image' : 'video') as 'image' | 'video',
                tool: 'AI Tool',
                sceneLabel: `Scene ${p.prompts.length + 1}`,
                text,
                createdAt: Date.now(),
              };
              updated.prompts = [newPrompt, ...p.prompts];
            } else if (slot === 'title' || slot === 'hook' || slot === 'hashtags') {
              updated = { ...updated, [slot]: text };
            } else {
              const prevVal = p[slot];
              updated = { ...updated, [slot]: prevVal ? `${prevVal}\n${text}` : text };
            }
            void savePost(updated);
            return updated;
          })
          .sort((a, b) => b.updatedAt - a.updatedAt);
      });
    };

    window.__postdeckNativeCapture = mergeNativeCapture;

    window.__postdeckNativeCreatePost = (postJson) => {
      try {
        const np = JSON.parse(postJson) as NativePostPayload;
        const fresh = createEmptyPost(np.title || 'Quick Post');
        fresh.id = np.id;
        fresh.updatedAt = np.updatedAt || Date.now();
        setPosts((prev) => {
          if (prev.some((p) => p.id === fresh.id)) return prev;
          void savePost(fresh);
          return [fresh, ...prev];
        });
        setSelectedPostId(fresh.id);
      } catch {
        // Ignore malformed payloads
      }
    };

    window.__postdeckNativeSelectPost = (postId) => {
      setSelectedPostId(postId);
    };

    window.__postdeckNativeHydrate = (payloadJson) => {
      try {
        const parsed = JSON.parse(payloadJson) as {
          activePostId?: string;
          posts?: NativePostPayload[];
        };
        if (!Array.isArray(parsed.posts) || parsed.posts.length === 0) return;
        setPosts((prev) => {
          const map = new Map(prev.map((p) => [p.id, p]));
          let changed = false;
          for (const np of parsed.posts || []) {
            const existing = map.get(np.id);
            if (!existing) {
              const fresh = createEmptyPost(np.title || 'Quick Post');
              fresh.id = np.id;
              fresh.hook = np.hook || '';
              fresh.caption = np.caption || '';
              fresh.hashtags = np.hashtags || '';
              fresh.firstComment = np.firstComment || '';
              fresh.script = np.script || '';
              fresh.updatedAt = np.updatedAt || Date.now();
              if (np.imagePrompt) {
                fresh.prompts.push({
                  id: `pr_img_${np.id}`,
                  kind: 'image',
                  tool: 'AI Tool',
                  sceneLabel: 'Scene 1',
                  text: np.imagePrompt,
                  createdAt: Date.now(),
                });
              }
              if (np.videoPrompt) {
                fresh.prompts.push({
                  id: `pr_vid_${np.id}`,
                  kind: 'video',
                  tool: 'AI Tool',
                  sceneLabel: 'Scene 1',
                  text: np.videoPrompt,
                  createdAt: Date.now(),
                });
              }
              map.set(fresh.id, fresh);
              void savePost(fresh);
              changed = true;
            } else if ((np.updatedAt || 0) > existing.updatedAt) {
              const updated: SimulationPost = {
                ...existing,
                title: np.title || existing.title,
                hook: np.hook ?? existing.hook,
                caption: np.caption ?? existing.caption,
                hashtags: np.hashtags ?? existing.hashtags,
                firstComment: np.firstComment ?? existing.firstComment,
                script: np.script ?? existing.script,
                updatedAt: np.updatedAt || Date.now(),
              };
              map.set(updated.id, updated);
              void savePost(updated);
              changed = true;
            }
          }
          if (!changed) return prev;
          return Array.from(map.values()).sort((a, b) => b.updatedAt - a.updatedAt);
        });
        if (parsed.activePostId) {
          setSelectedPostId(parsed.activePostId);
        }
      } catch {
        // Ignore malformed hydration payloads
      }
    };

    window.__postdeckReceiveSharedFile = (fileName, mimeType, base64) => {
      try {
        const binary = atob(base64);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) {
          bytes[i] = binary.charCodeAt(i);
        }
        const file = new File([bytes], fileName, { type: mimeType });
        const targetId = activePost?.id;
        if (targetId) {
          void handleAddFiles(targetId, [file]);
        }
      } catch {
        notify('Could not import shared file');
      }
    };

    return () => {
      delete window.__postdeckNativeCapture;
      delete window.__postdeckNativeCreatePost;
      delete window.__postdeckNativeSelectPost;
      delete window.__postdeckNativeHydrate;
      delete window.__postdeckReceiveSharedFile;
    };
  }, [activePost?.id, handleAddFiles, notify]);

  const handleCopy = useCallback(
    async (text: string, label: string) => {
      const ok = await copyPlainText(text);
      notify(ok ? `${t.copied}: ${label}` : 'Copy failed');
    },
    [notify, t.copied]
  );

  const handleCopyImage = useCallback(
    async (item: MediaItem) => {
      const res = await copyMediaImageToClipboard(item);
      if (res === 'copied') notify(`${t.copied}: ${item.label}`);
      else if (res === 'unsupported') notify('Image clipboard unsupported — use Share/Save');
      else notify('Could not copy image');
    },
    [notify, t.copied]
  );

  const handleShareMedia = useCallback(
    async (item: MediaItem, platform?: PlatformId) => {
      const res = await shareOrDownloadMedia(item, platform);
      if (res === 'shared') notify(`Shared: ${item.label}`);
      else if (res === 'downloaded') notify(`Downloaded: ${item.label}`);
      else notify('Share failed');
    },
    [notify]
  );

  const handlePinOrDownload = useCallback(
    async (item: MediaItem) => {
      const res = await pinTopOrDownloadMedia(item);
      if (res === 'pinned') notify('Pinned to top of Gallery');
      else if (res === 'downloaded') notify(`Saved: ${item.fileName}`);
      else notify('Save failed');
    },
    [notify]
  );

  const handleExportBackup = useCallback(() => {
    const payload = {
      app: 'PostDeck',
      version: 1,
      exportedAt: new Date().toISOString(),
      settings,
      posts,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `postdeck-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    notify('Backup exported');
  }, [notify, posts, settings]);

  const handleImportBackup = useCallback(
    async (file: File) => {
      try {
        const text = await file.text();
        const parsed = JSON.parse(text) as { posts?: SimulationPost[] };
        if (!Array.isArray(parsed.posts)) {
          notify('Invalid backup JSON');
          return;
        }
        await replaceAllPosts(parsed.posts);
        setPosts(parsed.posts);
        setSelectedPostId(parsed.posts[0]?.id || null);
        notify(`Restored ${parsed.posts.length} posts`);
      } catch {
        notify('Could not read backup file');
      }
    },
    [notify]
  );

  const handleRestoreDemo = useCallback(async () => {
    const seeded = await restoreSeedSamples();
    setPosts(seeded);
    setSelectedPostId(seeded[0]?.id || null);
    notify('Sample posts restored');
  }, [notify]);

  const filteredPosts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return posts.filter((p) => {
      if (nav === 'ready' && p.status !== 'ready') return false;
      if (nav === 'feed') {
        if (queueFilter === 'drafts' && (p.status === 'ready' || p.status === 'posted')) return false;
        if (queueFilter === 'ready' && p.status !== 'ready') return false;
        if (queueFilter === 'posted' && p.status !== 'posted') return false;
      }
      if (platformFilter !== 'all' && !p.platforms[platformFilter].enabled) return false;
      if (q) {
        const hay = `${p.title} ${p.hook} ${p.caption} ${p.hashtags} ${p.script}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [nav, platformFilter, posts, queueFilter, search]);

  const navItems: { id: NavView; label: string; icon: typeof LayoutGrid; count?: number }[] = [
    { id: 'feed', label: t.navFeed, icon: LayoutGrid, count: posts.length },
    {
      id: 'ready',
      label: t.navReady,
      icon: CheckCircle2,
      count: posts.filter((p) => p.status === 'ready').length,
    },
    { id: 'vault', label: t.navVault, icon: Film },
    { id: 'settings', label: t.navSettings, icon: Settings },
  ];

  const isQueueView = nav === 'feed' || nav === 'ready';

  return (
    <div className="flex h-screen w-full overflow-hidden bg-[var(--canvas)] text-[var(--text-primary)]">
      {/* LEFT NAVIGATION RAIL (Tablet compact md:w-[72px], Wide Studio lg:w-56) */}
      <aside className="hidden md:flex md:w-[72px] lg:w-56 shrink-0 flex-col justify-between border-r border-[var(--border-hairline)] bg-[var(--surface)] px-2.5 lg:px-4 py-4">
        <div className="flex flex-col gap-6">
          {/* Brand Wordmark */}
          <button
            type="button"
            onClick={() => setNav('feed')}
            className="flex items-center justify-center lg:justify-start gap-2.5 px-1.5 text-left cursor-pointer"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-teal-600 text-white font-bold text-sm">
              P
            </span>
            <span className="hidden lg:inline text-base font-bold tracking-tight whitespace-nowrap">
              {t.appName}
            </span>
          </button>

          {/* Primary Nav */}
          <nav className="flex flex-col gap-1" aria-label="Main navigation">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = nav === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setNav(item.id);
                    setMobileShowDetail(false);
                  }}
                  title={item.label}
                  className={`flex items-center justify-center lg:justify-between gap-2.5 rounded-lg px-2.5 py-2.5 text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-[var(--surface-elevated)] text-[var(--text-primary)]'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--surface-elevated)]/60 hover:text-[var(--text-primary)]'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        active ? 'text-teal-600 dark:text-teal-400' : ''
                      }`}
                    />
                    <span className="hidden lg:inline truncate">{item.label}</span>
                  </span>
                  {typeof item.count === 'number' && (
                    <span className="hidden lg:inline font-mono text-[11px] tabular-nums text-[var(--text-muted)]">
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Overlay Shelf Toggle */}
        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={() => handleOpenBubble()}
            className="flex items-center justify-center lg:justify-start gap-2 rounded-lg bg-teal-600 px-2.5 lg:px-3.5 py-2.5 text-xs font-semibold text-white hover:bg-teal-700 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Layers className="h-4 w-4 shrink-0" />
            <span className="hidden lg:inline">Bubble Mode</span>
          </button>
        </div>
      </aside>

      {/* MAIN CONTENT REGION */}
      <div className="flex flex-1 min-w-0 flex-col overflow-hidden">
        {/* Compact Mobile Top Bar (<= 52px to stay well inside 15% sticky cap) */}
        <header className="flex md:hidden h-13 shrink-0 items-center justify-between gap-3 border-b border-[var(--border-hairline)] bg-[var(--surface)] px-4">
          {mobileShowDetail && isQueueView ? (
            <button
              type="button"
              onClick={() => setMobileShowDetail(false)}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--text-primary)] whitespace-nowrap cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>{t.backToQueue}</span>
            </button>
          ) : (
            <span className="text-base font-bold tracking-tight text-[var(--text-primary)] whitespace-nowrap">
              {t.appName}
            </span>
          )}
          <button
            type="button"
            onClick={() => handleOpenBubble()}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-teal-600 px-3 text-xs font-semibold text-white hover:bg-teal-700 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Layers className="h-3.5 w-3.5" />
            <span>Bubble</span>
          </button>
        </header>

        {/* WORKSPACE VIEWS */}
        <main className="flex flex-1 min-h-0 overflow-hidden pb-14 md:pb-0">
          {isQueueView ? (
            <div className="flex flex-1 min-w-0 overflow-hidden">
              {/* CENTER QUEUE PANE (Compact) */}
              <section
                className={`${
                  mobileShowDetail ? 'hidden md:flex' : 'flex'
                } w-full md:w-[260px] lg:w-[276px] xl:w-[296px] shrink-0 flex-col border-r border-[var(--border-hairline)] bg-[var(--canvas)]`}
              >
                {/* Compact Queue Header & Search */}
                <div className="flex flex-col gap-2 border-b border-[var(--border-hairline)] px-3 py-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <h1 className="text-xs font-semibold text-[var(--text-primary)] truncate">
                      {nav === 'ready' ? t.navReady : t.navFeed}
                    </h1>
                    <button
                      type="button"
                      onClick={() => createNewPost()}
                      className="inline-flex min-h-[30px] items-center gap-1 rounded-md border border-[var(--border-hairline)] bg-[var(--surface)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-primary)] hover:border-teal-600 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Plus className="h-3 w-3 text-teal-600 dark:text-teal-400" />
                      <span>{t.newPost}</span>
                    </button>
                  </div>

                  <div className="relative">
                    <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[var(--text-muted)]" />
                    <input
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder={t.searchPlaceholder}
                      className="min-h-[34px] w-full rounded-md border border-[var(--border-hairline)] bg-[var(--surface)] pl-8 pr-2.5 py-1 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-teal-600"
                    />
                  </div>

                  {/* Compact Status Filter + Platform Row */}
                  <div className="flex flex-col gap-1.5">
                    {nav === 'feed' && (
                      <div className="grid grid-cols-4 gap-0.5 rounded-md bg-[var(--surface-elevated)] p-0.5">
                        {(
                          [
                            { id: 'all', label: t.allStatuses },
                            { id: 'drafts', label: t.statusDrafts },
                            { id: 'ready', label: 'Ready' },
                            { id: 'posted', label: 'Posted' },
                          ] as { id: QueueFilter; label: string }[]
                        ).map((f) => (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => setQueueFilter(f.id)}
                            className={`rounded py-1.5 px-0.5 text-[10px] font-medium leading-normal transition-colors whitespace-nowrap truncate cursor-pointer ${
                              queueFilter === f.id
                                ? 'bg-[var(--surface)] text-[var(--text-primary)] shadow-sm'
                                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                            }`}
                          >
                            {f.label}
                          </button>
                        ))}
                      </div>
                    )}

                    <div className="flex items-center gap-3 text-[11px] px-0.5">
                      {(['all', 'tiktok', 'facebook', 'youtube'] as const).map((pf) => (
                        <button
                          key={pf}
                          type="button"
                          onClick={() => setPlatformFilter(pf)}
                          className={`font-medium transition-colors capitalize whitespace-nowrap cursor-pointer ${
                            platformFilter === pf
                              ? 'text-teal-700 dark:text-teal-400 underline underline-offset-4'
                              : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                          }`}
                        >
                          {pf === 'all' ? t.filterAll : pf}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Compact Queue Cards List */}
                <div className="flex-1 overflow-y-auto divide-y divide-[var(--border-hairline)]">
                  {loading ? (
                    <div className="p-3 flex flex-col gap-2.5">
                      {[1, 2, 3].map((i) => (
                        <div key={i} className="flex gap-2.5 animate-pulse">
                          <div className="h-12 w-10 rounded-md bg-[var(--surface-elevated)]" />
                          <div className="flex-1 flex flex-col gap-1.5 py-0.5">
                            <div className="h-3 w-3/4 rounded bg-[var(--surface-elevated)]" />
                            <div className="h-2.5 w-1/2 rounded bg-[var(--surface-elevated)]" />
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : filteredPosts.length === 0 ? (
                    <div className="px-4 py-10 text-center">
                      <div className="text-xs font-medium text-[var(--text-primary)]">
                        {t.emptyPostsTitle}
                      </div>
                      <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                        {t.emptyPostsDesc}
                      </p>
                      <button
                        type="button"
                        onClick={() => createNewPost()}
                        className="mt-3 inline-flex items-center gap-1 rounded-md bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-700 cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>{t.newPost}</span>
                      </button>
                    </div>
                  ) : (
                    filteredPosts.map((post) => {
                      const active = post.id === activePost?.id;
                      const enabledPlatforms = (['tiktok', 'facebook', 'youtube'] as PlatformId[])
                        .filter((pid) => post.platforms[pid].enabled)
                        .map((pid) => (pid === 'tiktok' ? 'TT' : pid === 'facebook' ? 'FB' : 'YT'))
                        .join('/');

                      return (
                        <button
                          key={post.id}
                          type="button"
                          onClick={() => {
                            setSelectedPostId(post.id);
                            setMobileShowDetail(true);
                          }}
                          className={`w-full flex items-center gap-2.5 px-3 py-2.5 text-left transition-colors cursor-pointer ${
                            active
                              ? 'bg-[var(--surface)]'
                              : 'hover:bg-[var(--surface)]/65'
                          }`}
                        >
                          <div className="h-12 w-10 shrink-0 overflow-hidden rounded-md bg-slate-900">
                            <MediaThumb item={post.media[0]} className="h-full w-full" />
                          </div>
                          <div className="flex-1 min-w-0 flex flex-col gap-0.5">
                            <div
                              className={`text-[13px] font-semibold truncate ${
                                active
                                  ? 'text-teal-700 dark:text-teal-400'
                                  : 'text-[var(--text-primary)]'
                              }`}
                            >
                              {post.title}
                            </div>
                            <div className="flex items-center gap-1 text-[10px] text-[var(--text-muted)] font-mono tabular-nums truncate">
                              <span className={`font-sans font-medium ${STATUS_DOT_COLOR[post.status]}`}>
                                {t.statusLabels[post.status]}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span>{enabledPlatforms || '—'}</span>
                              <span aria-hidden="true">·</span>
                              <span>{post.media.length}m</span>
                              <span aria-hidden="true">·</span>
                              <span>{formatRelativeTime(post.updatedAt)}</span>
                            </div>
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              </section>

              {/* RIGHT STUDIO WORKSPACE (Simulation Preview + Inspector Side-by-Side) */}
              <section
                className={`${
                  mobileShowDetail ? 'flex' : 'hidden md:flex'
                } flex-1 min-w-0 flex-col overflow-hidden bg-[var(--canvas)]`}
              >
                {!activePost ? (
                  <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
                    <div className="text-base font-semibold text-[var(--text-primary)]">
                      {t.emptyPostsTitle}
                    </div>
                    <p className="mt-2 text-sm text-[var(--text-muted)] max-w-sm">
                      {t.emptyPostsDesc}
                    </p>
                    <button
                      type="button"
                      onClick={() => createNewPost()}
                      className="mt-5 inline-flex items-center gap-2 rounded-lg bg-teal-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-teal-700 cursor-pointer"
                    >
                      <Plus className="h-4 w-4" />
                      <span>{t.newPost}</span>
                    </button>
                  </div>
                ) : (
                  <>
                    {/* Studio Post Action Header */}
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] bg-[var(--surface)] px-4 md:px-6 py-3 shrink-0">
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-semibold text-[var(--text-primary)] truncate">
                          {activePost.title}
                        </div>
                        <div className="text-[11px] text-[var(--text-muted)] font-mono tabular-nums">
                          {t.statusLabels[activePost.status]} · {activePost.aspectRatio} ·{' '}
                          {activePost.media.length} media
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleOpenBubble('post')}
                          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-teal-600/40 bg-teal-600/10 px-2.5 text-xs font-medium text-teal-700 dark:text-teal-300 hover:bg-teal-600/20 whitespace-nowrap cursor-pointer"
                        >
                          <Layers className="h-3.5 w-3.5" />
                          <span>Bubble</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDuplicatePost(activePost)}
                          title={t.duplicatePost}
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-elevated)] cursor-pointer"
                        >
                          <CopyPlus className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(activePost.id)}
                          title={t.deletePost}
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-red-400 hover:bg-[var(--surface-elevated)] cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Inline Delete Confirmation Bar */}
                    {confirmDeleteId === activePost.id && (
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-red-500/40 bg-red-500/10 px-4 md:px-6 py-2.5 text-xs shrink-0">
                        <span className="text-red-700 dark:text-red-300 font-medium">
                          {t.confirmDelete}
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="rounded-md border border-[var(--border-hairline)] bg-[var(--surface)] px-3 py-1 text-[var(--text-primary)] cursor-pointer"
                          >
                            {t.cancel}
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeletePost(activePost)}
                            className="rounded-md bg-red-500 px-3 py-1 font-semibold text-white hover:bg-red-400 cursor-pointer"
                          >
                            {t.confirm}
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Adaptive Side-by-Side Split: Simulation Post Preview + Post Inspector */}
                    <div className="flex-1 overflow-y-auto px-4 py-5 md:px-6 lg:px-8">
                      <div className="mx-auto grid max-w-5xl grid-cols-1 xl:grid-cols-[minmax(300px,350px)_1fr] gap-8 items-start">
                        <SimulationPostCard
                          post={activePost}
                          profile={settings.profile}
                          t={t}
                          onChangePlatform={(platform) =>
                            updatePost(activePost.id, { activePreviewPlatform: platform })
                          }
                          onCopy={handleCopy}
                          onQuickAddMedia={() => mediaInputRef.current?.click()}
                        />

                        <PostInspector
                          post={activePost}
                          t={t}
                          fileInputRef={mediaInputRef}
                          onUpdatePost={(patch) => updatePost(activePost.id, patch)}
                          onAddFiles={(files) => void handleAddFiles(activePost.id, files)}
                          onDeleteMedia={async (mediaId) => {
                            const target = activePost.media.find((m) => m.id === mediaId);
                            if (target?.hasBlob) await deleteMediaBlob(mediaId);
                            updatePost(activePost.id, {
                              media: activePost.media.filter((m) => m.id !== mediaId),
                            });
                          }}
                          onMoveMedia={(mediaId, dir) => {
                            const idx = activePost.media.findIndex((m) => m.id === mediaId);
                            const nextIdx = idx + dir;
                            if (idx < 0 || nextIdx < 0 || nextIdx >= activePost.media.length) return;
                            const arr = [...activePost.media];
                            const [moved] = arr.splice(idx, 1);
                            arr.splice(nextIdx, 0, moved);
                            updatePost(activePost.id, { media: arr });
                          }}
                          onSetCover={(mediaId) => {
                            const idx = activePost.media.findIndex((m) => m.id === mediaId);
                            if (idx <= 0) return;
                            const arr = [...activePost.media];
                            const [moved] = arr.splice(idx, 1);
                            arr.unshift(moved);
                            updatePost(activePost.id, { media: arr });
                            notify(t.coverLabel);
                          }}
                          onRenameMedia={(mediaId, label) => {
                            updatePost(activePost.id, {
                              media: activePost.media.map((m) =>
                                m.id === mediaId ? { ...m, label } : m
                              ),
                            });
                          }}
                          onCopy={handleCopy}
                          onCopyImage={handleCopyImage}
                          onShareMedia={handleShareMedia}
                          onPinOrDownload={handlePinOrDownload}
                        />
                      </div>
                    </div>
                  </>
                )}
              </section>
            </div>
          ) : nav === 'vault' ? (
            <MediaVaultView
              posts={posts}
              t={t}
              onJumpToPost={(postId) => {
                setSelectedPostId(postId);
                setNav('feed');
                setMobileShowDetail(true);
              }}
              onCopyImage={handleCopyImage}
              onShareMedia={handleShareMedia}
              onPinOrDownload={handlePinOrDownload}
            />
          ) : (
            <SettingsView
              settings={settings}
              posts={posts}
              t={t}
              onUpdateSettings={updateSettings}
              onOpenWebBubble={() => setOverlayMode('bubble')}
              onExportBackup={handleExportBackup}
              onImportBackup={handleImportBackup}
              onRestoreDemo={handleRestoreDemo}
              onNotify={notify}
            />
          )}
        </main>

        {/* Compact Mobile Bottom Tab Bar (56px) */}
        <nav
          aria-label="Mobile navigation"
          className="fixed bottom-0 inset-x-0 z-40 grid grid-cols-4 md:hidden h-14 border-t border-[var(--border-hairline)] bg-[var(--surface)]/95 backdrop-blur-md pb-safe"
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = nav === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setNav(item.id);
                  setMobileShowDetail(false);
                }}
                className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium cursor-pointer ${
                  active ? 'text-teal-600 dark:text-teal-400' : 'text-[var(--text-secondary)]'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span className="truncate max-w-[68px]">
                  {item.id === 'feed'
                    ? 'Feed'
                    : item.id === 'ready'
                    ? 'Ready'
                    : item.id === 'vault'
                    ? 'Vault'
                    : 'Settings'}
                </span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Persistent Floating Display over App Overlay Shelf */}
      <OverlayShelf
        mode={overlayMode}
        purpose={overlayPurpose}
        settings={settings}
        posts={posts}
        activePost={activePost}
        t={t}
        onChangeMode={setOverlayMode}
        onChangePurpose={setOverlayPurpose}
        onUpdateSettings={updateSettings}
        onSelectPost={(postId) => {
          setSelectedPostId(postId);
        }}
        onCreateQuickPost={(title) => createNewPost(title)}
        onCaptureText={handleCaptureText}
        onAddFiles={(files) => {
          if (activePost) {
            void handleAddFiles(activePost.id, files);
          } else {
            notify('Create a post first');
          }
        }}
        onExpandFullscreen={() => setOverlayMode('hidden')}
        onCopy={handleCopy}
        onCopyImage={handleCopyImage}
        onShareMedia={handleShareMedia}
        onPinOrDownload={handlePinOrDownload}
        onNotify={notify}
      />

      <Toast message={toastMsg} />
    </div>
  );
}
