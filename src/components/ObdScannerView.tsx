import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  BatteryCharging,
  CalendarClock,
  Camera,
  Car,
  Check,
  CheckCircle2,
  ChevronDown,
  Cog,
  CreditCard,
  Disc,
  FileCheck2,
  LogIn,
  MapPin,
  Phone,
  ScanLine,
  Share2,
  Shield,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Trash2,
  Upload,
  Wrench,
  X,
} from 'lucide-react';
import {
  VEHICLES,
  WILAYA_POINTS,
  formatDzd,
  type Lang,
  type Vehicle,
} from '../data/abbasAutoData';
import {
  QUICK_DTC_EXAMPLES,
  SAMPLE_DIAGNOSTIC_REPORTS,
  SCANNER_PACKAGES,
  SCAN_TIME_SLOTS,
  type DiagnosticFaultEntry,
  type DiagnosticReportSample,
} from '../data/scannerMockData';
import {
  analyzeObdDtc,
  uploadPhoto,
  type DtcAnalysisResult,
  type ScannerSeverity,
} from '../services/apiService';
import {
  cancelOwnerScannerBooking,
  createFirestoreScannerBooking,
  subscribeUserScannerReports,
  subscribeUserVehicles,
  type FirestoreScannerReport,
  type ScannerScanType,
  type SystemHealthState,
} from '../services/firestoreService';
import { useAuth } from '../context/AuthContext';
import { compressImageFileToDataUrl } from '../utils/imageUpload';
import { PickupPinMap, type MapLatLng } from './LiveGoogleMap';

interface ObdScannerViewProps {
  lang: Lang;
  onOpenPartsQuote: () => void;
}

type ScannerSubView = 'booking' | 'report';
type QuickVehicleFuel = 'essence' | 'diesel' | 'gpl';
type PaymentOption = 'cod' | 'edahabia' | 'cib';

function normalizeDzPhone(raw: string): string | null {
  const cleaned = raw.replace(/[\s\-().]/g, '');
  if (!cleaned) return null;
  let norm = cleaned;
  if (norm.startsWith('00213')) {
    norm = `+213${norm.slice(5)}`;
  } else if (/^213[567]\d{8}$/.test(norm)) {
    norm = `+${norm}`;
  } else if (/^0[567]\d{8}$/.test(norm)) {
    norm = `+213${norm.slice(1)}`;
  }
  return /^\+213[567]\d{8}$/.test(norm) ? norm : null;
}

function getSeverityMeta(severity: SystemHealthState | ScannerSeverity, isAr: boolean) {
  if (severity === 'healthy') {
    return {
      label: isAr ? 'سليم' : 'Bon',
      accentHex: '#10B981',
      textClass: 'text-[#065F46]',
      bgClass: 'bg-[#ECFDF5]',
      borderClass: 'border-[#10B981]/30',
      Icon: CheckCircle2,
    };
  }
  if (severity === 'critical') {
    return {
      label: isAr ? 'حرج' : 'Critique',
      accentHex: '#EF4444',
      textClass: 'text-[#991B1B]',
      bgClass: 'bg-[#FEF2F2]',
      borderClass: 'border-[#EF4444]/35',
      Icon: ShieldAlert,
    };
  }
  if (severity === 'warning') {
    return {
      label: isAr ? 'تحذير' : 'Attention',
      accentHex: '#F59E0B',
      textClass: 'text-[#92400E]',
      bgClass: 'bg-[#FFFBEB]',
      borderClass: 'border-[#F59E0B]/35',
      Icon: AlertTriangle,
    };
  }
  return {
    label: isAr ? 'بانتظار الفحص' : 'En attente',
    accentHex: '#5A657D',
    textClass: 'text-[#334155]',
    bgClass: 'bg-[#F5F6FA]',
    borderClass: 'border-[#111528]/12',
    Icon: Activity,
  };
}

function HealthScoreRing({
  score,
  isAr,
}: {
  score: number;
  isAr: boolean;
}) {
  const clamped = Math.min(100, Math.max(0, score));
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (clamped / 100) * circumference;

  const tone: ScannerSeverity =
    clamped >= 85 ? 'healthy' : clamped >= 65 ? 'warning' : 'critical';
  const meta = getSeverityMeta(tone, isAr);

  return (
    <div className="flex items-center gap-4">
      <div className="relative w-28 h-28 shrink-0 flex items-center justify-center">
        <svg className="w-28 h-28 -rotate-90" viewBox="0 0 104 104" aria-hidden="true">
          <circle
            cx="52"
            cy="52"
            r={radius}
            fill="none"
            stroke="rgba(255,255,255,0.14)"
            strokeWidth="9"
          />
          <motion.circle
            cx="52"
            cy="52"
            r={radius}
            fill="none"
            stroke={meta.accentHex}
            strokeWidth="9"
            strokeLinecap="round"
            strokeDasharray={circumference}
            initial={{ strokeDashoffset: circumference }}
            animate={{ strokeDashoffset: dashOffset }}
            transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="font-mono text-2xl font-extrabold text-white tabular-num" dir="ltr">
            {clamped}/100
          </span>
          <span className="text-[11px] font-semibold text-white/75">
            {isAr ? 'صحة المركبة' : 'Score santé'}
          </span>
        </div>
      </div>
      <div className="min-w-0">
        <p className="text-xs text-white/70">
          {isAr ? 'التقييم العام للـ Scanner' : 'Bilan global OBD2'}
        </p>
        <p className="inline-flex items-center gap-1.5 mt-1 text-sm font-bold text-white">
          <meta.Icon className="w-4 h-4 shrink-0" style={{ color: meta.accentHex }} aria-hidden="true" />
          <span>{meta.label}</span>
        </p>
      </div>
    </div>
  );
}

export function ObdScannerView({ lang, onOpenPartsQuote }: ObdScannerViewProps) {
  const isAr = lang === 'ar';
  const { user, authReady, signingIn, signInWithGoogle } = useAuth();

  const [subView, setSubView] = useState<ScannerSubView>('booking');

  // Vehicles from My Garage or quick entry
  const [garageVehicles, setGarageVehicles] = useState<Vehicle[]>(VEHICLES);
  const [vehicleInputMode, setVehicleInputMode] = useState<'garage' | 'quick'>('garage');
  const [selectedGarageId, setSelectedGarageId] = useState<string>(VEHICLES[0].id);
  const [quickMake, setQuickMake] = useState('Renault');
  const [quickModel, setQuickModel] = useState('Symbol');
  const [quickYear, setQuickYear] = useState('2019');
  const [quickFuel, setQuickFuel] = useState<QuickVehicleFuel>('gpl');

  // Quick DTC Lookup tool state
  const [dtcInput, setDtcInput] = useState('P0300');
  const [dtcImageUrl, setDtcImageUrl] = useState('');
  const [uploadingDtcPhoto, setUploadingDtcPhoto] = useState(false);
  const [analyzingDtc, setAnalyzingDtc] = useState(false);
  const [dtcError, setDtcError] = useState<string | null>(null);
  const [dtcResult, setDtcResult] = useState<DtcAnalysisResult | null>(null);
  const dtcFileRef = useRef<HTMLInputElement | null>(null);

  // Scanner Booking form state
  const [scanType, setScanType] = useState<ScannerScanType>('pre_purchase');
  const [wilayaId, setWilayaId] = useState<string>(WILAYA_POINTS[0].id);
  const [showMapPin, setShowMapPin] = useState(false);
  const [customPin, setCustomPin] = useState<MapLatLng | null>(null);
  const [preferredSlot, setPreferredSlot] = useState<string>(SCAN_TIME_SLOTS[0].id);
  const [customerPhone, setCustomerPhone] = useState<string>(() => {
    try {
      return localStorage.getItem('abbas_customer_phone') || '';
    } catch {
      return '';
    }
  });
  const [paymentMethod, setPaymentMethod] = useState<PaymentOption>('cod');
  const [bookingSubmitting, setBookingSubmitting] = useState(false);
  const [bookingError, setBookingError] = useState<string | null>(null);
  const [bookedConfirmation, setBookedConfirmation] = useState<{
    id: string;
    reference: string;
  } | null>(null);
  const [liveBookings, setLiveBookings] = useState<FirestoreScannerReport[]>([]);

  // View B: Digital Diagnostic Report state
  const [selectedSampleId, setSelectedSampleId] = useState<string>(
    SAMPLE_DIAGNOSTIC_REPORTS[0].id
  );
  const [expandedFaultCode, setExpandedFaultCode] = useState<string | null>('P0300');

  useEffect(() => {
    if (!authReady) return;
    if (!user) {
      setGarageVehicles(VEHICLES);
      setLiveBookings([]);
      return;
    }

    const unsubVehicles = subscribeUserVehicles(user.uid, (list) => {
      if (list.length > 0) {
        setGarageVehicles(list);
        setSelectedGarageId((curr) => (list.some((v) => v.id === curr) ? curr : list[0].id));
      } else {
        setGarageVehicles(VEHICLES);
      }
    });

    const unsubReports = subscribeUserScannerReports(user.uid, (reports) => {
      setLiveBookings(reports);
    });

    return () => {
      unsubVehicles();
      unsubReports();
    };
  }, [authReady, user]);

  const activeGarageVehicle =
    garageVehicles.find((v) => v.id === selectedGarageId) || garageVehicles[0] || VEHICLES[0];

  const activeVehicleLabel =
    vehicleInputMode === 'garage'
      ? `${activeGarageVehicle.name} ${activeGarageVehicle.year} (${activeGarageVehicle.fuelTag[lang]})`
      : `${quickMake.trim() || 'Renault'} ${quickModel.trim() || 'Symbol'} ${quickYear.trim() || '2019'} (${quickFuel.toUpperCase()})`;

  const selectedPoint = WILAYA_POINTS.find((w) => w.id === wilayaId) || WILAYA_POINTS[0];
  const selectedPackage =
    SCANNER_PACKAGES.find((p) => p.id === scanType) || SCANNER_PACKAGES[1];
  const activeMapPos: MapLatLng = customPin || {
    lat: selectedPoint.lat,
    lng: selectedPoint.lng,
  };

  const handleDtcPhotoChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingDtcPhoto(true);
    setDtcError(null);
    try {
      const compressed = await compressImageFileToDataUrl(file);
      const uploaded = await uploadPhoto(compressed);
      setDtcImageUrl(uploaded.url);
    } catch (err) {
      setDtcError(
        err instanceof Error
          ? err.message
          : isAr
            ? 'تعذر رفع صورة شاشة الفحص.'
            : 'Échec de l’envoi de la photo scanner.'
      );
    } finally {
      setUploadingDtcPhoto(false);
    }
  };

  const handleAnalyzeDtc = async (e: FormEvent) => {
    e.preventDefault();
    const cleanedCode = dtcInput.trim().toUpperCase();
    if (!cleanedCode && !dtcImageUrl) {
      setDtcError(
        isAr
          ? 'أدخل كود العطل مثل P0300 أو ارفع صورة لشاشة السكانير.'
          : 'Saisissez un code défaut (ex : P0300) ou importez une photo de la valise.'
      );
      return;
    }

    if (!user) {
      setDtcError(null);
      await signInWithGoogle();
      return;
    }

    setAnalyzingDtc(true);
    setDtcError(null);
    try {
      const res = await analyzeObdDtc({
        code: cleanedCode || undefined,
        imageUrl: dtcImageUrl || undefined,
        vehicleInfo: activeVehicleLabel,
        lang,
      });
      setDtcResult(res);
    } catch (err) {
      setDtcError(
        err instanceof Error
          ? err.message
          : isAr
            ? 'تعذر تحليل كود العطل حالياً، حاول مجدداً.'
            : 'Analyse IA indisponible pour le moment, réessayez.'
      );
    } finally {
      setAnalyzingDtc(false);
    }
  };

  const handleBookScanner = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) {
      setBookingError(null);
      await signInWithGoogle();
      return;
    }

    const normalizedPhone = normalizeDzPhone(customerPhone);
    if (!normalizedPhone) {
      setBookingError(
        isAr
          ? 'أدخل رقم هاتف جزائري صالح (+2135/6/7XXXXXXXX أو 05/06/07XXXXXXXX).'
          : 'Saisissez un numéro algérien valide (+2135/6/7XXXXXXXX ou 05/06/07XXXXXXXX).'
      );
      return;
    }

    try {
      localStorage.setItem('abbas_customer_phone', normalizedPhone);
    } catch {
      // Ignore storage errors
    }

    const slotObj = SCAN_TIME_SLOTS.find((s) => s.id === preferredSlot) || SCAN_TIME_SLOTS[0];
    const locationText = customPin
      ? `${selectedPoint.commune[lang]} (${customPin.lat.toFixed(4)}, ${customPin.lng.toFixed(4)})`
      : selectedPoint.commune[lang];

    setBookingSubmitting(true);
    setBookingError(null);
    try {
      const created = await createFirestoreScannerBooking({
        ownerId: user.uid,
        ownerName: user.displayName || 'ABBAS AUTO Client',
        vehicleId: vehicleInputMode === 'garage' ? activeGarageVehicle.id : 'quick-vehicle',
        vehicleName: activeVehicleLabel.slice(0, 80),
        scanType,
        wilayaCode: selectedPoint.code,
        locationLabel: locationText.slice(0, 140),
        preferredSlot: slotObj.label[lang],
        customerPhone: normalizedPhone,
        paymentMethod,
      });
      setBookedConfirmation(created);
    } catch (err) {
      setBookingError(
        err instanceof Error
          ? err.message
          : isAr
            ? 'تعذر حفظ موعد السكانير، حاول مجدداً.'
            : 'Impossible d’enregistrer le rendez-vous scanner.'
      );
    } finally {
      setBookingSubmitting(false);
    }
  };

  // Active Digital Report (either realistic sample or live Firestore completed report)
  const completedLiveReports = liveBookings.filter((r) => r.status === 'completed' || r.status === 'paid');
  const activeSampleReport: DiagnosticReportSample =
    SAMPLE_DIAGNOSTIC_REPORTS.find((r) => r.id === selectedSampleId) ||
    SAMPLE_DIAGNOSTIC_REPORTS[0];

  const selectedLiveReport =
    completedLiveReports.find((r) => r.id === selectedSampleId) || null;

  const displayReport = selectedLiveReport
    ? {
        reference: selectedLiveReport.reference,
        vehicleName: selectedLiveReport.vehicleName,
        vehicleDetails: selectedLiveReport.locationLabel,
        scanDate: selectedLiveReport.preferredSlot || (isAr ? 'تقرير موثّق عبر السحابة' : 'Rapport certifié'),
        healthScore: selectedLiveReport.healthScore,
        systemsStatus: selectedLiveReport.systemsStatus,
        faults: selectedLiveReport.dtcCodes.map(
          (code): DiagnosticFaultEntry => ({
            code,
            system: 'engine',
            severity: 'warning',
            title: {
              ar: `كود عطل مسجل ${code}`,
              fr: `Code défaut enregistré ${code}`,
            },
            explanation: {
              ar: 'تم رصد هذا الكود خلال الفحص الرسمي في الورشة. يمكنك طلب القطع المطابقة أو مراجعة الميكانيكي.',
              fr: 'Code relevé lors du diagnostic officiel en atelier. Commandez les pièces compatibles ci-dessous.',
            },
            likelyCauses: {
              ar: ['يتطلب فحصاً موضعياً حسب قراءة المستشعر'],
              fr: ['Contrôle ciblé du capteur recommandé'],
            },
            urgency: { ar: 'مراجعة قريبة', fr: 'Contrôle conseillé' },
            canDriveSafely: {
              safe: true,
              note: {
                ar: 'راجع توصية الورشة قبل السفر الطويل.',
                fr: 'Consultez l’avis de l’atelier avant long trajet.',
              },
            },
            matchingPartLabel: {
              ar: 'قطع الصيانة المطابقة للسيارة',
              fr: 'Pièces d’entretien compatibles',
            },
            estimatedPartDzd: selectedLiveReport.totalDzd || 4500,
          })
        ),
      }
    : {
        reference: activeSampleReport.reference,
        vehicleName: activeSampleReport.vehicleName,
        vehicleDetails: activeSampleReport.vehicleDetails[lang],
        scanDate: activeSampleReport.scanDate[lang],
        healthScore: activeSampleReport.healthScore,
        systemsStatus: activeSampleReport.systemsStatus,
        faults: activeSampleReport.faults,
      };

  const systemCards: Array<{
    key: keyof DiagnosticReportSample['systemsStatus'];
    label: string;
    Icon: typeof Cog;
  }> = [
    { key: 'engine', label: isAr ? 'المحرك' : 'Moteur', Icon: Cog },
    { key: 'abs', label: isAr ? 'المكابح ABS' : 'Freins ABS', Icon: Disc },
    {
      key: 'electrical',
      label: isAr ? 'الكهرباء والبطارية' : 'Électricité & Batterie',
      Icon: BatteryCharging,
    },
    { key: 'airbag', label: isAr ? 'الوسائد الهوائية' : 'Airbags', Icon: Shield },
  ];

  const shareReportViaWhatsapp = () => {
    const appOrigin = typeof window !== 'undefined' ? window.location.origin : 'https://abbasauto.dz';
    const reportLink = `${appOrigin}/scanner?report=${encodeURIComponent(displayReport.reference)}`;
    const faultSummary =
      displayReport.faults.length === 0
        ? isAr
          ? 'لا توجد أي أكواد أعطال مسجلة (السيارة سليمة).'
          : 'Aucun code défaut détecté (véhicule sain).'
        : displayReport.faults.map((f) => `${f.code}: ${f.title[lang]}`).join(' | ');

    const text = isAr
      ? `تقرير فحص ABBAS AUTO OBD2 (${displayReport.reference})\nالسيارة: ${displayReport.vehicleName}\nدرجة الصحة: ${displayReport.healthScore}/100\nالأكواد: ${faultSummary}\nالرابط: ${reportLink}`
      : `Rapport Diagnostic ABBAS AUTO OBD2 (${displayReport.reference})\nVéhicule : ${displayReport.vehicleName}\nScore santé : ${displayReport.healthScore}/100\nCodes : ${faultSummary}\nLien : ${reportLink}`;

    window.location.assign(`https://wa.me/?text=${encodeURIComponent(text)}`);
  };

  return (
    <section id="obd-scanner-module" className="pb-14">
      {/* Dark Navy Architectural Scanner Hero */}
      <div className="surface-hero text-white border-b border-white/[0.08]">
        <div className="max-w-[1200px] mx-auto px-5 sm:px-6 py-8 md:py-11">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold text-[#F6A59E]">
                {isAr
                  ? 'تشخيص إلكتروني احترافي · OBD2 & ذكاء اصطناعي'
                  : 'Diagnostic électronique pro · Valise OBD2 & IA'}
              </p>
              <h1 className="font-display text-2xl sm:text-3xl md:text-4xl font-extrabold text-white mt-2">
                {isAr
                  ? 'فحص السيارة بالـ Scanner وتفسير أكواد الأعطال'
                  : 'Scanner OBD2 & Diagnostic Digital Certifié'}
              </h1>
              <p className="text-sm text-white/75 mt-2.5 leading-relaxed">
                {isAr
                  ? 'احجز فحصاً إلكترونياً قبل الشراء أو عند الطوارئ، فسّر أي كود عطل فوراً، واستلم تقريراً رقمياً واضحاً مرتبطاً بقطع الغيار بالدينار الجزائري.'
                  : 'Réservez un diagnostic valise avant achat ou en urgence, décodez vos codes défauts instantanément et accédez aux pièces compatibles en DZD.'}
              </p>
            </div>

            {/* Sub-view Switcher */}
            <div
              role="tablist"
              aria-label={isAr ? 'أوضاع فحص السكانير' : 'Modes Scanner OBD2'}
              className="glass-dark inline-flex p-1.5 rounded-2xl self-start lg:self-auto"
            >
              <button
                type="button"
                role="tab"
                aria-selected={subView === 'booking'}
                onClick={() => setSubView('booking')}
                className={`relative px-4 py-2.5 rounded-xl text-xs font-bold min-h-[44px] whitespace-nowrap cursor-pointer transition-colors ${
                  subView === 'booking' ? 'text-white' : 'text-white/75 hover:text-white'
                }`}
              >
                {subView === 'booking' && (
                  <motion.span
                    layoutId="scannerSubViewPill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-xl btn-coral-glow"
                  />
                )}
                <span className="relative z-10 inline-flex items-center gap-1.5">
                  <ScanLine className="w-4 h-4" aria-hidden="true" />
                  {isAr ? 'الحجز وتفسير DTC' : 'Réservation & Code DTC'}
                </span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={subView === 'report'}
                onClick={() => setSubView('report')}
                className={`relative px-4 py-2.5 rounded-xl text-xs font-bold min-h-[44px] whitespace-nowrap cursor-pointer transition-colors ${
                  subView === 'report' ? 'text-white' : 'text-white/75 hover:text-white'
                }`}
              >
                {subView === 'report' && (
                  <motion.span
                    layoutId="scannerSubViewPill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-xl btn-coral-glow"
                  />
                )}
                <span className="relative z-10 inline-flex items-center gap-1.5">
                  <FileCheck2 className="w-4 h-4" aria-hidden="true" />
                  {isAr ? 'تقرير الفحص الرقمي' : 'Rapport Digital'}
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 pt-8">
        <AnimatePresence mode="wait">
          {subView === 'booking' ? (
            <motion.div
              key="scanner-view-a"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start"
            >
              {/* ================= LEFT COLUMN: QUICK AI DTC LOOKUP ================= */}
              <div className="lg:col-span-5 space-y-6">
                <div className="surface-card rounded-3xl p-5 sm:p-6">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold text-[#C83E35]">
                        {isAr ? 'أداة فورية بالذكاء الاصطناعي' : 'Décodeur instantané IA'}
                      </p>
                      <h2 className="font-display text-xl font-extrabold text-[#111528] mt-1">
                        {isAr ? 'فسّر كود عطل (DTC)' : 'Décoder un code défaut (DTC)'}
                      </h2>
                      <p className="text-xs text-[#5A657D] mt-1 leading-relaxed">
                        {isAr
                          ? 'اكتب كود السكانير أو ارفع صورة واضحة لشاشة الجهاز للحصول على شرح مبسط والقطع المطلوبة.'
                          : 'Saisissez un code OBD2 ou importez une photo de l’écran valise pour obtenir une explication claire.'}
                      </p>
                    </div>
                    <span className="w-11 h-11 rounded-2xl bg-[#111528] text-white flex items-center justify-center shrink-0">
                      <Sparkles className="w-5 h-5 text-[#F6A59E]" aria-hidden="true" />
                    </span>
                  </div>

                  {/* Active Vehicle Context Line */}
                  <div className="mt-4 pt-3 border-t border-[#111528]/[0.08] flex items-center justify-between gap-2 text-xs">
                    <span className="text-[#5A657D]">
                      {isAr ? 'المركبة المحددة:' : 'Véhicule ciblé :'}
                    </span>
                    <span className="font-bold text-[#111528] truncate" dir="ltr">
                      {activeVehicleLabel}
                    </span>
                  </div>

                  <form onSubmit={handleAnalyzeDtc} className="mt-4 space-y-4">
                    <div>
                      <label
                        htmlFor="dtc-code-input"
                        className="block text-xs font-bold text-[#111528] mb-1.5"
                      >
                        {isAr ? 'كود العطل (OBD2 / DTC)' : 'Code défaut (OBD2 / DTC)'}
                      </label>
                      <input
                        id="dtc-code-input"
                        type="text"
                        dir="ltr"
                        maxLength={24}
                        value={dtcInput}
                        onChange={(e) => setDtcInput(e.target.value.toUpperCase())}
                        placeholder="P0300"
                        className="w-full min-h-[46px] px-4 rounded-xl bg-[#F5F6FA] border border-[#111528]/15 font-mono text-sm font-bold text-[#111528] uppercase tracking-wider focus:outline-none focus:border-[#19244B]"
                      />
                    </div>

                    {/* Quick DTC Sample Buttons */}
                    <div className="flex flex-wrap gap-2">
                      {QUICK_DTC_EXAMPLES.map((item) => (
                        <button
                          key={item.code}
                          type="button"
                          onClick={() => setDtcInput(item.code)}
                          className={`min-h-[44px] px-3 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer transition-colors inline-flex items-center gap-1.5 ${
                            dtcInput.trim() === item.code
                              ? 'bg-[#111528] text-white border-[#111528]'
                              : 'bg-white text-[#111528] border-[#111528]/12 hover:bg-[#F5F6FA]'
                          }`}
                        >
                          <span className="font-mono font-bold" dir="ltr">
                            {item.code}
                          </span>
                          <span className="text-[11px] opacity-80">{item.label[lang]}</span>
                        </button>
                      ))}
                    </div>

                    {/* Optional Scanner Screen Photo Upload */}
                    <div>
                      <input
                        ref={dtcFileRef}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={handleDtcPhotoChange}
                      />
                      <div className="flex items-center justify-between gap-3">
                        <button
                          type="button"
                          disabled={uploadingDtcPhoto}
                          onClick={() => dtcFileRef.current?.click()}
                          className="min-h-[44px] px-4 py-2 rounded-xl border border-[#111528]/15 bg-[#F5F6FA] hover:bg-[#EBEEF5] text-xs font-bold text-[#111528] inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
                        >
                          {uploadingDtcPhoto ? (
                            <Upload className="w-4 h-4 animate-pulse" aria-hidden="true" />
                          ) : (
                            <Camera className="w-4 h-4 text-[#E85A50]" aria-hidden="true" />
                          )}
                          <span>
                            {uploadingDtcPhoto
                              ? isAr
                                ? 'جاري رفع الصورة...'
                                : 'Envoi photo...'
                              : isAr
                                ? 'رفع صورة شاشة السكانير'
                                : 'Photo écran valise'}
                          </span>
                        </button>
                        {dtcImageUrl && (
                          <button
                            type="button"
                            onClick={() => setDtcImageUrl('')}
                            className="min-h-[44px] px-3 text-xs font-semibold text-[#991B1B] hover:underline inline-flex items-center gap-1 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" aria-hidden="true" />
                            {isAr ? 'إزالة الصورة' : 'Retirer'}
                          </button>
                        )}
                      </div>

                      {dtcImageUrl && (
                        <div className="mt-2.5 rounded-2xl overflow-hidden border border-[#111528]/12 h-32 bg-[#111528]">
                          <img
                            src={dtcImageUrl}
                            alt={isAr ? 'صورة شاشة جهاز الفحص OBD2' : 'Capture écran scanner OBD2'}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        </div>
                      )}
                    </div>

                    {dtcError && (
                      <div
                        role="alert"
                        className="rounded-xl bg-[#FEF2F2] border border-[#EF4444]/30 px-3.5 py-2.5 text-xs text-[#991B1B] flex items-start gap-2"
                      >
                        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                        <span>{dtcError}</span>
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={analyzingDtc || uploadingDtcPhoto || (!user && signingIn)}
                      className="btn-coral-glow w-full min-h-[48px] px-5 py-3 rounded-xl text-white text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                    >
                      {!user ? (
                        <>
                          <LogIn className="w-4 h-4" aria-hidden="true" />
                          <span>
                            {isAr
                              ? 'دخول Google لتشغيل التحليل الفوري'
                              : 'Connexion Google pour analyser'}
                          </span>
                        </>
                      ) : analyzingDtc ? (
                        <span>
                          {isAr ? 'جاري تحليل كود العطل...' : 'Analyse en cours...'}
                        </span>
                      ) : (
                        <>
                          <ScanLine className="w-4 h-4" aria-hidden="true" />
                          <span>
                            {isAr ? 'تفسير الكود بالذكاء الاصطناعي' : 'Analyser le code par IA'}
                          </span>
                        </>
                      )}
                    </button>
                  </form>

                  {/* Skeleton Loading Screen during Gemini Analysis */}
                  {analyzingDtc && (
                    <div
                      aria-busy="true"
                      aria-label={isAr ? 'جاري تحميل التحليل' : 'Chargement de l’analyse'}
                      className="mt-5 pt-5 border-t border-[#111528]/[0.08] space-y-3 animate-pulse"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="h-6 w-24 rounded-lg bg-[#E2E7F0]" />
                        <div className="h-6 w-20 rounded-lg bg-[#E2E7F0]" />
                      </div>
                      <div className="h-4 w-3/4 rounded bg-[#E2E7F0]" />
                      <div className="h-16 w-full rounded-xl bg-[#F1F4F9]" />
                      <div className="grid grid-cols-2 gap-2.5">
                        <div className="h-10 rounded-xl bg-[#F1F4F9]" />
                        <div className="h-10 rounded-xl bg-[#F1F4F9]" />
                      </div>
                    </div>
                  )}

                  {/* AI Analysis Result */}
                  {!analyzingDtc && dtcResult && (() => {
                    const sev = getSeverityMeta(dtcResult.severity, isAr);
                    return (
                      <div className="mt-5 pt-5 border-t border-[#111528]/[0.08] space-y-4">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <span
                              dir="ltr"
                              className="inline-block font-mono text-sm font-extrabold text-[#111528]"
                            >
                              {dtcResult.code}
                            </span>
                            <h3 className="font-display text-base font-bold text-[#111528] mt-0.5">
                              {dtcResult.title}
                            </h3>
                          </div>
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-bold shrink-0 ${sev.bgClass} ${sev.textClass} ${sev.borderClass}`}
                          >
                            <sev.Icon className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>{sev.label}</span>
                          </span>
                        </div>

                        <p className="text-xs sm:text-sm text-[#334155] leading-relaxed">
                          {dtcResult.explanation}
                        </p>

                        {/* Can Drive Safely Callout */}
                        <div
                          className={`rounded-xl border px-3.5 py-2.5 text-xs flex items-start gap-2 ${
                            dtcResult.canDriveSafely.safe
                              ? 'bg-[#ECFDF5] border-[#10B981]/30 text-[#065F46]'
                              : 'bg-[#FEF2F2] border-[#EF4444]/35 text-[#991B1B]'
                          }`}
                        >
                          {dtcResult.canDriveSafely.safe ? (
                            <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                          ) : (
                            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                          )}
                          <div>
                            <p className="font-bold">
                              {dtcResult.canDriveSafely.safe
                                ? isAr
                                  ? 'القيادة الآمنة: ممكنة بحذر'
                                  : 'Conduite : possible avec prudence'
                                : isAr
                                  ? 'تنبيه أمان: يُنصح بعدم متابعة القيادة'
                                  : 'Alerte sécurité : évitez de rouler'}
                            </p>
                            <p className="mt-0.5">{dtcResult.canDriveSafely.note}</p>
                          </div>
                        </div>

                        {/* Likely Causes */}
                        {dtcResult.likelyCauses.length > 0 && (
                          <div>
                            <p className="text-xs font-bold text-[#111528] mb-1.5">
                              {isAr ? 'الأسباب المحتملة:' : 'Causes probables :'}
                            </p>
                            <ul className="space-y-1 text-xs text-[#475569] list-disc list-inside">
                              {dtcResult.likelyCauses.map((cause, idx) => (
                                <li key={idx}>{cause}</li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {/* Recommended Parts + Jump to Checkout */}
                        {dtcResult.recommendedParts.length > 0 && (
                          <div className="space-y-2">
                            <p className="text-xs font-bold text-[#111528]">
                              {isAr ? 'القطع المقترحة:' : 'Pièces recommandées :'}
                            </p>
                            <div className="space-y-2">
                              {dtcResult.recommendedParts.map((part, idx) => (
                                <div
                                  key={idx}
                                  className="rounded-xl bg-[#F5F6FA] border border-[#111528]/10 px-3 py-2 flex items-center justify-between gap-2 text-xs"
                                >
                                  <div className="min-w-0">
                                    <p className="font-bold text-[#111528] truncate">{part.name}</p>
                                    <p className="text-[11px] text-[#5A657D]">{part.category}</p>
                                  </div>
                                  <span className="text-[11px] font-bold text-[#92400E] shrink-0">
                                    {part.urgency === 'immediate'
                                      ? isAr
                                        ? 'فوري'
                                        : 'Immédiat'
                                      : part.urgency === 'soon'
                                        ? isAr
                                          ? 'قريباً'
                                          : 'Bientôt'
                                        : isAr
                                          ? 'وقائي'
                                          : 'Préventif'}
                                  </span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        <button
                          type="button"
                          onClick={onOpenPartsQuote}
                          className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#111528] hover:bg-[#19244B] text-white text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
                        >
                          <ShoppingBag className="w-4 h-4 text-[#F6A59E]" aria-hidden="true" />
                          <span>
                            {isAr
                              ? 'اطلب القطع المطابقة (أصلي / بديل / مستعمل)'
                              : 'Commander les pièces (Origine / Adaptable / Occasion)'}
                          </span>
                        </button>
                      </div>
                    );
                  })()}
                </div>
              </div>

              {/* ================= RIGHT COLUMN: SCANNER BOOKING FLOW ================= */}
              <div className="lg:col-span-7 space-y-6">
                <form onSubmit={handleBookScanner} className="surface-card rounded-3xl p-5 sm:p-6 space-y-6">
                  <div>
                    <p className="text-xs font-semibold text-[#C83E35]">
                      {isAr ? 'حجز موعد تشخيص إلكتروني' : 'Réserver un passage valise OBD2'}
                    </p>
                    <h2 className="font-display text-xl font-extrabold text-[#111528] mt-1">
                      {isAr ? 'احجز فحص Scanner لسيارتك' : 'Planifier un diagnostic complet'}
                    </h2>
                  </div>

                  {/* Step 1: Select Vehicle from Garage OR Quick Entry */}
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#111528]">
                        {isAr ? '1. اختر السيارة' : '1. Choisir le véhicule'}
                      </span>
                      <div className="inline-flex rounded-xl bg-[#F5F6FA] p-1 border border-[#111528]/10">
                        <button
                          type="button"
                          onClick={() => setVehicleInputMode('garage')}
                          className={`min-h-[44px] px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                            vehicleInputMode === 'garage'
                              ? 'bg-[#111528] text-white'
                              : 'text-[#5A657D] hover:text-[#111528]'
                          }`}
                        >
                          {isAr ? 'من كراجي' : 'Mon Garage'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setVehicleInputMode('quick')}
                          className={`min-h-[44px] px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                            vehicleInputMode === 'quick'
                              ? 'bg-[#111528] text-white'
                              : 'text-[#5A657D] hover:text-[#111528]'
                          }`}
                        >
                          {isAr ? 'إدخال سريع' : 'Saisie rapide'}
                        </button>
                      </div>
                    </div>

                    {vehicleInputMode === 'garage' ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {garageVehicles.map((car) => {
                          const active = car.id === activeGarageVehicle.id;
                          return (
                            <button
                              key={car.id}
                              type="button"
                              onClick={() => setSelectedGarageId(car.id)}
                              className={`min-h-[56px] p-3.5 rounded-2xl border text-start transition-colors cursor-pointer flex items-center justify-between gap-3 ${
                                active
                                  ? 'bg-[#111528] text-white border-[#111528]'
                                  : 'bg-[#F5F6FA] text-[#111528] border-[#111528]/10 hover:border-[#111528]/30'
                              }`}
                            >
                              <div className="min-w-0">
                                <p className="text-xs font-bold truncate">
                                  {car.name} · {car.year}
                                </p>
                                <p
                                  className={`text-[11px] mt-0.5 truncate ${
                                    active ? 'text-white/75' : 'text-[#5A657D]'
                                  }`}
                                >
                                  {car.fuelTag[lang]} · <span dir="ltr">{car.plate}</span>
                                </p>
                              </div>
                              <Car
                                className={`w-4 h-4 shrink-0 ${active ? 'text-[#F6A59E]' : 'text-[#5A657D]'}`}
                                aria-hidden="true"
                              />
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                        <input
                          type="text"
                          value={quickMake}
                          onChange={(e) => setQuickMake(e.target.value)}
                          placeholder={isAr ? 'العلامة (Renault)' : 'Marque (Renault)'}
                          aria-label={isAr ? 'العلامة' : 'Marque'}
                          className="min-h-[44px] px-3 rounded-xl bg-[#F5F6FA] border border-[#111528]/15 text-xs font-semibold text-[#111528]"
                        />
                        <input
                          type="text"
                          value={quickModel}
                          onChange={(e) => setQuickModel(e.target.value)}
                          placeholder={isAr ? 'الموديل (Symbol)' : 'Modèle (Symbol)'}
                          aria-label={isAr ? 'الموديل' : 'Modèle'}
                          className="min-h-[44px] px-3 rounded-xl bg-[#F5F6FA] border border-[#111528]/15 text-xs font-semibold text-[#111528]"
                        />
                        <input
                          type="number"
                          min={1980}
                          max={2030}
                          dir="ltr"
                          value={quickYear}
                          onChange={(e) => setQuickYear(e.target.value)}
                          aria-label={isAr ? 'السنة' : 'Année'}
                          className="min-h-[44px] px-3 rounded-xl bg-[#F5F6FA] border border-[#111528]/15 text-xs font-mono font-semibold text-[#111528]"
                        />
                        <select
                          value={quickFuel}
                          onChange={(e) => setQuickFuel(e.target.value as QuickVehicleFuel)}
                          aria-label={isAr ? 'الوقود' : 'Carburant'}
                          className="min-h-[44px] px-3 rounded-xl bg-[#F5F6FA] border border-[#111528]/15 text-xs font-semibold text-[#111528]"
                        >
                          <option value="essence">{isAr ? 'بنزين (Essence)' : 'Essence'}</option>
                          <option value="diesel">{isAr ? 'ديزل (Diesel)' : 'Diesel'}</option>
                          <option value="gpl">{isAr ? 'سيرغاز (GPL)' : 'GPL / Sirghaz'}</option>
                        </select>
                      </div>
                    )}
                  </div>

                  {/* Step 2: 3 Selectable Scan Service Types */}
                  <div className="space-y-3">
                    <span className="block text-xs font-bold text-[#111528]">
                      {isAr ? '2. نوع فحص السكانير' : '2. Type de diagnostic OBD2'}
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      {SCANNER_PACKAGES.map((pkg) => {
                        const selected = pkg.id === scanType;
                        return (
                          <button
                            key={pkg.id}
                            type="button"
                            onClick={() => setScanType(pkg.id)}
                            className={`min-h-[120px] p-4 rounded-2xl border text-start flex flex-col justify-between cursor-pointer transition-colors ${
                              selected
                                ? 'bg-[#111528] text-white border-[#111528]'
                                : 'bg-white text-[#111528] border-[#111528]/12 hover:border-[#111528]/35'
                            }`}
                          >
                            <div>
                              <div className="flex items-center justify-between gap-2">
                                <span
                                  className={`text-[11px] font-bold ${
                                    selected ? 'text-[#F6A59E]' : 'text-[#C83E35]'
                                  }`}
                                >
                                  {pkg.badge ? pkg.badge[lang] : pkg.duration[lang]}
                                </span>
                                {selected && (
                                  <Check className="w-4 h-4 text-[#34D399] shrink-0" aria-hidden="true" />
                                )}
                              </div>
                              <p className="font-display text-sm font-bold mt-1.5">
                                {pkg.title[lang]}
                              </p>
                              <p
                                className={`text-[11px] mt-1 leading-relaxed ${
                                  selected ? 'text-white/75' : 'text-[#5A657D]'
                                }`}
                              >
                                {pkg.subtitle[lang]}
                              </p>
                            </div>
                            <p
                              dir="ltr"
                              className={`font-mono text-sm font-extrabold mt-3 tabular-num ${
                                selected ? 'text-white' : 'text-[#19244B]'
                              }`}
                            >
                              {formatDzd(pkg.priceDzd, lang)}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Step 3: Phone, Wilaya/Map Pin, Slot, Payment */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="scanner-phone-input"
                        className="block text-xs font-bold text-[#111528] mb-1.5"
                      >
                        {isAr ? 'رقم الهاتف (+213)' : 'Téléphone (+213)'}
                      </label>
                      <div className="relative flex items-center">
                        <Phone
                          className="w-4 h-4 text-[#5A657D] absolute start-3 pointer-events-none"
                          aria-hidden="true"
                        />
                        <input
                          id="scanner-phone-input"
                          type="tel"
                          dir="ltr"
                          value={customerPhone}
                          onChange={(e) => setCustomerPhone(e.target.value)}
                          placeholder="+213 554 00 00 00"
                          className="w-full min-h-[46px] ps-9 pe-3 rounded-xl bg-[#F5F6FA] border border-[#111528]/15 font-mono text-xs font-semibold text-[#111528]"
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="scanner-wilaya-select"
                        className="block text-xs font-bold text-[#111528] mb-1.5"
                      >
                        {isAr ? 'الولاية والبلدية' : 'Wilaya & Commune'}
                      </label>
                      <div className="flex items-center gap-2">
                        <select
                          id="scanner-wilaya-select"
                          value={wilayaId}
                          onChange={(e) => {
                            setWilayaId(e.target.value);
                            setCustomPin(null);
                          }}
                          className="flex-1 min-h-[46px] px-3 rounded-xl bg-[#F5F6FA] border border-[#111528]/15 text-xs font-semibold text-[#111528]"
                        >
                          {WILAYA_POINTS.map((w) => (
                            <option key={w.id} value={w.id}>
                              ({w.code}) {w.commune[lang]}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => setShowMapPin((prev) => !prev)}
                          aria-label={isAr ? 'تحديد الموقع على الخريطة' : 'Épingler sur la carte'}
                          className={`min-h-[46px] min-w-[46px] px-3 rounded-xl border text-xs font-bold inline-flex items-center justify-center cursor-pointer ${
                            showMapPin
                              ? 'bg-[#111528] text-white border-[#111528]'
                              : 'bg-[#F5F6FA] text-[#111528] border-[#111528]/15'
                          }`}
                        >
                          <MapPin className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </div>

                  {showMapPin && (
                    <div className="rounded-2xl overflow-hidden border border-[#111528]/12">
                      <PickupPinMap
                        lang={lang}
                        position={activeMapPos}
                        label={`${selectedPoint.code} · ${selectedPoint.commune[lang]}`}
                        onPickPosition={(pos) => setCustomPin(pos)}
                      />
                    </div>
                  )}

                  {/* Date/Time Slot */}
                  <div className="space-y-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#111528]">
                      <CalendarClock className="w-4 h-4 text-[#E85A50]" aria-hidden="true" />
                      {isAr ? 'الموعد المفضل' : 'Créneau souhaité'}
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      {SCAN_TIME_SLOTS.map((slot) => (
                        <button
                          key={slot.id}
                          type="button"
                          onClick={() => setPreferredSlot(slot.id)}
                          className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer transition-colors ${
                            preferredSlot === slot.id
                              ? 'bg-[#111528] text-white border-[#111528]'
                              : 'bg-[#F5F6FA] text-[#111528] border-[#111528]/10 hover:border-[#111528]/30'
                          }`}
                        >
                          {slot.label[lang]}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Payment Option */}
                  <div className="space-y-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#111528]">
                      <CreditCard className="w-4 h-4 text-[#E85A50]" aria-hidden="true" />
                      {isAr ? 'وسيلة الدفع' : 'Mode de paiement'}
                    </span>
                    <div className="grid grid-cols-3 gap-2">
                      {(
                        [
                          { id: 'cod', label: isAr ? 'نقداً عند الفحص' : 'Espèces sur place' },
                          { id: 'edahabia', label: isAr ? 'الذهبية' : 'Edahabia' },
                          { id: 'cib', label: 'CIB' },
                        ] as const
                      ).map((pm) => (
                        <button
                          key={pm.id}
                          type="button"
                          onClick={() => setPaymentMethod(pm.id)}
                          className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-bold cursor-pointer transition-colors ${
                            paymentMethod === pm.id
                              ? 'bg-[#111528] text-white border-[#111528]'
                              : 'bg-[#F5F6FA] text-[#111528] border-[#111528]/10 hover:border-[#111528]/30'
                          }`}
                        >
                          {pm.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {bookingError && (
                    <div
                      role="alert"
                      className="rounded-xl bg-[#FEF2F2] border border-[#EF4444]/30 px-3.5 py-2.5 text-xs text-[#991B1B] flex items-start gap-2"
                    >
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                      <span>{bookingError}</span>
                    </div>
                  )}

                  {bookedConfirmation && (
                    <div
                      role="status"
                      className="rounded-2xl bg-[#ECFDF5] border border-[#10B981]/35 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="text-xs text-[#065F46]">
                        <p className="font-bold flex items-center gap-1.5">
                          <CheckCircle2 className="w-4 h-4 text-[#10B981]" aria-hidden="true" />
                          <span>
                            {isAr
                              ? `تم تسجيل موعد الفحص بنجاح (${bookedConfirmation.reference})`
                              : `Rendez-vous diagnostic confirmé (${bookedConfirmation.reference})`}
                          </span>
                        </p>
                        <p className="mt-1 opacity-90">
                          {isAr
                            ? 'بمجرد إتمام الفحص بالجهاز، سيظهر تقريرك الرقمي الرسمي مباشرة في تبويب التقرير.'
                            : 'Dès la lecture valise terminée, votre rapport digital officiel apparaîtra dans l’onglet Rapport.'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSubView('report')}
                        className="min-h-[44px] px-4 py-2 rounded-xl bg-[#065F46] text-white text-xs font-bold shrink-0 cursor-pointer"
                      >
                        {isAr ? 'معاينة نموذج التقرير' : 'Voir l’aperçu rapport'}
                      </button>
                    </div>
                  )}

                  {/* Footer CTA */}
                  <div className="pt-3 border-t border-[#111528]/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <p className="text-xs text-[#5A657D]">
                        {isAr ? 'التكلفة التقديرية للفحص' : 'Tarif diagnostic affiché'}
                      </p>
                      <p
                        dir="ltr"
                        className="font-mono text-lg font-extrabold text-[#111528] tabular-num"
                      >
                        {formatDzd(selectedPackage.priceDzd, lang)}
                      </p>
                    </div>
                    <button
                      type="submit"
                      disabled={bookingSubmitting || (!user && signingIn)}
                      className="btn-coral-glow min-h-[48px] px-6 py-3 rounded-xl text-white text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                    >
                      {!user ? (
                        <>
                          <LogIn className="w-4 h-4" aria-hidden="true" />
                          <span>
                            {isAr ? 'دخول Google لتأكيد الحجز' : 'Connexion Google pour réserver'}
                          </span>
                        </>
                      ) : bookingSubmitting ? (
                        <span>{isAr ? 'جاري التأكيد...' : 'Confirmation...'}</span>
                      ) : (
                        <>
                          <Check className="w-4 h-4" aria-hidden="true" />
                          <span>{isAr ? 'تأكيد حجز الـ Scanner' : 'Confirmer le Scanner'}</span>
                        </>
                      )}
                    </button>
                  </div>
                </form>

                {/* User's Saved Firestore Bookings */}
                {liveBookings.length > 0 && (
                  <div className="surface-card rounded-3xl p-5 sm:p-6 space-y-3">
                    <h3 className="font-display text-sm font-extrabold text-[#111528]">
                      {isAr ? 'حجوزات السكانير المسجلة' : 'Mes réservations Scanner'}
                    </h3>
                    <div className="divide-y divide-[#111528]/[0.08]">
                      {liveBookings.slice(0, 4).map((b) => (
                        <div
                          key={b.id}
                          className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="font-bold text-[#111528]">
                              <span dir="ltr" className="font-mono me-2">
                                {b.reference}
                              </span>
                              {b.vehicleName}
                            </p>
                            <p className="text-[11px] text-[#5A657D] mt-0.5">
                              {b.locationLabel} · {b.preferredSlot}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-[#19244B]">
                              {b.status === 'booked'
                                ? isAr
                                  ? 'محجوز'
                                  : 'Réservé'
                                : b.status === 'completed'
                                  ? isAr
                                    ? 'مكتمل'
                                    : 'Terminé'
                                  : b.status === 'cancelled'
                                    ? isAr
                                      ? 'ملغى'
                                      : 'Annulé'
                                    : b.status}
                            </span>
                            {b.status === 'booked' && (
                              <button
                                type="button"
                                onClick={() => void cancelOwnerScannerBooking(b.id)}
                                className="min-h-[44px] min-w-[44px] px-2.5 rounded-xl text-[#991B1B] hover:bg-[#FEF2F2] inline-flex items-center justify-center cursor-pointer"
                                aria-label={isAr ? 'إلغاء الموعد' : 'Annuler'}
                              >
                                <Trash2 className="w-4 h-4" aria-hidden="true" />
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          ) : (
            /* ================= VIEW B: DIGITAL DIAGNOSTIC REPORT ================= */
            <motion.div
              key="scanner-view-b"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="space-y-6"
            >
              {/* Report Switcher (Fault Report vs Zero-Fault Healthy Empty State vs Live Reports) */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  {SAMPLE_DIAGNOSTIC_REPORTS.map((rep) => (
                    <button
                      key={rep.id}
                      type="button"
                      onClick={() => {
                        setSelectedSampleId(rep.id);
                        setExpandedFaultCode(rep.faults[0]?.code || null);
                      }}
                      className={`min-h-[44px] px-4 py-2 rounded-xl border text-xs font-bold cursor-pointer transition-colors ${
                        selectedSampleId === rep.id
                          ? 'bg-[#111528] text-white border-[#111528]'
                          : 'bg-white text-[#111528] border-[#111528]/12 hover:bg-[#F5F6FA]'
                      }`}
                    >
                      <span dir="ltr" className="font-mono me-1.5">
                        {rep.reference}
                      </span>
                      <span>
                        {rep.vehicleName} ({rep.healthScore}/100)
                      </span>
                    </button>
                  ))}
                  {completedLiveReports.map((rep) => (
                    <button
                      key={rep.id}
                      type="button"
                      onClick={() => {
                        setSelectedSampleId(rep.id);
                        setExpandedFaultCode(rep.dtcCodes[0] || null);
                      }}
                      className={`min-h-[44px] px-4 py-2 rounded-xl border text-xs font-bold cursor-pointer transition-colors ${
                        selectedSampleId === rep.id
                          ? 'bg-[#111528] text-white border-[#111528]'
                          : 'bg-white text-[#111528] border-[#111528]/12 hover:bg-[#F5F6FA]'
                      }`}
                    >
                      <span dir="ltr" className="font-mono me-1.5">
                        {rep.reference}
                      </span>
                      <span>{rep.vehicleName}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Report Header + Animated Health Score Ring */}
              <div className="surface-hero rounded-3xl p-6 sm:p-7 text-white flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-white/75">
                    <span dir="ltr" className="font-mono font-bold text-[#F6A59E]">
                      {displayReport.reference}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{displayReport.scanDate}</span>
                  </div>
                  <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white">
                    {displayReport.vehicleName}
                  </h2>
                  <p className="text-xs sm:text-sm text-white/75">{displayReport.vehicleDetails}</p>
                </div>

                <HealthScoreRing score={displayReport.healthScore} isAr={isAr} />
              </div>

              {/* Scannable 4-System Health Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {systemCards.map(({ key, label, Icon }) => {
                  const status = displayReport.systemsStatus[key];
                  const meta = getSeverityMeta(status, isAr);
                  return (
                    <div
                      key={key}
                      className="surface-card rounded-2xl p-4 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-11 h-11 rounded-xl bg-[#F5F6FA] border border-[#111528]/10 flex items-center justify-center shrink-0 text-[#111528]">
                          <Icon className="w-5 h-5" aria-hidden="true" />
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#111528] truncate">{label}</p>
                          <p
                            className={`inline-flex items-center gap-1 mt-1 text-xs font-bold ${meta.textClass}`}
                          >
                            <meta.Icon
                              className="w-3.5 h-3.5 shrink-0"
                              style={{ color: meta.accentHex }}
                              aria-hidden="true"
                            />
                            <span>{meta.label}</span>
                          </p>
                        </div>
                      </div>
                      <span
                        aria-hidden="true"
                        className="w-2.5 h-8 rounded-full shrink-0"
                        style={{ backgroundColor: meta.accentHex }}
                      />
                    </div>
                  );
                })}
              </div>

              {/* Accordion List of DTC Fault Codes OR Reassuring Empty State */}
              <div className="surface-card rounded-3xl p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                  <div>
                    <h3 className="font-display text-lg font-extrabold text-[#111528]">
                      {isAr ? 'تفاصيل أكواد الأعطال (DTC)' : 'Détail des codes défauts (DTC)'}
                    </h3>
                    <p className="text-xs text-[#5A657D] mt-0.5">
                      {isAr
                        ? 'اضغط على أي كود لعرض الشرح المبسط، الأسباب، والقطع المتوافقة.'
                        : 'Appuyez sur un code pour afficher l’explication simple, les causes et les pièces.'}
                    </p>
                  </div>
                  <span className="font-mono text-xs font-bold text-[#111528] tabular-num" dir="ltr">
                    {displayReport.faults.length} DTC
                  </span>
                </div>

                {displayReport.faults.length === 0 ? (
                  <div className="rounded-2xl bg-[#ECFDF5] border border-[#10B981]/30 p-6 sm:p-8 text-center">
                    <div className="w-14 h-14 rounded-2xl bg-[#10B981] text-white flex items-center justify-center mx-auto">
                      <ShieldCheck className="w-7 h-7" aria-hidden="true" />
                    </div>
                    <h4 className="font-display text-lg font-extrabold text-[#065F46] mt-4">
                      {isAr
                        ? 'سيارتك سليمة — لا توجد أكواد أعطال مسجلة'
                        : 'Votre véhicule est sain — aucun code défaut enregistré'}
                    </h4>
                    <p className="text-xs sm:text-sm text-[#047857] mt-1.5 max-w-md mx-auto leading-relaxed">
                      {isAr
                        ? 'جميع الأنظمة الأربعة (المحرك، ABS، الكهرباء، والوسائد) تعمل بشكل طبيعي دون أي أخطاء في ذاكرة الكمبيوتر.'
                        : 'Les quatre systèmes contrôlés (Moteur, ABS, Électricité et Airbags) fonctionnent normalement sans erreur mémoire.'}
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-[#111528]/[0.08]">
                    {displayReport.faults.map((fault) => {
                      const isOpen = expandedFaultCode === fault.code;
                      const meta = getSeverityMeta(fault.severity, isAr);
                      return (
                        <div key={fault.code} className="py-2">
                          <button
                            type="button"
                            aria-expanded={isOpen}
                            onClick={() =>
                              setExpandedFaultCode((curr) =>
                                curr === fault.code ? null : fault.code
                              )
                            }
                            className="w-full min-h-[56px] py-3 px-2 rounded-2xl hover:bg-[#F5F6FA] transition-colors flex items-center justify-between gap-3 text-start cursor-pointer"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <span
                                dir="ltr"
                                className="font-mono text-sm font-extrabold text-[#111528] px-2.5 py-1 rounded-lg bg-[#F5F6FA] border border-[#111528]/12 shrink-0"
                              >
                                {fault.code}
                              </span>
                              <div className="min-w-0">
                                <p className="text-sm font-bold text-[#111528] truncate">
                                  {fault.title[lang]}
                                </p>
                                <p
                                  className={`inline-flex items-center gap-1 text-xs font-bold mt-0.5 ${meta.textClass}`}
                                >
                                  <meta.Icon
                                    className="w-3.5 h-3.5 shrink-0"
                                    style={{ color: meta.accentHex }}
                                    aria-hidden="true"
                                  />
                                  <span>{meta.label}</span>
                                  <span className="text-[#5A657D] font-normal mx-1">·</span>
                                  <span className="text-[#5A657D] font-medium">
                                    {fault.urgency[lang]}
                                  </span>
                                </p>
                              </div>
                            </div>
                            <ChevronDown
                              className={`w-5 h-5 text-[#5A657D] shrink-0 transition-transform duration-200 ${
                                isOpen ? 'rotate-180' : ''
                              }`}
                              aria-hidden="true"
                            />
                          </button>

                          <AnimatePresence initial={false}>
                            {isOpen && (
                              <motion.div
                                initial={{ opacity: 0, height: 0 }}
                                animate={{ opacity: 1, height: 'auto' }}
                                exit={{ opacity: 0, height: 0 }}
                                transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                                className="overflow-hidden"
                              >
                                <div className="px-3 pb-4 pt-2 space-y-3 text-xs sm:text-sm text-[#334155]">
                                  <p className="leading-relaxed">{fault.explanation[lang]}</p>

                                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                    <div className="rounded-2xl bg-[#F5F6FA] p-3.5 border border-[#111528]/8">
                                      <p className="text-xs font-bold text-[#111528] mb-1.5">
                                        {isAr ? 'الأسباب المحتملة:' : 'Causes probables :'}
                                      </p>
                                      <ul className="space-y-1 text-xs text-[#475569] list-disc list-inside">
                                        {fault.likelyCauses[lang].map((c, idx) => (
                                          <li key={idx}>{c}</li>
                                        ))}
                                      </ul>
                                    </div>

                                    <div
                                      className={`rounded-2xl p-3.5 border ${
                                        fault.canDriveSafely.safe
                                          ? 'bg-[#ECFDF5] border-[#10B981]/30 text-[#065F46]'
                                          : 'bg-[#FEF2F2] border-[#EF4444]/35 text-[#991B1B]'
                                      }`}
                                    >
                                      <p className="text-xs font-bold flex items-center gap-1.5">
                                        {fault.canDriveSafely.safe ? (
                                          <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                                        ) : (
                                          <ShieldAlert className="w-4 h-4 shrink-0" aria-hidden="true" />
                                        )}
                                        <span>
                                          {isAr ? 'توصية القيادة والأمان' : 'Sécurité de conduite'}
                                        </span>
                                      </p>
                                      <p className="text-xs mt-1 leading-relaxed">
                                        {fault.canDriveSafely.note[lang]}
                                      </p>
                                    </div>
                                  </div>

                                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
                                    <div className="text-xs">
                                      <span className="text-[#5A657D]">
                                        {isAr ? 'القطعة المطابقة:' : 'Pièce associée :'}
                                      </span>{' '}
                                      <span className="font-bold text-[#111528]">
                                        {fault.matchingPartLabel[lang]}
                                      </span>{' '}
                                      <span
                                        dir="ltr"
                                        className="font-mono font-bold text-[#C83E35] tabular-num"
                                      >
                                        ({formatDzd(fault.estimatedPartDzd, lang)})
                                      </span>
                                    </div>
                                    <button
                                      type="button"
                                      onClick={onOpenPartsQuote}
                                      className="min-h-[44px] px-4 py-2 rounded-xl bg-[#111528] hover:bg-[#19244B] text-white text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer shrink-0"
                                    >
                                      <Wrench className="w-3.5 h-3.5 text-[#F6A59E]" aria-hidden="true" />
                                      <span>
                                        {isAr ? 'عرض القطع المطابقة' : 'Voir les pièces compatibles'}
                                      </span>
                                    </button>
                                  </div>
                                </div>
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Report Action Bar */}
                <div className="mt-6 pt-5 border-t border-[#111528]/[0.08] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={shareReportViaWhatsapp}
                    className="min-h-[48px] px-5 py-3 rounded-xl border border-[#111528]/15 bg-[#F5F6FA] hover:bg-[#EBEEF5] text-[#111528] text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Share2 className="w-4 h-4 text-[#0F8A5F]" aria-hidden="true" />
                    <span>
                      {isAr
                        ? 'مشاركة التقرير عبر WhatsApp'
                        : 'Partager le rapport sur WhatsApp'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={onOpenPartsQuote}
                    className="btn-coral-glow min-h-[48px] px-6 py-3 rounded-xl text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <ShoppingBag className="w-4 h-4" aria-hidden="true" />
                    <span>
                      {isAr
                        ? 'اطلب القطع المطلوبة (OEM / بديل / مستعمل)'
                        : 'Commander les pièces requises (OEM / Adaptable / Occasion)'}
                    </span>
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </section>
  );
}
