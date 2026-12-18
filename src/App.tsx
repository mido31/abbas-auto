/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import { APIProvider } from '@vis.gl/react-google-maps';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Car,
  CheckCircle2,
  Globe,
  Loader2,
  LogIn,
  LogOut,
  Navigation,
  ScanLine,
  ShieldCheck,
  Truck,
  Wrench,
  X,
  XCircle,
} from 'lucide-react';
import { IMAGES, formatDzd, type Lang } from './data/abbasAutoData';
import { getChargilyCheckoutStatus, type ChargilyCheckoutRecord } from './services/apiService';
import {
  saveFirestorePaymentLog,
  updateFirestoreInspection,
} from './services/firestoreService';
import { useAuth } from './context/AuthContext';
import { AbbasAutoLogo } from './components/AbbasAutoLogo';
import { LandingShowcase } from './components/LandingShowcase';
import { UserFlowSection } from './components/UserFlowSection';
import { MobileHomeAndRequest } from './components/MobileHomeAndRequest';
import { InspectionAndGarage } from './components/InspectionAndGarage';
import { DispatchDashboard } from './components/DispatchDashboard';
import { ObdScannerView } from './components/ObdScannerView';
import { DesignSystemSection } from './components/DesignSystemSection';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import { ResilientImage } from './components/ResilientImage';

const GOOGLE_MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';

type AppView = 'customer' | 'scanner' | 'driver' | 'admin' | 'showcase';
type CustomerTab = 'request' | 'garage';

interface PaymentReturnBanner {
  state: 'paid' | 'failed' | 'pending';
  orderRef: string;
  amountDzd?: number;
  method?: string;
}

function parseViewFromPath(pathname: string): AppView {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean === '/scanner') return 'scanner';
  if (clean === '/driver') return 'driver';
  if (clean === '/admin') return 'admin';
  if (clean === '/showcase') return 'showcase';
  return 'customer';
}

function viewToPath(view: AppView): string {
  if (view === 'scanner') return '/scanner';
  if (view === 'driver') return '/driver';
  if (view === 'admin') return '/admin';
  if (view === 'showcase') return '/showcase';
  return '/';
}

export default function App() {
  const [lang, setLang] = useState<Lang>('ar');
  const [view, setView] = useState<AppView>(() => parseViewFromPath(window.location.pathname));
  const [customerTab, setCustomerTab] = useState<CustomerTab>('request');
  const [garageTab, setGarageTab] = useState<'garage' | 'tracking' | 'history'>('garage');
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);
  const [paymentBanner, setPaymentBanner] = useState<PaymentReturnBanner | null>(null);

  const { user, isAdmin, profileRole, signingIn, signInWithGoogle, signOutUser } = useAuth();
  const isAr = lang === 'ar';
  const BackArrow = isAr ? ArrowRight : ArrowLeft;
  const showDriverNav = isAdmin || profileRole === 'driver' || view === 'driver';
  const showAdminNav = isAdmin || view === 'admin';
  const mobileNavGridClass =
    showDriverNav && showAdminNav
      ? 'grid-cols-5'
      : showDriverNav || showAdminNav
        ? 'grid-cols-4'
        : 'grid-cols-3';

  const navigate = useCallback((nextView: AppView, nextCustomerTab?: CustomerTab) => {
    setView(nextView);
    if (nextCustomerTab) {
      setCustomerTab(nextCustomerTab);
    }
    const targetPath = viewToPath(nextView);
    if (window.location.pathname !== targetPath) {
      window.history.pushState({}, '', targetPath);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setView(parseViewFromPath(window.location.pathname));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }, [lang]);

  useEffect(() => {
    const onQuotaExceeded = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  const [verifiedReturnPayment, setVerifiedReturnPayment] =
    useState<ChargilyCheckoutRecord | null>(null);

  // Verify Chargily Pay return URL against backend API (never trust query params blindly)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const paymentParam = params.get('payment');
    let checkoutId = params.get('checkout_id');
    const orderRef = params.get('order_ref') || '#AA-PAY';

    if (!paymentParam && !checkoutId) return;

    if (!checkoutId) {
      try {
        checkoutId = sessionStorage.getItem('abbas_last_checkout_id');
      } catch {
        checkoutId = null;
      }
    }

    window.history.replaceState({}, '', window.location.pathname);

    if (checkoutId) {
      void getChargilyCheckoutStatus(checkoutId)
        .then((record: ChargilyCheckoutRecord) => {
          setVerifiedReturnPayment(record);
          setPaymentBanner({
            state:
              record.status === 'paid'
                ? 'paid'
                : record.status === 'pending'
                  ? 'pending'
                  : 'failed',
            orderRef: record.orderReference,
            amountDzd: record.amountDzd,
            method: record.paymentMethod.toUpperCase(),
          });
        })
        .catch(() => {
          setPaymentBanner({
            state: paymentParam === 'failure' ? 'failed' : 'pending',
            orderRef,
          });
        });
    } else if (paymentParam === 'failure') {
      setPaymentBanner({ state: 'failed', orderRef });
    } else if (paymentParam === 'success') {
      setPaymentBanner({ state: 'pending', orderRef });
    }
  }, []);

  // Persist verified Chargily return record into Firestore as soon as user auth is ready
  useEffect(() => {
    if (!user || !verifiedReturnPayment) return;
    void saveFirestorePaymentLog(user.uid, verifiedReturnPayment).catch(() => {});

    if (verifiedReturnPayment.status === 'paid') {
      let pendingInspId: string | null = null;
      try {
        pendingInspId = sessionStorage.getItem('abbas_last_inspection_id');
        if (pendingInspId) {
          sessionStorage.removeItem('abbas_last_inspection_id');
        }
        sessionStorage.removeItem('abbas_last_checkout_id');
      } catch {
        // Ignore storage restrictions
      }
      if (pendingInspId && verifiedReturnPayment.orderId === pendingInspId) {
        void updateFirestoreInspection(pendingInspId, { status: 'paid' }).catch(() => {});
      }
    }
    setVerifiedReturnPayment(null);
  }, [user, verifiedReturnPayment]);

  const handleJumpToTracking = useCallback(() => {
    setGarageTab('tracking');
    navigate('customer', 'garage');
  }, [navigate]);

  return (
    <MotionConfig reducedMotion="user">
    <APIProvider
      apiKey={GOOGLE_MAPS_API_KEY}
      language={lang}
      region="DZ"
      libraries={['marker']}
    >
      <div className="min-h-screen bg-[#F5F6FA] text-[#111528] flex flex-col pb-16 md:pb-0">
        {/* Google Maps Platform Demo Key Quota Banner */}
        {mapsQuotaExceeded && (
          <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
            <span>
              Google Maps Platform quota reached. If you are the app owner, visit{' '}
              <a
                href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
                target="_blank"
                rel="noopener noreferrer"
                className="underline font-semibold text-amber-950 hover:text-amber-800"
              >
                maps developer site
              </a>{' '}
              for instructions to update your account.
            </span>
          </div>
        )}

        {/* Chargily Pay Return Verification Banner */}
        {paymentBanner && (
          <div
            role="status"
            className={`px-4 py-2.5 text-xs md:text-sm border-b sticky top-0 z-50 ${
              paymentBanner.state === 'paid'
                ? 'bg-[#0F8A5F] text-white border-[#0C714E]'
                : paymentBanner.state === 'failed'
                  ? 'bg-[#B91C1C] text-white border-[#991B1B]'
                  : 'bg-[#192A57] text-white border-white/15'
            }`}
          >
            <div className="max-w-[1200px] mx-auto flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 font-semibold">
                {paymentBanner.state === 'failed' ? (
                  <XCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                )}
                <span>
                  {paymentBanner.state === 'paid'
                    ? isAr
                      ? `تم تأكيد الدفع عبر Chargily Pay للطلب ${paymentBanner.orderRef}${paymentBanner.amountDzd ? ` (${formatDzd(paymentBanner.amountDzd, lang)})` : ''}.`
                      : `Paiement Chargily Pay confirmé pour ${paymentBanner.orderRef}${paymentBanner.amountDzd ? ` (${formatDzd(paymentBanner.amountDzd, lang)})` : ''}.`
                    : paymentBanner.state === 'failed'
                      ? isAr
                        ? `لم يكتمل الدفع للطلب ${paymentBanner.orderRef} — يمكنك المحاولة مجدداً أو اختيار الدفع عند الاستلام.`
                        : `Paiement non finalisé pour ${paymentBanner.orderRef} — réessayez ou choisissez le paiement à la livraison.`
                      : isAr
                        ? `تمت العودة من Chargily Pay للطلب ${paymentBanner.orderRef} — بانتظار تأكيد الـ Webhook من الخادم.`
                        : `Retour Chargily Pay pour ${paymentBanner.orderRef} — en attente de confirmation webhook serveur.`}
                </span>
              </div>
              <button
                type="button"
                aria-label={isAr ? 'إغلاق الإشعار' : 'Fermer'}
                onClick={() => setPaymentBanner(null)}
                className="p-1 rounded hover:bg-white/15 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        {/* ================= TOP BAR (STRICT 3-ZONE CONTRACT) ================= */}
        <header className="sticky top-0 z-40 bg-[#111528]/90 backdrop-blur-xl border-b border-white/[0.08]">
          <div className="max-w-[1200px] mx-auto px-5 sm:px-6 h-16 flex items-center justify-between gap-8">
            {/* Zone 1: Single-line Brand Wordmark */}
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                navigate('customer', 'request');
              }}
              className="whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#E85A50] rounded-lg"
            >
              <AbbasAutoLogo lang={lang} variant="light" />
            </a>

            {/* Zone 2: Concise Single-Line Dedicated App Links */}
            <nav
              aria-label={isAr ? 'التنقل الرئيسي' : 'Navigation principale'}
              className="hidden md:flex items-center gap-7 text-sm font-medium text-white/70"
            >
              <a
                href="/"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('customer', 'request');
                }}
                aria-current={view === 'customer' && customerTab === 'request' ? 'page' : undefined}
                className={`relative whitespace-nowrap shrink-0 py-1.5 transition-colors ${
                  view === 'customer' && customerTab === 'request'
                    ? 'text-white font-semibold'
                    : 'hover:text-white'
                }`}
              >
                {isAr ? 'الخدمات' : 'Services'}
                {view === 'customer' && customerTab === 'request' && (
                  <motion.span
                    layoutId="desktopNavUnderline"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-x-0 -bottom-0.5 h-0.5 rounded-full bg-[#E85A50]"
                  />
                )}
              </a>
              <a
                href="/scanner"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('scanner');
                }}
                aria-current={view === 'scanner' ? 'page' : undefined}
                className={`relative whitespace-nowrap shrink-0 py-1.5 transition-colors ${
                  view === 'scanner'
                    ? 'text-white font-semibold'
                    : 'hover:text-white'
                }`}
              >
                {isAr ? 'فحص Scanner' : 'Scanner OBD2'}
                {view === 'scanner' && (
                  <motion.span
                    layoutId="desktopNavUnderline"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-x-0 -bottom-0.5 h-0.5 rounded-full bg-[#E85A50]"
                  />
                )}
              </a>
              <a
                href="/"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('customer', 'garage');
                }}
                aria-current={view === 'customer' && customerTab === 'garage' ? 'page' : undefined}
                className={`relative whitespace-nowrap shrink-0 py-1.5 transition-colors ${
                  view === 'customer' && customerTab === 'garage'
                    ? 'text-white font-semibold'
                    : 'hover:text-white'
                }`}
              >
                {isAr ? 'كراجي والتتبع' : 'Garage & Suivi'}
                {view === 'customer' && customerTab === 'garage' && (
                  <motion.span
                    layoutId="desktopNavUnderline"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-x-0 -bottom-0.5 h-0.5 rounded-full bg-[#E85A50]"
                  />
                )}
              </a>
              {showDriverNav && (
                <a
                  href="/driver"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('driver');
                  }}
                  aria-current={view === 'driver' ? 'page' : undefined}
                  className={`relative whitespace-nowrap shrink-0 py-1.5 transition-colors ${
                    view === 'driver'
                      ? 'text-white font-semibold'
                      : 'hover:text-white'
                  }`}
                >
                  {isAr ? 'وضع السائق' : 'Chauffeur'}
                  {view === 'driver' && (
                    <motion.span
                      layoutId="desktopNavUnderline"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-x-0 -bottom-0.5 h-0.5 rounded-full bg-[#E85A50]"
                    />
                  )}
                </a>
              )}
              {showAdminNav && (
                <a
                  href="/admin"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('admin');
                  }}
                  aria-current={view === 'admin' ? 'page' : undefined}
                  className={`relative whitespace-nowrap shrink-0 py-1.5 transition-colors ${
                    view === 'admin'
                      ? 'text-white font-semibold'
                      : 'hover:text-white'
                  }`}
                >
                  {isAr ? 'الإدارة والورشات' : 'Admin'}
                  {view === 'admin' && (
                    <motion.span
                      layoutId="desktopNavUnderline"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-x-0 -bottom-0.5 h-0.5 rounded-full bg-[#E85A50]"
                    />
                  )}
                </a>
              )}
            </nav>

            {/* Zone 3: Single Primary Action — RTL Arabic / French Switcher */}
            <div className="shrink-0">
              <motion.button
                type="button"
                whileTap={{ scale: 0.97 }}
                onClick={() => setLang((prev) => (prev === 'ar' ? 'fr' : 'ar'))}
                className="btn-coral-glow inline-flex items-center gap-2 px-4 py-2 rounded-xl text-white text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer min-h-[40px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E85A50]"
              >
                <Globe className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{isAr ? 'FR · Français' : 'AR · العربية'}</span>
              </motion.button>
            </div>
          </div>
        </header>

        {/* ================= MAIN ROUTE CONTENT ================= */}
        <main id="top" className="flex-1">
          {/* ---------- VIEW 1: CUSTOMER APP (DEFAULT LIVE APP AT `/`) ---------- */}
          {view === 'customer' && (
            <>
              {/* Architectural Asymmetric Editorial Hero */}
              <section className="surface-hero text-white border-b border-white/[0.08] overflow-hidden">
                <div className="max-w-[1200px] mx-auto px-5 sm:px-6 py-10 md:py-14">
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
                    {/* Left Asymmetric Focal Column (7 cols) */}
                    <motion.div
                      initial={{ opacity: 0, y: 14 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
                      className="lg:col-span-7 flex flex-col justify-between gap-6"
                    >
                      <div>
                        <p className="text-xs font-medium text-white/65 tracking-[0.04em]">
                          {isAr
                            ? 'وهران · الجزائر العاصمة · قسنطينة · تغطية 58 ولاية'
                            : 'Oran · Alger · Constantine · Couverture 58 wilayas'}
                        </p>
                        <h1 className="font-display text-[clamp(1.9rem,3.4vw,2.95rem)] font-extrabold leading-[1.15] text-white mt-3 max-w-2xl">
                          {isAr
                            ? 'صيانة سيارتك، السطحة الهيدروليكية وقطع الغيار بمعيار احترافي'
                            : 'Dépannage plateau, entretien certifié et pièces sur 58 wilayas'}
                        </h1>
                        <p className="text-sm sm:text-[15px] text-white/75 mt-3.5 leading-relaxed max-w-xl">
                          {isAr
                            ? 'تتبع مباشر عبر GPS، فحص رقمي موثّق بالصور قبل أي إصلاح، وتسعيرة نهائية بالدينار الجزائري عبر الذهبية، CIB أو الدفع عند الاستلام.'
                            : 'Suivi GPS en direct, rapport d’inspection photo avant intervention et tarif fixe en dinars algériens via Edahabia, CIB ou espèces.'}
                        </p>
                      </div>

                      {/* Workspace Controls Row */}
                      <div className="flex flex-wrap items-center gap-3">
                        <div
                          role="tablist"
                          aria-label={isAr ? 'أقسام تطبيق الزبون' : 'Sections client'}
                          className="glass-dark inline-flex rounded-2xl p-1"
                        >
                          <button
                            type="button"
                            role="tab"
                            aria-selected={customerTab === 'request'}
                            onClick={() => setCustomerTab('request')}
                            className={`relative px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer min-h-[40px] whitespace-nowrap ${
                              customerTab === 'request'
                                ? 'text-white'
                                : 'text-white/75 hover:text-white'
                            }`}
                          >
                            {customerTab === 'request' && (
                              <motion.span
                                layoutId="heroCustomerTabBg"
                                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                                className="absolute inset-0 rounded-xl btn-coral-glow"
                              />
                            )}
                            <span className="relative z-10">
                              {isAr ? 'طلب خدمة الآن' : 'Commander'}
                            </span>
                          </button>
                          <button
                            type="button"
                            role="tab"
                            aria-selected={customerTab === 'garage'}
                            onClick={() => setCustomerTab('garage')}
                            className={`relative px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer min-h-[40px] whitespace-nowrap ${
                              customerTab === 'garage'
                                ? 'text-white'
                                : 'text-white/75 hover:text-white'
                            }`}
                          >
                            {customerTab === 'garage' && (
                              <motion.span
                                layoutId="heroCustomerTabBg"
                                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                                className="absolute inset-0 rounded-xl btn-coral-glow"
                              />
                            )}
                            <span className="relative z-10">
                              {isAr ? 'التقرير وكراجي والتتبع' : 'Devis, Garage & Suivi'}
                            </span>
                          </button>
                        </div>

                        {user ? (
                          <button
                            type="button"
                            onClick={() => void signOutUser()}
                            title={user.email || ''}
                            className="glass-dark inline-flex items-center gap-2 px-4 py-2 rounded-2xl hover:bg-white/[0.11] text-xs font-semibold text-white transition-colors cursor-pointer min-h-[44px]"
                          >
                            {isAdmin && (
                              <ShieldCheck className="w-3.5 h-3.5 text-[#34D399]" aria-hidden="true" />
                            )}
                            <span className="max-w-[140px] truncate">
                              {user.displayName || user.email}
                            </span>
                            <LogOut className="w-3.5 h-3.5 text-white/65" aria-hidden="true" />
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={signingIn}
                            onClick={() => void signInWithGoogle()}
                            className="glass-dark inline-flex items-center gap-2 px-4 py-2 rounded-2xl hover:bg-white/[0.11] text-xs font-semibold text-white transition-colors cursor-pointer disabled:opacity-60 min-h-[44px] whitespace-nowrap"
                          >
                            {signingIn ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                            ) : (
                              <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                            )}
                            <span>{isAr ? 'دخول Google' : 'Connexion Google'}</span>
                          </button>
                        )}

                        <PWAInstallButton lang={lang} />
                      </div>

                      {/* Quiet Quantitative Proof Line (Unboxed, Hairline Separated) */}
                      <div className="pt-4 border-t border-white/[0.09] grid grid-cols-3 gap-4 max-w-lg">
                        <div>
                          <p className="font-mono text-base sm:text-lg font-bold text-white tabular-num">
                            {isAr ? '11 د' : '11 min'}
                          </p>
                          <p className="text-[11px] text-white/60 mt-0.5">
                            {isAr ? 'متوسط الوصول في وهران' : 'Arrivée moyenne Oran'}
                          </p>
                        </div>
                        <div className="border-s border-white/[0.09] ps-4">
                          <p className="font-mono text-base sm:text-lg font-bold text-white tabular-num">
                            58
                          </p>
                          <p className="text-[11px] text-white/60 mt-0.5">
                            {isAr ? 'ولاية مغطاة بالكامل' : 'Wilayas couvertes'}
                          </p>
                        </div>
                        <div className="border-s border-white/[0.09] ps-4">
                          <p className="font-mono text-base sm:text-lg font-bold text-white tabular-num">
                            0 DA
                          </p>
                          <p className="text-[11px] text-white/60 mt-0.5">
                            {isAr ? 'رسوم مخفية أو مفاجآت' : 'Frais cachés garantis'}
                          </p>
                        </div>
                      </div>
                    </motion.div>

                    {/* Right Photographic Architectural Anchor (5 cols) */}
                    <motion.div
                      initial={{ opacity: 0, scale: 0.98 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ duration: 0.48, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
                      className="lg:col-span-5"
                    >
                      <div className="relative h-60 sm:h-72 lg:h-full min-h-[250px] rounded-3xl overflow-hidden border border-white/[0.14] shadow-[0_24px_60px_-24px_rgba(0,0,0,0.65)] group">
                        <ResilientImage
                          src={IMAGES.heroFlatbed}
                          priority
                          alt={
                            isAr
                              ? 'سطحة هيدروليكية حديثة باللون الكحلي والأحمر المرجاني من أسطول عباس أوطو على الطريق الساحلي'
                              : 'Plateau hydraulique moderne bleu nuit et corail de la flotte ABBAS AUTO sur voie côtière'
                          }
                          className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                        />
                        <div
                          className="absolute inset-0 bg-gradient-to-t from-[#0E1222]/92 via-[#0E1222]/30 to-transparent"
                          aria-hidden="true"
                        />
                        <div className="absolute inset-x-3.5 bottom-3.5">
                          <motion.button
                            type="button"
                            whileHover={{ y: -2 }}
                            whileTap={{ scale: 0.985 }}
                            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                            onClick={handleJumpToTracking}
                            className="w-full glass-dark rounded-2xl px-4 py-3 text-start flex items-center justify-between gap-3 hover:bg-white/[0.12] transition-colors cursor-pointer"
                          >
                            <div className="min-w-0">
                              <p className="text-[11px] font-semibold text-[#F6A59E]">
                                {isAr ? 'أسطول السطحات الهيدروليكية · مباشر' : 'Flotte plateaux hydrauliques'}
                              </p>
                              <p className="text-xs sm:text-sm font-bold text-white truncate mt-0.5">
                                {isAr
                                  ? 'تتبع السائق وتقارير الفحص الرقمي'
                                  : 'Suivre votre dépanneuse et vos devis'}
                              </p>
                            </div>
                            <span className="w-9 h-9 rounded-xl bg-[#E85A50] text-white flex items-center justify-center shrink-0">
                              <Navigation className="w-4 h-4" aria-hidden="true" />
                            </span>
                          </motion.button>
                        </div>
                      </div>
                    </motion.div>
                  </div>
                </div>
              </section>

              <AnimatePresence mode="wait">
                {customerTab === 'request' ? (
                  <motion.div
                    key="customer-request-view"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                  >
                    <MobileHomeAndRequest
                      lang={lang}
                      onJumpToTracking={handleJumpToTracking}
                      onOpenScanner={() => navigate('scanner')}
                      onOpenGarage={() => {
                        setGarageTab('garage');
                        setCustomerTab('garage');
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                    />
                  </motion.div>
                ) : (
                  <motion.div
                    key="customer-garage-view"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                  >
                    <InspectionAndGarage
                      lang={lang}
                      garageTab={garageTab}
                      onGarageTabChange={setGarageTab}
                    />
                  </motion.div>
                )}
              </AnimatePresence>
            </>
          )}

          {/* ---------- VIEW 1B: OBD2 CAR SCANNER & DIAGNOSTICS (`/scanner`) ---------- */}
          {view === 'scanner' && (
            <ObdScannerView
              lang={lang}
              onOpenPartsQuote={() => {
                setGarageTab('garage');
                navigate('customer', 'garage');
              }}
            />
          )}

          {/* ---------- VIEW 2: DRIVER MODE (`/driver`) ---------- */}
          {view === 'driver' && (
            <DispatchDashboard
              lang={lang}
              portalMode="driver"
              onJumpToTracking={handleJumpToTracking}
            />
          )}

          {/* ---------- VIEW 3: ADMIN & PARTNER GARAGE PORTAL (`/admin`) ---------- */}
          {view === 'admin' && (
            <DispatchDashboard
              lang={lang}
              portalMode="admin"
              onJumpToTracking={handleJumpToTracking}
              onOpenShowcase={() => navigate('showcase')}
            />
          )}

          {/* ---------- VIEW 4: HIDDEN DESIGN ARCHIVE (`/showcase`) ---------- */}
          {view === 'showcase' && (
            <>
              <div className="bg-[#1E223D] text-white border-b border-white/10">
                <div className="max-w-[1200px] mx-auto px-6 py-4 flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold text-[#F4A09A]">
                      {isAr ? 'أرشيف خاص بالمالك والفريق · غير ظاهر للزبائن' : 'Archive interne · Masquée aux clients'}
                    </p>
                    <p className="text-sm font-bold text-white mt-0.5">
                      {isAr
                        ? 'صفحة العرض، خريطة التدفق، ونظام التصميم — ABBAS AUTO'
                        : 'Présentation, Parcours Utilisateur & Design System — ABBAS AUTO'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate('customer', 'request')}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#E85A50] hover:bg-[#D1473D] text-white text-xs font-bold transition-colors cursor-pointer min-h-[40px]"
                  >
                    <BackArrow className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{isAr ? 'العودة إلى التطبيق الفعلي' : 'Retour à l’application'}</span>
                  </button>
                </div>
              </div>
              <LandingShowcase
                lang={lang}
                onJumpToPrototype={() => navigate('customer', 'request')}
              />
              <UserFlowSection lang={lang} />
              <DesignSystemSection lang={lang} />
            </>
          )}
        </main>

        {/* ================= CUSTOMER-FACING FOOTER ================= */}
        <footer className="bg-[#111528] text-white border-t border-white/[0.08]">
          <div className="max-w-[1200px] mx-auto px-5 sm:px-6 py-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div>
              <AbbasAutoLogo lang={lang} variant="light" compact />
              <p className="text-xs text-white/60 mt-2.5">
                {isAr
                  ? 'عباس أوطو — وهران (بئر الجير) و58 ولاية · contact@abbasauto.dz'
                  : 'ABBAS AUTO — Oran (Bir El Djir) & 58 Wilayas · contact@abbasauto.dz'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-6 text-xs text-white/70">
              <span className="font-mono text-white/55" dir="ltr">abbasauto.dz</span>
              <a
                href="/"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('customer', 'request');
                }}
                className="hover:text-white transition-colors"
              >
                {isAr ? 'الخدمات' : 'Services'}
              </a>
              <a
                href="/scanner"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('scanner');
                }}
                className="hover:text-white transition-colors"
              >
                {isAr ? 'فحص Scanner' : 'Scanner OBD2'}
              </a>
              <a
                href="/"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('customer', 'garage');
                }}
                className="hover:text-white transition-colors"
              >
                {isAr ? 'كراجي والتتبع' : 'Garage & Suivi'}
              </a>
              {showDriverNav && (
                <a
                  href="/driver"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('driver');
                  }}
                  className="hover:text-white transition-colors"
                >
                  {isAr ? 'وضع السائق' : 'Chauffeur'}
                </a>
              )}
              {showAdminNav && (
                <a
                  href="/admin"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('admin');
                  }}
                  className="hover:text-white transition-colors"
                >
                  {isAr ? 'بوابة الإدارة والورشات' : 'Portail Admin'}
                </a>
              )}
            </div>
          </div>
        </footer>

        {/* ================= MOBILE THUMB-ZONE BOTTOM NAVIGATION ================= */}
        <nav
          aria-label={isAr ? 'تنقل الهاتف' : 'Navigation mobile'}
          className={`md:hidden fixed bottom-0 inset-x-0 z-40 h-15 bg-white/92 backdrop-blur-xl border-t border-[#111528]/[0.08] px-2 grid ${mobileNavGridClass} items-center shadow-[0_-6px_24px_-12px_rgba(17,21,40,0.12)]`}
        >
          <button
            type="button"
            onClick={() => navigate('customer', 'request')}
            className={`relative flex flex-col items-center justify-center gap-0.5 py-1.5 min-h-[48px] text-[11px] font-semibold cursor-pointer transition-colors ${
              view === 'customer' && customerTab === 'request'
                ? 'text-[#E85A50]'
                : 'text-[#5A657D]'
            }`}
          >
            {view === 'customer' && customerTab === 'request' && (
              <motion.span
                layoutId="mobileBottomActive"
                transition={{ type: 'spring', stiffness: 450, damping: 34 }}
                className="absolute top-0 inset-x-6 h-0.5 rounded-full bg-[#E85A50]"
              />
            )}
            <Wrench className="w-4 h-4" aria-hidden="true" />
            <span>{isAr ? 'الخدمات' : 'Services'}</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('scanner')}
            className={`relative flex flex-col items-center justify-center gap-0.5 py-1.5 min-h-[48px] text-[11px] font-semibold cursor-pointer transition-colors ${
              view === 'scanner' ? 'text-[#E85A50]' : 'text-[#5A657D]'
            }`}
          >
            {view === 'scanner' && (
              <motion.span
                layoutId="mobileBottomActive"
                transition={{ type: 'spring', stiffness: 450, damping: 34 }}
                className="absolute top-0 inset-x-4 h-0.5 rounded-full bg-[#E85A50]"
              />
            )}
            <ScanLine className="w-4 h-4" aria-hidden="true" />
            <span className="whitespace-nowrap">{isAr ? 'السكانير' : 'Scanner'}</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('customer', 'garage')}
            className={`relative flex flex-col items-center justify-center gap-0.5 py-1.5 min-h-[48px] text-[11px] font-semibold cursor-pointer transition-colors ${
              view === 'customer' && customerTab === 'garage'
                ? 'text-[#E85A50]'
                : 'text-[#5A657D]'
            }`}
          >
            {view === 'customer' && customerTab === 'garage' && (
              <motion.span
                layoutId="mobileBottomActive"
                transition={{ type: 'spring', stiffness: 450, damping: 34 }}
                className="absolute top-0 inset-x-6 h-0.5 rounded-full bg-[#E85A50]"
              />
            )}
            <Car className="w-4 h-4" aria-hidden="true" />
            <span>{isAr ? 'كراجي' : 'Garage'}</span>
          </button>
          {showDriverNav && (
            <button
              type="button"
              onClick={() => navigate('driver')}
              className={`relative flex flex-col items-center justify-center gap-0.5 py-1.5 min-h-[48px] text-[11px] font-semibold cursor-pointer transition-colors ${
                view === 'driver' ? 'text-[#E85A50]' : 'text-[#5A657D]'
              }`}
            >
              {view === 'driver' && (
                <motion.span
                  layoutId="mobileBottomActive"
                  transition={{ type: 'spring', stiffness: 450, damping: 34 }}
                  className="absolute top-0 inset-x-6 h-0.5 rounded-full bg-[#E85A50]"
                />
              )}
              <Truck className="w-4 h-4" aria-hidden="true" />
              <span>{isAr ? 'السائق' : 'Chauffeur'}</span>
            </button>
          )}
          {showAdminNav && (
            <button
              type="button"
              onClick={() => navigate('admin')}
              className={`relative flex flex-col items-center justify-center gap-0.5 py-1.5 min-h-[48px] text-[11px] font-semibold cursor-pointer transition-colors ${
                view === 'admin' ? 'text-[#E85A50]' : 'text-[#5A657D]'
              }`}
            >
              {view === 'admin' && (
                <motion.span
                  layoutId="mobileBottomActive"
                  transition={{ type: 'spring', stiffness: 450, damping: 34 }}
                  className="absolute top-0 inset-x-6 h-0.5 rounded-full bg-[#E85A50]"
                />
              )}
              <Building2 className="w-4 h-4" aria-hidden="true" />
              <span>{isAr ? 'الإدارة' : 'Admin'}</span>
            </button>
          )}
        </nav>

        <OfflineIndicator lang={lang} />
      </div>
    </APIProvider>
    </MotionConfig>
  );
}
