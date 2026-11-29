import type { Lang } from '../data/abbasAutoData';

interface AbbasAutoLogoProps {
  lang: Lang;
  variant?: 'light' | 'dark';
  compact?: boolean;
}

export function AbbasAutoLogo({
  lang,
  variant = 'light',
  compact = false,
}: AbbasAutoLogoProps) {
  const isLight = variant === 'light';
  const primaryText = isLight ? 'text-white' : 'text-[#14182B]';
  const secondaryText = isLight ? 'text-white/75' : 'text-[#5A657D]';

  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0">
      {/* Geometric Automotive Emblem (Wheel + Precision Wrench Notch in Coral & Navy) */}
      <svg
        viewBox="0 0 32 32"
        className={compact ? 'w-6 h-6 shrink-0' : 'w-7 h-7 shrink-0'}
        aria-hidden="true"
      >
        <rect
          x="1"
          y="1"
          width="30"
          height="30"
          rx="8"
          fill={isLight ? '#192A57' : '#1E223D'}
          stroke={isLight ? 'rgba(255,255,255,0.18)' : 'rgba(30,34,61,0.15)'}
          strokeWidth="1.5"
        />
        {/* Clean geometric "A" road chevron + coral spark/dot accent */}
        <path
          d="M9.5 22.5L15.2 9.5H16.8L22.5 22.5H19.4L16 14.3L12.6 22.5H9.5Z"
          fill="#FFFFFF"
        />
        <rect x="13.5" y="18.2" width="5" height="2.4" rx="1.2" fill="#E85A50" />
      </svg>

      {/* Bilingual Geometric Wordmark Lockup */}
      <span className="inline-flex items-baseline gap-2 leading-none">
        {lang === 'ar' ? (
          <>
            <span className={`${compact ? 'text-sm' : 'text-base'} font-bold tracking-tight ${primaryText}`}>
              عباس أوطو
            </span>
            <span
              dir="ltr"
              className={`font-sans ${compact ? 'text-[10px]' : 'text-[11px]'} font-bold tracking-[0.06em] ${secondaryText}`}
            >
              ABBAS AUTO
            </span>
          </>
        ) : (
          <>
            <span
              dir="ltr"
              className={`${compact ? 'text-sm' : 'text-base'} font-extrabold tracking-tight ${primaryText}`}
            >
              ABBAS AUTO
            </span>
            <span
              dir="rtl"
              className={`${compact ? 'text-[11px]' : 'text-xs'} font-bold ${secondaryText}`}
            >
              عباس أوطو
            </span>
          </>
        )}
      </span>
    </span>
  );
}
