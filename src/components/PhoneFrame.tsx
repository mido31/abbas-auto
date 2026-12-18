import type { ReactNode } from 'react';
import { Signal, Wifi, BatteryFull } from 'lucide-react';
import type { Lang } from '../data/abbasAutoData';

interface PhoneFrameProps {
  children: ReactNode;
  screenCode?: string;
  screenTitle: string;
  screenSubtitle?: string;
  lang: Lang;
  darkStatus?: boolean;
  bottomBar?: ReactNode;
  variant?: 'app' | 'mockup';
}

export function PhoneFrame({
  children,
  screenCode,
  screenTitle,
  screenSubtitle,
  lang,
  darkStatus = true,
  bottomBar,
  variant = 'app',
}: PhoneFrameProps) {
  if (variant === 'app') {
    return (
      <div className="flex flex-col w-full h-full">
        <div className="w-full flex flex-col flex-1 rounded-3xl surface-card overflow-hidden">
          <div className="flex-1 bg-[#F7F8FC]">{children}</div>
          {bottomBar && <div className="shrink-0">{bottomBar}</div>}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center w-full">
      {/* Clean unboxed editorial screen header above mockup */}
      <div className="w-full max-w-[384px] mb-3 flex items-baseline justify-between gap-3">
        <div>
          {screenCode && (
            <p className="text-xs font-mono text-[#5A657D] tabular-num">{screenCode}</p>
          )}
          <h3 className="text-base font-bold text-[#14182B]">{screenTitle}</h3>
          {screenSubtitle && (
            <p className="text-xs text-[#5A657D] mt-0.5">{screenSubtitle}</p>
          )}
        </div>
        <span className="text-xs text-[#5A657D] whitespace-nowrap shrink-0">
          {lang === 'ar' ? '375px · تفاعلي' : '375px · Interactif'}
        </span>
      </div>

      {/* Hardware Shell */}
      <div className="w-full max-w-[384px] rounded-[40px] bg-[#141729] p-[10px] shadow-[0_24px_60px_-24px_rgba(20,24,43,0.45)] ring-1 ring-white/10">
        <div className="relative flex flex-col h-[700px] w-full rounded-[31px] overflow-hidden bg-[#F7F8FA]">
          {/* iOS-style Status Bar */}
          <div
            dir="ltr"
            className={`flex items-center justify-between px-5 pt-2.5 pb-2 text-[11px] font-medium select-none shrink-0 ${
              darkStatus
                ? 'bg-[#1E223D] text-white'
                : 'bg-white text-[#14182B] border-b border-[#E2E7F0]'
            }`}
          >
            <span className="font-mono font-semibold tabular-num">09:41</span>
            <div className="w-20 h-4 rounded-full bg-[#0F1221]" aria-hidden="true" />
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] opacity-80">4G</span>
              <Signal className="w-3 h-3" aria-hidden="true" />
              <Wifi className="w-3 h-3" aria-hidden="true" />
              <BatteryFull className="w-3.5 h-3.5" aria-hidden="true" />
            </div>
          </div>

          {/* Scrollable Inner Screen */}
          <div className="flex-1 overflow-y-auto phone-scroll relative">
            {children}
          </div>

          {/* Optional Sticky Bottom Area */}
          {bottomBar && <div className="shrink-0">{bottomBar}</div>}

          {/* Home Indicator */}
          <div
            className="flex items-center justify-center py-2 bg-white border-t border-[#E2E7F0]/60 shrink-0"
            aria-hidden="true"
          >
            <div className="w-28 h-1 rounded-full bg-[#1E223D]/25" />
          </div>
        </div>
      </div>
    </div>
  );
}
