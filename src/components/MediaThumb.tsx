import { useEffect, useState } from 'react';
import { Film, Image as ImageIcon } from 'lucide-react';
import { MediaItem } from '../types';
import { getMediaBlob } from '../db';

interface MediaThumbProps {
  item?: MediaItem | null;
  className?: string;
  objectFit?: 'cover' | 'contain';
  showVideoControls?: boolean;
  alt?: string;
  emptyLabel?: string;
}

export function useMediaObjectUrl(item?: MediaItem | null): string | null {
  const [url, setUrl] = useState<string | null>(item?.staticUrl || null);

  useEffect(() => {
    if (!item) {
      setUrl(null);
      return;
    }
    if (!item.hasBlob) {
      setUrl(item.staticUrl || null);
      return;
    }
    let active = true;
    let created: string | null = null;
    getMediaBlob(item.id)
      .then((blob) => {
        if (!active || !blob) return;
        created = URL.createObjectURL(blob);
        setUrl(created);
      })
      .catch(() => {
        if (active) setUrl(item.staticUrl || null);
      });
    return () => {
      active = false;
      if (created) URL.revokeObjectURL(created);
    };
  }, [item?.id, item?.hasBlob, item?.staticUrl]);

  return url;
}

export function MediaThumb({
  item,
  className = '',
  objectFit = 'cover',
  showVideoControls = false,
  alt,
  emptyLabel,
}: MediaThumbProps) {
  const url = useMediaObjectUrl(item);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [url]);

  if (!item || !url || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center gap-1.5 bg-[var(--surface-elevated)] text-[var(--text-muted)] ${className}`}
      >
        {item?.kind === 'video' ? (
          <Film className="h-5 w-5 opacity-60" />
        ) : (
          <ImageIcon className="h-5 w-5 opacity-60" />
        )}
        {emptyLabel && (
          <span className="text-[11px] font-medium px-2 text-center">{emptyLabel}</span>
        )}
      </div>
    );
  }

  if (item.kind === 'video') {
    return (
      <video
        src={url}
        className={`${objectFit === 'contain' ? 'object-contain' : 'object-cover'} ${className}`}
        controls={showVideoControls}
        muted={!showVideoControls}
        playsInline
        preload="metadata"
        onError={() => setFailed(true)}
      />
    );
  }

  return (
    <img
      src={url}
      alt={alt || item.label}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${objectFit === 'contain' ? 'object-contain' : 'object-cover'} ${className}`}
    />
  );
}
