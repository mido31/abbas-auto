import { useState } from 'react';
import { Download, Share, Smartphone, WifiOff, X } from 'lucide-react';
import type { Lang } from '../data/abbasAutoData';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  lang: Lang;
}

export function PWAInstallButton({ lang }: PWAInstallButtonProps) {
  const isAr = lang === 'ar';
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-white/25 bg-white/10 hover:bg-white/20 text-white text-sm font-semibold transition-colors cursor-pointer min-h-[46px]"
      >
        <Download className="w-4 h-4 text-[#F4A09A]" aria-hidden="true" />
        <span>{isAr ? 'تثبيت تطبيق عباس أوطو' : 'Installer l’app ABBAS AUTO'}</span>
      </button>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setShowGuide(true)}
        className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-white/25 bg-white/8 hover:bg-white/15 text-white text-sm font-semibold transition-colors cursor-pointer min-h-[46px]"
      >
        <Smartphone className="w-4 h-4 text-[#F4A09A]" aria-hidden="true" />
        <span>
          {isIOS
            ? isAr
              ? 'تثبيت على iPhone'
              : 'Installer sur iPhone'
            : isAr
              ? 'تثبيت التطبيق (PWA)'
              : 'Installer l’app (PWA)'}
        </span>
      </button>

      {showGuide && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
        >
          <div className="w-full max-w-sm rounded-2xl bg-white text-[#14182B] p-6 shadow-xl border border-[#E2E7F0] space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-[#14182B]">
                  {isAr ? 'تثبيت عباس أوطو على الشاشة الرئيسية' : 'Installer ABBAS AUTO sur l’écran d’accueil'}
                </h3>
                <p className="text-xs text-[#5A657D] mt-1">
                  {isAr
                    ? 'يعمل كتطبيق مستقل للسائقين والزبائن حتى مع انقطاع الشبكة.'
                    : 'Fonctionne comme une app native pour chauffeurs et clients, même hors-ligne.'}
                </p>
              </div>
              <button
                type="button"
                aria-label={isAr ? 'إغلاق' : 'Fermer'}
                onClick={() => setShowGuide(false)}
                className="p-1 rounded-lg hover:bg-[#F7F8FA] text-[#5A657D] cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {isIOS ? (
              <ol className="text-xs text-[#14182B] space-y-2.5 leading-relaxed">
                <li className="flex items-start gap-2">
                  <span className="w-5 h-5 rounded-full bg-[#192A57] text-white font-mono text-[10px] font-bold flex items-center justify-center shrink-0">
                    1
                  </span>
                  <span>
                    {isAr ? 'اضغط على زر المشاركة' : 'Appuyez sur le bouton Partager'}{' '}
                    <Share className="w-3.5 h-3.5 inline text-[#E85A50]" aria-hidden="true" />{' '}
                    {isAr ? 'في شريط Safari.' : 'dans la barre Safari.'}
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="w-5 h-5 rounded-full bg-[#192A57] text-white font-mono text-[10px] font-bold flex items-center justify-center shrink-0">
                    2
                  </span>
                  <span>
                    {isAr
                      ? 'مرّر للأسفل واختر "إضافة إلى الشاشة الرئيسية" (Add to Home Screen).'
                      : 'Faites défiler et touchez « Sur l’écran d’accueil ».'}
                  </span>
                </li>
              </ol>
            ) : (
              <ol className="text-xs text-[#14182B] space-y-2.5 leading-relaxed">
                <li className="flex items-start gap-2">
                  <span className="w-5 h-5 rounded-full bg-[#192A57] text-white font-mono text-[10px] font-bold flex items-center justify-center shrink-0">
                    1
                  </span>
                  <span>
                    {isAr
                      ? 'افتح قائمة المتصفح (Chrome / Edge) أو أيقونة التثبيت في شريط العنوان.'
                      : 'Ouvrez le menu Chrome / Edge ou l’icône d’installation dans la barre d’adresse.'}
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="w-5 h-5 rounded-full bg-[#192A57] text-white font-mono text-[10px] font-bold flex items-center justify-center shrink-0">
                    2
                  </span>
                  <span>
                    {isAr
                      ? 'اختر "تثبيت التطبيق" (Install ABBAS AUTO) للوصول السريع من الشاشة الرئيسية.'
                      : 'Sélectionnez « Installer l’application ABBAS AUTO » pour un accès direct.'}
                  </span>
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full h-10 rounded-xl bg-[#1E223D] hover:bg-[#192A57] text-white text-xs font-bold transition-colors cursor-pointer"
            >
              {isAr ? 'فهمت' : 'Compris'}
            </button>
          </div>
        </div>
      )}
    </>
  );
}

export function OfflineIndicator({ lang }: { lang: Lang }) {
  const isAr = lang === 'ar';
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-4 start-4 z-50 flex items-center gap-2 rounded-xl bg-[#1E223D] border border-[#E85A50]/60 px-3.5 py-2 text-xs font-semibold text-white shadow-lg"
    >
      <WifiOff className="w-3.5 h-3.5 text-[#E85A50] shrink-0" aria-hidden="true" />
      <span>
        {isAr
          ? 'وضع عدم الاتصال — يتم عرض البيانات المخزّنة مؤقتاً'
          : 'Mode hors-ligne — Données en cache affichées'}
      </span>
    </div>
  );
}
