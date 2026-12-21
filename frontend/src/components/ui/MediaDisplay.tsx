import React from 'react';

export function isVideoUrl(url: string): boolean {
  const lower = url.toLowerCase().split('?')[0];
  return (
    lower.endsWith('.mp4') ||
    lower.endsWith('.webm') ||
    lower.endsWith('.ogg') ||
    lower.endsWith('.mov') ||
    url.includes('youtube.com/') ||
    url.includes('youtu.be/') ||
    url.includes('vimeo.com/')
  );
}

function getEmbedUrl(url: string): string | null {
  try {
    if (url.includes('youtube.com/watch')) {
      const id = new URL(url).searchParams.get('v');
      return id ? `https://www.youtube.com/embed/${id}?rel=0` : null;
    }
    if (url.includes('youtu.be/')) {
      const id = url.split('youtu.be/')[1]?.split(/[?&]/)[0];
      return id ? `https://www.youtube.com/embed/${id}?rel=0` : null;
    }
    if (url.includes('vimeo.com/') && !url.includes('player.vimeo.com')) {
      const id = url.split('vimeo.com/')[1]?.split(/[?&/]/)[0];
      return id ? `https://player.vimeo.com/video/${id}` : null;
    }
  } catch {
    return null;
  }
  return null;
}

interface MediaDisplayProps {
  mediaType?: 'none' | 'image' | 'video';
  imageUrl?: string;
  videoUrl?: string;
  posterUrl?: string;
  alt: string;
  className?: string;
  priority?: boolean;
  autoplay?: boolean;
  muted?: boolean;
  loop?: boolean;
}

export const MediaDisplay: React.FC<MediaDisplayProps> = ({
  mediaType,
  imageUrl,
  videoUrl,
  posterUrl,
  alt,
  className = 'w-full h-auto object-cover',
  priority = false,
  autoplay = true,
  muted = true,
  loop = true,
}) => {
  const effectiveType = mediaType || (videoUrl ? 'video' : 'image');
  if (effectiveType === 'none') return null;

  if (effectiveType === 'video' && videoUrl) {
    const embedUrl = getEmbedUrl(videoUrl);
    if (embedUrl) {
      return (
        <div className="relative w-full aspect-video overflow-hidden rounded-2xl bg-black">
          <iframe
            src={embedUrl}
            title={alt}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            className="absolute inset-0 h-full w-full border-0"
          />
        </div>
      );
    }

    return (
      <video
        src={videoUrl}
        poster={posterUrl || imageUrl || undefined}
        autoPlay={autoplay}
        muted={muted}
        loop={loop}
        controls
        playsInline
        className={className}
      />
    );
  }

  if (!imageUrl) return null;

  return (
    <img
      src={imageUrl}
      alt={alt}
      loading={priority ? 'eager' : 'lazy'}
      decoding={priority ? 'sync' : 'async'}
      fetchPriority={priority ? 'high' : 'auto'}
      className={className}
    />
  );
};
