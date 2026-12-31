import { useEffect, useState } from 'react';
import { Film, ImageIcon } from 'lucide-react';
import { ProjectItem } from '../types';
import { getMediaBlob } from '../db';

interface MediaThumbProps {
  item?: ProjectItem;
  className?: string;
  showVideoControls?: boolean;
}

export function MediaThumb({ item, className = '', showVideoControls = false }: MediaThumbProps) {
  const [url, setUrl] = useState<string | null>(() => item?.staticUrl || null);

  useEffect(() => {
    if (!item) {
      setUrl(null);
      return;
    }
    if (item.staticUrl) {
      setUrl(item.staticUrl);
      return;
    }
    if (!item.hasBlob) {
      setUrl(null);
      return;
    }

    let active = true;
    let objectUrl: string | null = null;
    getMediaBlob(item.id)
      .then((blob) => {
        if (!active || !blob) return;
        objectUrl = URL.createObjectURL(blob);
        setUrl(objectUrl);
      })
      .catch(() => {
        if (active) setUrl(null);
      });

    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [item]);

  if (!item || !url) {
    return (
      <div
        className={`flex items-center justify-center bg-[var(--surface-elevated)] text-[var(--text-muted)] ${className}`}
      >
        {item?.kind === 'video' ? (
          <Film className="h-5 w-5" />
        ) : (
          <ImageIcon className="h-5 w-5" />
        )}
      </div>
    );
  }

  if (item.kind === 'video') {
    return (
      <video
        src={url}
        className={`object-cover ${className}`}
        controls={showVideoControls}
        muted={!showVideoControls}
        playsInline
        preload="metadata"
      />
    );
  }

  return (
    <img
      src={url}
      alt={item.label || item.fileName || 'Image'}
      className={`object-cover ${className}`}
      loading="lazy"
    />
  );
}
