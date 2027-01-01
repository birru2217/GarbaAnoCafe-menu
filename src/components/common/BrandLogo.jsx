import { useEffect, useId, useState } from 'react';

const SIZE_CLASSES = {
  xs: 'h-8 w-8',
  sm: 'h-9 w-9',
  md: 'h-10 w-10',
  lg: 'h-14 w-14',
  xl: 'h-20 w-20',
};

const DEFAULT_LOGO_CANDIDATES = ['/logo.png', '/logo.jpg'];

/**
 * Reusable Garba Cafe (Gerba ano Coffee) brand logo.
 * Displays the uploaded/custom logoUrl when available, otherwise defaults to
 * /logo.png (falling back to /logo.jpg and then the bespoke gold monogram SVG).
 */
export default function BrandLogo({
  logoUrl = '',
  size = 'sm',
  alt = 'Garba Cafe Logo',
  className = '',
}) {
  const uid = useId().replace(/:/g, '');
  const gradId = `garbaGoldGrad-${uid}`;
  const trimmedLogo = logoUrl ? logoUrl.trim() : '';
  const [fallbackIndex, setFallbackIndex] = useState(0);
  const [customFailed, setCustomFailed] = useState(false);

  useEffect(() => {
    setFallbackIndex(0);
    setCustomFailed(false);
  }, [trimmedLogo]);

  const sizeClass = SIZE_CLASSES[size] || SIZE_CLASSES.sm;
  const activeSrc =
    trimmedLogo && !customFailed
      ? trimmedLogo
      : DEFAULT_LOGO_CANDIDATES[fallbackIndex] || '';

  const handleImgError = () => {
    if (trimmedLogo && !customFailed) {
      setCustomFailed(true);
    } else {
      setFallbackIndex((i) => i + 1);
    }
  };

  if (activeSrc) {
    return (
      <div
        className={`relative flex shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-[#D4AF37]/75 bg-transparent p-[1px] shadow-[0_0_14px_rgba(212,175,55,0.4)] ${sizeClass} ${className}`}
      >
        <img
          src={activeSrc}
          alt={alt}
          onError={handleImgError}
          className="block h-full w-full rounded-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      className={`relative flex shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-[#D4AF37]/75 bg-gradient-to-br from-[#2B1D14] via-[#1E1612] to-[#3B2618] p-[1px] shadow-[0_0_14px_rgba(212,175,55,0.4)] ${sizeClass} ${className}`}
      aria-label={alt}
    >
      <svg
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="h-[78%] w-[78%]"
      >
        <defs>
          <linearGradient id={gradId} x1="8" y1="6" x2="56" y2="58" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#F3DC8A" />
            <stop offset="50%" stopColor="#D4AF37" />
            <stop offset="100%" stopColor="#A67C1E" />
          </linearGradient>
        </defs>

        {/* Subtle outer luxury ring */}
        <circle
          cx="32"
          cy="32"
          r="28"
          stroke={`url(#${gradId})`}
          strokeWidth="1.5"
          strokeOpacity="0.6"
        />

        {/* Delicate rising aroma / steam */}
        <path
          d="M28 13C28 10.5 30.5 9.5 30.5 7.5M35.5 14C35.5 11.5 37.5 10.5 37.5 8.5"
          stroke={`url(#${gradId})`}
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeOpacity="0.85"
        />

        {/* Ethiopian Jebena silhouette */}
        <path
          d="M32 16C29.5 16 28.5 17.5 29 19.5L30.2 26.5C24.5 28.2 21 33 21 38.8C21 45.2 25.8 50 32 50C38.2 50 43 45.2 43 38.8C43 33 39.5 28.2 33.8 26.5L35 19.5C35.5 17.5 34.5 16 32 16Z"
          stroke={`url(#${gradId})`}
          strokeWidth="2.2"
          strokeLinejoin="round"
          fill={`url(#${gradId})`}
          fillOpacity="0.14"
        />

        {/* Jebena spout */}
        <path
          d="M24.2 32.5L17.5 26.5"
          stroke={`url(#${gradId})`}
          strokeWidth="2.2"
          strokeLinecap="round"
        />

        {/* Jebena handle */}
        <path
          d="M37.5 28.5C43.5 27.5 47 31 46.5 36C46.1 40 43.2 42 41.5 42"
          stroke={`url(#${gradId})`}
          strokeWidth="2"
          strokeLinecap="round"
        />

        {/* Coffee bean monogram inside the jebena belly */}
        <ellipse
          cx="32"
          cy="39.2"
          rx="4.2"
          ry="5.6"
          transform="rotate(-18 32 39.2)"
          fill={`url(#${gradId})`}
        />
        <path
          d="M30.5 34.5C31.8 37.5 32.2 40.8 33.4 43.8"
          stroke="#1E1612"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}
