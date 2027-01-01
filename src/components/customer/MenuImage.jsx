import { useState } from 'react';
import { Coffee } from 'lucide-react';

export function optimizeImageUrl(url, width = 380) {
  if (!url || typeof url !== 'string') return url;
  const trimmed = url.trim();
  if (!trimmed) return trimmed;

  try {
    if (trimmed.includes('images.unsplash.com')) {
      const parsed = new URL(trimmed);
      parsed.searchParams.set('w', String(width));
      parsed.searchParams.set('auto', 'format');
      parsed.searchParams.set('fit', 'crop');
      parsed.searchParams.set('q', '65');
      return parsed.toString();
    }

    if (trimmed.includes('res.cloudinary.com') && trimmed.includes('/upload/')) {
      const [prefix, rest] = trimmed.split('/upload/');
      if (!rest) return trimmed;
      const firstSegment = rest.split('/')[0] || '';
      const hasTransforms =
        firstSegment.includes(',') ||
        /^(w_|h_|c_|f_|q_|dpr_|ar_)/.test(firstSegment);
      if (!hasTransforms) {
        return `${prefix}/upload/f_auto,q_auto:eco,w_${width},c_fill/${rest}`;
      }
    }
  } catch {
    return trimmed;
  }

  return trimmed;
}

export default function MenuImage({
  src,
  alt,
  className = '',
  iconSize = 'h-8 w-8',
  width = 380,
  priority = false,
}) {
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex items-center justify-center bg-gradient-to-br from-garba-lightGold/15 via-amber-900/10 to-garba-lightGold/5 dark:from-garba-darkGold/15 dark:via-amber-950/30 dark:to-garba-darkGold/5 ${className}`}
      >
        <Coffee className={`${iconSize} text-garba-lightGold/70 dark:text-garba-darkGold/70`} />
      </div>
    );
  }

  const optimizedSrc = optimizeImageUrl(src, width);

  return (
    <div className="relative h-full w-full overflow-hidden">
      {!loaded && (
        <div
          aria-hidden="true"
          className="absolute inset-0 animate-pulse bg-gradient-to-r from-[#241A12]/80 via-[#322418]/70 to-[#241A12]/80"
        />
      )}
      <img
        src={optimizedSrc}
        alt={alt}
        loading={priority ? 'eager' : 'lazy'}
        fetchPriority={priority ? 'high' : undefined}
        decoding="async"
        onLoad={() => setLoaded(true)}
        onError={() => setFailed(true)}
        className={`${className} transition-opacity duration-200 ${
          loaded ? 'opacity-100' : 'opacity-0'
        }`}
      />
    </div>
  );
}
