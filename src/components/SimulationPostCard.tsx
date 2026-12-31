import { useState } from 'react';
import {
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Copy,
  Eye,
  Heart,
  MessageCircle,
  MoreHorizontal,
  Share2,
  ThumbsUp,
  Upload,
} from 'lucide-react';
import { CreatorProfile, PlatformId, SimulationPost } from '../types';
import { Translations } from '../i18n';
import { MediaThumb } from './MediaThumb';

interface SimulationPostCardProps {
  post: SimulationPost;
  profile: CreatorProfile;
  t: Translations;
  onChangePlatform: (platform: PlatformId) => void;
  onCopy: (text: string, label: string) => void;
  onQuickAddMedia: () => void;
}

const PLATFORM_TABS: { id: PlatformId; label: string }[] = [
  { id: 'tiktok', label: 'TikTok' },
  { id: 'facebook', label: 'Facebook' },
  { id: 'youtube', label: 'YouTube' },
];

export function SimulationPostCard({
  post,
  profile,
  t,
  onChangePlatform,
  onCopy,
  onQuickAddMedia,
}: SimulationPostCardProps) {
  const [slideIdx, setSlideIdx] = useState(0);
  const [showSafeZone, setShowSafeZone] = useState(false);
  const [expandedCaption, setExpandedCaption] = useState(false);

  const safeSlideIdx =
    post.media.length === 0 ? 0 : Math.min(slideIdx, post.media.length - 1);
  const currentMedia = post.media[safeSlideIdx] || null;
  const platform = post.activePreviewPlatform;

  const fullCaption = [post.caption.trim(), post.hashtags.trim()]
    .filter(Boolean)
    .join('\n');
  const displayCaption = post.caption.trim() || post.hook.trim();
  const isLongCaption = displayCaption.length > 92;
  const truncatedCaption =
    !expandedCaption && isLongCaption
      ? `${displayCaption.slice(0, 92).trimEnd()}...`
      : displayCaption;

  const prevSlide = () => {
    if (post.media.length <= 1) return;
    setSlideIdx((prev) => (prev - 1 + post.media.length) % post.media.length);
  };

  const nextSlide = () => {
    if (post.media.length <= 1) return;
    setSlideIdx((prev) => (prev + 1) % post.media.length);
  };

  return (
    <div className="flex flex-col gap-3">
      {/* Platform switcher + Safe zone toggle */}
      <div className="flex items-center justify-between gap-2">
        <div
          role="tablist"
          aria-label="Preview platform"
          className="inline-flex items-center rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-0.5"
        >
          {PLATFORM_TABS.map((tab) => {
            const active = platform === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => onChangePlatform(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[var(--surface)] text-[var(--text-primary)] shadow-sm'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setShowSafeZone((v) => !v)}
          className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            showSafeZone
              ? 'border-teal-600/50 bg-teal-600/10 text-teal-700 dark:text-teal-300'
              : 'border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          <Eye className="h-3.5 w-3.5" />
          <span>{t.safeZone}</span>
        </button>
      </div>

      {/* Simulation Frame */}
      {platform === 'facebook' ? (
        <div className="overflow-hidden rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface)]">
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src={profile.avatarUrl}
                alt={profile.name}
                referrerPolicy="no-referrer"
                className="h-9 w-9 rounded-full object-cover shrink-0 bg-[var(--surface-elevated)]"
              />
              <div className="min-w-0">
                <div className="text-sm font-semibold text-[var(--text-primary)] truncate">
                  {profile.name}
                </div>
                <div className="text-[11px] text-[var(--text-muted)]">
                  Draft · Facebook
                </div>
              </div>
            </div>
            <MoreHorizontal className="h-4 w-4 text-[var(--text-muted)] shrink-0" />
          </div>

          {/* Caption above media (authentic Facebook feed layout) */}
          <div className="px-4 pb-3 text-[13px] leading-relaxed text-[var(--text-primary)]">
            {displayCaption ? (
              <p className="whitespace-pre-line">
                {truncatedCaption}
                {isLongCaption && (
                  <button
                    type="button"
                    onClick={() => setExpandedCaption((v) => !v)}
                    className="ml-1.5 text-xs font-semibold text-[var(--text-secondary)] hover:text-teal-600 dark:hover:text-teal-400 cursor-pointer"
                  >
                    {expandedCaption ? t.seeLess : t.seeMore}
                  </button>
                )}
              </p>
            ) : (
              <p className="text-[var(--text-muted)] italic">
                Caption...
              </p>
            )}
            {post.hashtags.trim() && (
              <p className="mt-1.5 text-xs text-teal-700 dark:text-teal-400 break-words">
                {post.hashtags}
              </p>
            )}
          </div>

          {/* Media Slot */}
          <div
            className={`relative w-full overflow-hidden bg-black ${
              post.aspectRatio === '9:16'
                ? 'aspect-[4/5]'
                : post.aspectRatio === '1:1'
                ? 'aspect-square'
                : 'aspect-[4/5]'
            }`}
          >
            <MediaThumb
              item={currentMedia}
              showVideoControls={currentMedia?.kind === 'video'}
              className="h-full w-full"
              emptyLabel={t.noPreviewMedia}
            />
            {!currentMedia && (
              <button
                type="button"
                onClick={onQuickAddMedia}
                className="absolute inset-x-0 bottom-5 mx-auto flex w-fit items-center gap-1.5 rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-700 transition-colors cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>{t.addMedia}</span>
              </button>
            )}
            {post.media.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={prevSlide}
                  aria-label="Previous media"
                  className="absolute left-2 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-full bg-black/55 text-white hover:bg-black/75 cursor-pointer"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={nextSlide}
                  aria-label="Next media"
                  className="absolute right-2 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-full bg-black/55 text-white hover:bg-black/75 cursor-pointer"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
                <div className="absolute right-2.5 top-2.5 rounded-md bg-black/60 px-2 py-0.5 font-mono text-[11px] tabular-nums text-white">
                  {safeSlideIdx + 1}/{post.media.length}
                </div>
              </>
            )}
            {showSafeZone && (
              <div className="pointer-events-none absolute inset-4 rounded border border-dashed border-teal-400/80 bg-teal-400/10">
                <span className="m-2 inline-block rounded bg-black/75 px-1.5 py-0.5 text-[10px] font-medium text-teal-200">
                  Feed Crop Guide
                </span>
              </div>
            )}
          </div>

          {/* Engagement bar mock */}
          <div className="grid grid-cols-3 border-t border-[var(--border-hairline)] text-xs text-[var(--text-secondary)]">
            <div className="flex items-center justify-center gap-1.5 py-2.5">
              <ThumbsUp className="h-3.5 w-3.5" />
              <span>Like</span>
            </div>
            <div className="flex items-center justify-center gap-1.5 py-2.5">
              <MessageCircle className="h-3.5 w-3.5" />
              <span>Comment</span>
            </div>
            <div className="flex items-center justify-center gap-1.5 py-2.5">
              <Share2 className="h-3.5 w-3.5" />
              <span>Share</span>
            </div>
          </div>
        </div>
      ) : (
        /* Vertical 9:16 TikTok & YouTube Shorts Frame */
        <div className="relative mx-auto w-full max-w-[340px] overflow-hidden rounded-2xl border border-[var(--border-hairline)] bg-black aspect-[9/16]">
          <MediaThumb
            item={currentMedia}
            showVideoControls={currentMedia?.kind === 'video'}
            className="h-full w-full"
            emptyLabel={t.noPreviewMedia}
          />

          {!currentMedia && (
            <button
              type="button"
              onClick={onQuickAddMedia}
              className="absolute inset-x-0 top-[56%] mx-auto flex w-fit items-center gap-1.5 rounded-lg bg-teal-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-700 transition-colors cursor-pointer"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>{t.addMedia}</span>
            </button>
          )}

          {/* Top platform bar */}
          <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between bg-gradient-to-b from-black/65 to-transparent px-4 pt-3 pb-6 text-[11px] font-medium text-white/90">
            <span>{platform === 'tiktok' ? 'For You' : 'Shorts'}</span>
            <span className="font-mono tabular-nums text-white/75">
              {post.media.length > 0 ? `${safeSlideIdx + 1}/${post.media.length}` : '0/0'}
            </span>
          </div>

          {/* Slide controls */}
          {post.media.length > 1 && (
            <>
              <button
                type="button"
                onClick={prevSlide}
                aria-label="Previous slide"
                className="absolute left-2 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-full bg-black/45 text-white hover:bg-black/75 cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={nextSlide}
                aria-label="Next slide"
                className="absolute right-12 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-full bg-black/45 text-white hover:bg-black/75 cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </>
          )}

          {/* Right action rail (authentic vertical social UI) */}
          <div className="pointer-events-none absolute right-2.5 bottom-24 flex flex-col items-center gap-4 text-white/95">
            <img
              src={profile.avatarUrl}
              alt={profile.name}
              referrerPolicy="no-referrer"
              className="h-9 w-9 rounded-full object-cover ring-2 ring-white/80"
            />
            <div className="flex flex-col items-center gap-0.5">
              <Heart className="h-6 w-6" />
              <span className="font-mono text-[10px] tabular-nums">12.4K</span>
            </div>
            <div className="flex flex-col items-center gap-0.5">
              <MessageCircle className="h-6 w-6" />
              <span className="font-mono text-[10px] tabular-nums">348</span>
            </div>
            {platform === 'tiktok' && (
              <div className="flex flex-col items-center gap-0.5">
                <Bookmark className="h-6 w-6" />
                <span className="font-mono text-[10px] tabular-nums">1.2K</span>
              </div>
            )}
            <div className="flex flex-col items-center gap-0.5">
              <Share2 className="h-5 w-5" />
              <span className="text-[10px]">Share</span>
            </div>
          </div>

          {/* Bottom scrim & caption */}
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/50 to-transparent px-3.5 pt-14 pb-4 pr-14 text-white">
            <div className="text-xs font-semibold tracking-wide">
              {platform === 'tiktok' ? profile.handle : profile.name}
            </div>
            <p className="mt-1 text-[12px] leading-relaxed text-white/95 whitespace-pre-line">
              {platform === 'youtube' && post.platforms.youtube.customTitle
                ? post.platforms.youtube.customTitle
                : truncatedCaption || 'Caption preview...'}
              {isLongCaption && platform !== 'youtube' && (
                <button
                  type="button"
                  onClick={() => setExpandedCaption((v) => !v)}
                  className="ml-1 font-semibold text-white/80 hover:text-teal-200 cursor-pointer"
                >
                  {expandedCaption ? t.seeLess : t.seeMore}
                </button>
              )}
            </p>
            {post.hashtags.trim() && (
              <p className="mt-1 text-[11px] text-teal-200 truncate">
                {post.hashtags}
              </p>
            )}
          </div>

          {/* Safe zone overlay */}
          {showSafeZone && (
            <div className="pointer-events-none absolute inset-0">
              <div className="absolute inset-x-3 top-14 bottom-32 right-14 rounded border border-dashed border-teal-400/90 bg-teal-400/10">
                <span className="m-1.5 inline-block rounded bg-black/75 px-1.5 py-0.5 text-[10px] font-medium text-teal-200">
                  Safe Zone · Keep text inside
                </span>
              </div>
              <div className="absolute inset-x-0 bottom-0 h-32 bg-red-500/15 border-t border-red-400/50" />
              <div className="absolute right-0 top-14 bottom-32 w-14 bg-red-500/15 border-l border-red-400/50" />
            </div>
          )}
        </div>
      )}

      {/* Quick copy bar right beneath the Simulation Post */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onCopy(fullCaption, t.slotLabels.caption)}
          disabled={!fullCaption}
          className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--surface-elevated)] disabled:opacity-40 transition-colors whitespace-nowrap cursor-pointer"
        >
          <Copy className="h-3.5 w-3.5" />
          <span>Copy Caption + Tags</span>
        </button>
        <button
          type="button"
          onClick={() => onCopy(post.firstComment, t.slotLabels.firstComment)}
          disabled={!post.firstComment.trim()}
          className="flex items-center justify-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--surface-elevated)] disabled:opacity-40 transition-colors whitespace-nowrap cursor-pointer"
        >
          <Copy className="h-3.5 w-3.5" />
          <span>Comment</span>
        </button>
      </div>

      {/* First / Pinned Comment preview */}
      {post.firstComment.trim() && (
        <div className="border-t border-[var(--border-hairline)] pt-2.5 text-xs">
          <div className="text-[11px] font-medium text-[var(--text-muted)]">
            {t.firstCommentLabel}
          </div>
          <p className="mt-1 text-[var(--text-secondary)] leading-relaxed">
            {post.firstComment}
          </p>
        </div>
      )}
    </div>
  );
}
