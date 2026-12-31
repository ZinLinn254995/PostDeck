import { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Download,
  Image as ImageIcon,
  Share2,
} from 'lucide-react';
import { MediaItem, MediaKind, PlatformId, SimulationPost } from '../types';
import { Translations, formatBytes } from '../i18n';
import { MediaThumb } from './MediaThumb';

interface MediaVaultViewProps {
  posts: SimulationPost[];
  t: Translations;
  onJumpToPost: (postId: string) => void;
  onCopyImage: (item: MediaItem) => void;
  onShareMedia: (item: MediaItem, platform?: PlatformId) => void;
  onPinOrDownload: (item: MediaItem) => void;
}

export function MediaVaultView({
  posts,
  t,
  onJumpToPost,
  onCopyImage,
  onShareMedia,
  onPinOrDownload,
}: MediaVaultViewProps) {
  const [filterKind, setFilterKind] = useState<'all' | MediaKind>('all');

  const allEntries = useMemo(() => {
    const rows: { post: SimulationPost; item: MediaItem }[] = [];
    for (const post of posts) {
      for (const item of post.media) {
        if (filterKind === 'all' || item.kind === filterKind) {
          rows.push({ post, item });
        }
      }
    }
    return rows.sort((a, b) => b.item.createdAt - a.item.createdAt);
  }, [posts, filterKind]);

  const totalBytes = useMemo(
    () =>
      posts.reduce(
        (acc, p) => acc + p.media.reduce((s, m) => s + (m.sizeBytes || 0), 0),
        0
      ),
    [posts]
  );

  return (
    <div className="flex-1 overflow-y-auto px-4 py-6 md:px-8 max-w-6xl mx-auto w-full">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border-hairline)] pb-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[var(--text-primary)]">
            {t.navVault}
          </h1>
          <div className="mt-1 text-xs text-[var(--text-secondary)] font-mono tabular-nums">
            {allEntries.length} items · {formatBytes(totalBytes)} total
          </div>
        </div>

        <div className="inline-flex rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-0.5">
          {(['all', 'image', 'video'] as const).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setFilterKind(k)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors capitalize whitespace-nowrap cursor-pointer ${
                filterKind === k
                  ? 'bg-[var(--surface)] text-[var(--text-primary)] shadow-sm'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {k === 'all' ? t.filterAll : k === 'image' ? 'Images' : 'Videos'}
            </button>
          ))}
        </div>
      </div>

      {allEntries.length === 0 ? (
        <div className="py-20 text-center">
          <div className="text-sm font-medium text-[var(--text-primary)]">
            {t.emptyMediaTitle}
          </div>
          <p className="mt-1.5 text-xs text-[var(--text-muted)] max-w-sm mx-auto">
            {t.emptyMediaDesc}
          </p>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {allEntries.map(({ post, item }) => (
            <div
              key={`${post.id}_${item.id}`}
              className="flex flex-col overflow-hidden rounded-xl border border-[var(--border-hairline)] bg-[var(--surface)]"
            >
              <div className="relative aspect-[3/4] w-full overflow-hidden bg-black">
                <MediaThumb item={item} className="h-full w-full" />
                <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent px-2.5 pt-8 pb-2 text-[10px] font-mono tabular-nums text-white/90">
                  {item.kind === 'video' ? 'Video' : 'Image'} · {formatBytes(item.sizeBytes)}
                </div>
              </div>
              <div className="p-3 flex flex-col gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-medium text-[var(--text-primary)] truncate">
                    {item.label}
                  </div>
                  <button
                    type="button"
                    onClick={() => onJumpToPost(post.id)}
                    className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-[var(--text-muted)] hover:text-teal-600 dark:hover:text-teal-400 truncate max-w-full cursor-pointer"
                  >
                    <span className="truncate">{post.title}</span>
                    <ArrowUpRight className="h-3 w-3 shrink-0" />
                  </button>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onShareMedia(item, post.activePreviewPlatform)}
                    className="flex-1 inline-flex items-center justify-center gap-1 rounded-md border border-[var(--border-hairline)] py-1.5 text-[11px] font-medium text-[var(--text-primary)] hover:bg-[var(--surface-elevated)] cursor-pointer"
                  >
                    <Share2 className="h-3 w-3" />
                    <span>{t.shareMedia}</span>
                  </button>
                  {item.kind === 'image' && (
                    <button
                      type="button"
                      onClick={() => onCopyImage(item)}
                      title={t.copyImage}
                      className="rounded-md border border-[var(--border-hairline)] p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-elevated)] cursor-pointer"
                    >
                      <ImageIcon className="h-3.5 w-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onPinOrDownload(item)}
                    title={t.downloadLabel}
                    className="rounded-md border border-[var(--border-hairline)] p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-elevated)] cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
