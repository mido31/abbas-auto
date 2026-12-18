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
  const primaryText = isLight ? 'text-white' : 'text-[#111528]';
  const secondaryText = isLight ? 'text-white/65' : 'text-[#5A657D]';

  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 group">
      {/* Geometric Automotive Emblem */}
      <svg
        viewBox="0 0 32 32"
        className={`${compact ? 'w-6 h-6' : 'w-8 h-8'} shrink-0 transition-transform duration-200 group-hover:scale-[1.04]`}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="abbasEmblemBg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={isLight ? '#233262' : '#1E2749'} />
            <stop offset="100%" stopColor="#111528" />
          </linearGradient>
        </defs>
        <rect
          x="1"
          y="1"
          width="30"
          height="30"
          rx="9"
          fill="url(#abbasEmblemBg)"
          stroke={isLight ? 'rgba(255,255,255,0.2)' : 'rgba(17,21,40,0.16)'}
          strokeWidth="1.25"
        />
        <path
          d="M9.5 22.5L15.2 9.5H16.8L22.5 22.5H19.4L16 14.3L12.6 22.5H9.5Z"
          fill="#FFFFFF"
        />
        <rect x="13.4" y="18.3" width="5.2" height="2.4" rx="1.2" fill="#E85A50" />
      </svg>

      {/* Bilingual Display Wordmark Lockup */}
      <span className="inline-flex items-baseline gap-2 leading-none">
        {lang === 'ar' ? (
          <>
            <span
              className={`font-display ${compact ? 'text-sm' : 'text-[17px]'} font-extrabold ${primaryText}`}
            >
              عباس أوطو
            </span>
            <span
              dir="ltr"
              className={`font-display ${compact ? 'text-[10px]' : 'text-[11px]'} font-bold tracking-[0.1em] ${secondaryText}`}
            >
              ABBAS AUTO
            </span>
          </>
        ) : (
          <>
            <span
              dir="ltr"
              className={`font-display ${compact ? 'text-sm' : 'text-base'} font-extrabold tracking-tight ${primaryText}`}
            >
              ABBAS AUTO
            </span>
            <span
              dir="rtl"
              className={`font-display ${compact ? 'text-[11px]' : 'text-xs'} font-bold ${secondaryText}`}
            >
              عباس أوطو
            </span>
          </>
        )}
      </span>
    </span>
  );
}
