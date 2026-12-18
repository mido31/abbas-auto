import { useState } from 'react';
import { Wrench } from 'lucide-react';
import { IMAGES_JPG_FALLBACK } from '../data/abbasAutoData';

interface ResilientImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
  priority?: boolean;
}

export function ResilientImage({
  src,
  alt,
  className = '',
  fallbackLabel,
  priority = false,
}: ResilientImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#111528] to-[#19244B] text-white/80 p-4 text-center ${className}`}
      >
        <Wrench className="w-7 h-7 text-[#E85A50] mb-2" aria-hidden="true" />
        <span className="text-xs font-medium">{fallbackLabel || alt}</span>
      </div>
    );
  }

  const jpgFallback = IMAGES_JPG_FALLBACK[src];
  const loadingMode = priority ? 'eager' : 'lazy';
  const fetchPriority = priority ? 'high' : 'auto';

  if (jpgFallback) {
    return (
      <picture className="contents">
        <source srcSet={src} type="image/webp" />
        <img
          src={jpgFallback}
          alt={alt}
          loading={loadingMode}
          decoding="async"
          fetchPriority={fetchPriority}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className={className}
        />
      </picture>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading={loadingMode}
      decoding="async"
      fetchPriority={fetchPriority}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
