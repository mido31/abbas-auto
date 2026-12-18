import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Search,
  Truck,
  Wrench,
  Building2,
  Package,
  MapPin,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Banknote,
  ShieldCheck,
  Navigation,
  Loader2,
  AlertCircle,
  ExternalLink,
  RefreshCw,
  Upload,
  Phone,
  LogIn,
  ScanLine,
} from 'lucide-react';
import {
  IMAGES,
  SEARCH_CATALOG,
  VEHICLES,
  WILAYA_POINTS,
  formatDzd,
  type Lang,
} from '../data/abbasAutoData';
import {
  createChargilyCheckout,
  getChargilyCheckoutStatus,
  getChargilyConfig,
  uploadPhoto,
  type ChargilyCheckoutRecord,
  type ChargilyConfigInfo,
  type ServiceRequest,
} from '../services/apiService';
import {
  createFirestoreRequest,
  saveFirestorePaymentLog,
} from '../services/firestoreService';
import { useAuth } from '../context/AuthContext';
import { compressImageFileToDataUrl } from '../utils/imageUpload';
import { PickupPinMap, type MapLatLng } from './LiveGoogleMap';
import { PhoneFrame } from './PhoneFrame';
import { ResilientImage } from './ResilientImage';

interface MobileHomeAndRequestProps {
  lang: Lang;
  onJumpToTracking: () => void;
  onOpenGarage?: () => void;
  onOpenScanner?: () => void;
}

type ServiceType = 'towing' | 'mobile' | 'garage' | 'parts';
type FlatbedType = 'hydraulic' | 'standard';
type PaymentMethod = 'cod' | 'edahabia' | 'cib';

export function MobileHomeAndRequest({
  lang,
  onJumpToTracking,
  onOpenGarage,
  onOpenScanner,
}: MobileHomeAndRequestProps) {
  const isAr = lang === 'ar';

  // Screen 01: Home & Quick Search state
  const [searchMode, setSearchMode] = useState<'part' | 'symptom' | 'vin'>('part');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedQuickResult, setSelectedQuickResult] = useState<string | null>(null);

  // Screen 02: 4-Step Service Request state
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [serviceType, setServiceType] = useState<ServiceType>('towing');
  const [vehicleId, setVehicleId] = useState<string>(VEHICLES[0].id);
  const [flatbedType, setFlatbedType] = useState<FlatbedType>('hydraulic');
  const [wilayaId, setWilayaId] = useState<string>(WILAYA_POINTS[0].id);
  const [uploadedPhotos, setUploadedPhotos] = useState<Record<string, string>>({});
  const [uploadingAngle, setUploadingAngle] = useState<string | null>(null);
  const [photoUploadError, setPhotoUploadError] = useState<string | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const pendingAngleRef = useRef<string | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('edahabia');
  const [customerPhone, setCustomerPhone] = useState<string>(() => {
    try {
      return localStorage.getItem('abbas_customer_phone') || '';
    } catch {
      return '';
    }
  });
  const [orderConfirmed, setOrderConfirmed] = useState(false);
  const [submittingOrder, setSubmittingOrder] = useState(false);
  const [orderError, setOrderError] = useState<string | null>(null);
  const { user, signingIn, signInWithGoogle } = useAuth();
  const [customPickupPos, setCustomPickupPos] = useState<MapLatLng | null>(null);
  const [savedOrder, setSavedOrder] = useState<ServiceRequest | null>(null);
  const [chargilyConfig, setChargilyConfig] = useState<ChargilyConfigInfo | null>(null);
  const [chargilyCheckout, setChargilyCheckout] = useState<ChargilyCheckoutRecord | null>(null);
  const [chargilyNotice, setChargilyNotice] = useState<string | null>(null);
  const [checkingPayment, setCheckingPayment] = useState(false);

  const normalizeDzPhone = (raw: string): string | null => {
    const cleaned = raw.replace(/[\s\-().]/g, '');
    if (!cleaned) return '';
    let norm = cleaned;
    if (norm.startsWith('00213')) {
      norm = `+213${norm.slice(5)}`;
    } else if (/^213[567]\d{8}$/.test(norm)) {
      norm = `+${norm}`;
    } else if (/^0[567]\d{8}$/.test(norm)) {
      norm = `+213${norm.slice(1)}`;
    }
    return /^\+213[567]\d{8}$/.test(norm) ? norm : null;
  };

  const triggerAngleUpload = (angleId: string) => {
    pendingAngleRef.current = angleId;
    setPhotoUploadError(null);
    photoInputRef.current?.click();
  };

  const handleConditionPhotoChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const angleId = pendingAngleRef.current;
    e.target.value = '';
    if (!file || !angleId) return;

    setUploadingAngle(angleId);
    setPhotoUploadError(null);
    try {
      const compressedDataUrl = await compressImageFileToDataUrl(file);
      const uploaded = await uploadPhoto(compressedDataUrl);
      setUploadedPhotos((prev) => ({ ...prev, [angleId]: uploaded.url }));
    } catch (err) {
      setPhotoUploadError(
        err instanceof Error
          ? err.message
          : isAr
            ? 'تعذر رفع الصورة، حاول مجدداً.'
            : 'Échec de l’envoi de la photo, réessayez.'
      );
    } finally {
      setUploadingAngle(null);
    }
  };

  useEffect(() => {
    void getChargilyConfig()
      .then((cfg) => setChargilyConfig(cfg))
      .catch(() => setChargilyConfig({ configured: false, mode: 'test' }));
  }, []);

  const selectedVehicle = VEHICLES.find((v) => v.id === vehicleId) || VEHICLES[0];
  const selectedPoint = WILAYA_POINTS.find((w) => w.id === wilayaId) || WILAYA_POINTS[0];
  const activePickupPos: MapLatLng = customPickupPos || {
    lat: selectedPoint.lat,
    lng: selectedPoint.lng,
  };

  const hydraulicFee = serviceType === 'towing' && flatbedType === 'hydraulic' ? 900 : 0;
  const serviceBaseFee =
    serviceType === 'towing'
      ? selectedPoint.baseTowingDzd
      : serviceType === 'mobile'
        ? 2500
        : serviceType === 'garage'
          ? 1800
          : 1200;
  const totalDzd = serviceBaseFee + hydraulicFee;

  const filteredCatalog = SEARCH_CATALOG.filter((item) => {
    const modeMatch = searchQuery.trim() ? true : item.type === searchMode;
    if (!searchQuery.trim()) return modeMatch;
    const q = searchQuery.toLowerCase();
    return (
      item.title.ar.toLowerCase().includes(q) ||
      item.title.fr.toLowerCase().includes(q) ||
      item.code.toLowerCase().includes(q)
    );
  });

  const quickActions: Array<{
    id: ServiceType;
    icon: typeof Truck;
    title: string;
    subtitle: string;
  }> = [
    {
      id: 'towing',
      icon: Truck,
      title: isAr ? 'سطحة وإنقاذ' : 'Dépannage / Plateau',
      subtitle: isAr ? 'عادية أو هيدروليكية' : 'Standard ou hydraulique',
    },
    {
      id: 'mobile',
      icon: Wrench,
      title: isAr ? 'ميكانيكي متنقل' : 'Mécanicien mobile',
      subtitle: isAr ? 'بطارية، فحص، إصلاح فوري' : 'Batterie, diag sur place',
    },
    {
      id: 'garage',
      icon: Building2,
      title: isAr ? 'صيانة في الورشة' : 'Entretien atelier',
      subtitle: isAr ? 'تقرير فحص رقمي موثّق' : 'Devis digital vérifié',
    },
    {
      id: 'parts',
      icon: Package,
      title: isAr ? 'قطع الغيار' : 'Pièces détachées',
      subtitle: isAr ? 'أصلي، درجة أولى، مستعمل' : 'Origine, 1er choix, Casse',
    },
  ];

  const photoAngles = [
    { id: 'front', label: isAr ? 'الواجهة الأمامية' : 'Face avant' },
    { id: 'rear', label: isAr ? 'الواجهة الخلفية' : 'Face arrière' },
    { id: 'right', label: isAr ? 'الجانب الأيمن' : 'Côté droit' },
    { id: 'left', label: isAr ? 'الجانب الأيسر' : 'Côté gauche' },
  ];

  const capturedCount = Object.keys(uploadedPhotos).length;
  const ForwardChevron = isAr ? ChevronLeft : ChevronRight;
  const BackChevron = isAr ? ChevronRight : ChevronLeft;

  const launchServiceInRequest = (type: ServiceType) => {
    setServiceType(type);
    setOrderConfirmed(false);
    setStep(2);
  };

  return (
    <section id="app-screens" className="py-12 md:py-16">
      <div className="max-w-[1200px] mx-auto px-5 sm:px-6">
        {/* Clean Editorial Section Header */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.12 }}
          transition={{ duration: 0.36, ease: [0.16, 1, 0.3, 1] }}
          className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-9"
        >
          <div>
            <p className="text-xs font-semibold text-[#E85A50] tracking-[0.04em]">
              {isAr ? '01. الحجز والبحث السريع' : '01. Commande & Recherche rapide'}
            </p>
            <h2 className="font-display text-2xl md:text-3xl font-extrabold text-[#111528] mt-1">
              {isAr
                ? 'اطلب سطحة، ميكانيكي متنقل، أو قطع غيار'
                : 'Commander un plateau, mécanicien mobile ou pièces'}
            </h2>
            <p className="text-sm text-[#5A657D] mt-1.5 max-w-2xl leading-relaxed">
              {isAr
                ? 'ابحث بالقطعة أو رقم الشاصي، وحدّد موقعك على الخريطة بسومة واضحة بالدينار الجزائري.'
                : 'Recherchez une pièce par nom ou VIN, puis confirmez votre prise en charge avec tarif affiché en DA.'}
            </p>
          </div>
          <span className="text-xs font-medium text-[#5A657D] whitespace-nowrap shrink-0">
            {isAr ? 'تغطية 58 ولاية · تسعيرة مسبقة' : '58 wilayas · Tarif fixe affiché'}
          </span>
        </motion.div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-stretch">
          {/* ================= LEFT COLUMN: HOME & QUICK SEARCH ================= */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.08 }}
            transition={{ duration: 0.38, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-5 w-full"
          >
          <PhoneFrame
            screenTitle={isAr ? 'البحث السريع والخدمات' : 'Recherche & Services'}
            lang={lang}
            darkStatus={true}
          >
            {/* Dark Navy Top Header inside Panel */}
            <div className="surface-hero text-white px-5 pt-4 pb-6">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <p className="text-[11px] text-white/75">
                    {isAr ? 'مرحبا بك في عباس أوطو' : 'Bienvenue sur ABBAS AUTO'}
                  </p>
                  <p className="text-sm font-bold flex items-center gap-1 mt-0.5">
                    <MapPin className="w-3.5 h-3.5 text-[#E85A50]" aria-hidden="true" />
                    {isAr ? 'وهران - بئر الجير (31)' : 'Oran - Bir El Djir (31)'}
                  </p>
                </div>
                <div className="text-end">
                  <p className="text-[10px] text-white/60">{isAr ? 'السيارة النشطة' : 'Véhicule actif'}</p>
                  <p className="text-xs font-semibold text-white">Symbol 2019 · GPL</p>
                </div>
              </div>

              {/* Active Order Status Banner */}
              <button
                type="button"
                onClick={onJumpToTracking}
                className="w-full text-start rounded-xl bg-[#192A57] border border-white/15 p-3 hover:border-[#E85A50]/80 transition-colors cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-[#F4A09A]">
                    {isAr ? 'السطحة راهي في الطريق ليك' : 'Le plateau est en route vers vous'}
                  </span>
                  <span className="font-mono text-[11px] text-white font-semibold tabular-num">
                    {isAr ? '11 د' : '11 min'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 mt-1">
                  <p className="text-xs font-medium text-white truncate">
                    {isAr ? 'أحمد بن علي · وهران - بئر الجير ← ورشة عباس أوطو' : 'Ahmed Benali · Oran - Bir El Djir'}
                  </p>
                  <Navigation className="w-3.5 h-3.5 text-[#E85A50] shrink-0" aria-hidden="true" />
                </div>
              </button>
            </div>

            {/* Search Card Overlapping Seamlessly */}
            <div className="px-4 -mt-3">
              <div className="rounded-2xl bg-white border border-[#E2E7F0] p-3.5 shadow-sm">
                <label htmlFor="abbasauto-quick-search" className="sr-only">
                  {isAr ? 'ابحث عن قطعة أو عطل أو رقم الشاصي' : 'Rechercher pièce, symptôme ou VIN'}
                </label>
                <div className="relative flex items-center">
                  <Search
                    className={`w-4 h-4 text-[#5A657D] absolute ${isAr ? 'right-3' : 'left-3'}`}
                    aria-hidden="true"
                  />
                  <input
                    id="abbasauto-quick-search"
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={
                      searchMode === 'part'
                        ? isAr
                          ? 'مثال: بلاكيت فران، طقم لاشان...'
                          : 'Ex : plaquettes, kit distribution...'
                        : searchMode === 'symptom'
                          ? isAr
                            ? 'مثال: سخونة المحرك، البطارية...'
                            : 'Ex : surchauffe, batterie...'
                          : 'VF1L8SR0H62849103'
                    }
                    className={`w-full h-11 rounded-xl bg-[#F7F8FA] border border-[#E2E7F0] text-xs text-[#14182B] placeholder:text-[#7A8499] focus:outline-none focus:border-[#192A57] ${
                      isAr ? 'pr-9 pl-3' : 'pl-9 pr-3'
                    }`}
                  />
                </div>

                {/* Search Mode Segmented Buttons with Smooth layoutId Pill */}
                <div className="grid grid-cols-3 gap-1 mt-2.5 p-1 bg-[#F5F6FA] rounded-xl">
                  {(
                    [
                      { id: 'part', label: isAr ? 'اسم القطعة' : 'Pièce' },
                      { id: 'symptom', label: isAr ? 'العطل / العرض' : 'Symptôme' },
                      { id: 'vin', label: isAr ? 'رقم الشاصي' : 'N° VIN' },
                    ] as const
                  ).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        setSearchMode(m.id);
                        setSearchQuery('');
                      }}
                      className={`relative py-2 text-[11px] font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                        searchMode === m.id
                          ? 'text-white'
                          : 'text-[#5A657D] hover:text-[#111528]'
                      }`}
                    >
                      {searchMode === m.id && (
                        <motion.span
                          layoutId="searchModeActivePill"
                          transition={{ type: 'spring', stiffness: 440, damping: 34 }}
                          className="absolute inset-0 rounded-lg bg-[#111528]"
                        />
                      )}
                      <span className="relative z-10">{m.label}</span>
                    </button>
                  ))}
                </div>

                {/* Live Search Matches */}
                <div className="mt-3 divide-y divide-[#EEF1F6]">
                  {filteredCatalog.slice(0, 2).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setSelectedQuickResult(item.id);
                        launchServiceInRequest(item.type === 'symptom' ? 'mobile' : 'parts');
                      }}
                      className="w-full py-2.5 flex items-center justify-between gap-2 text-start hover:bg-[#FAFBFD] transition-colors cursor-pointer"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#14182B] truncate">
                          {item.title[lang]}
                        </p>
                        <p className="text-[11px] text-[#5A657D] truncate mt-0.5">
                          {item.subtitle[lang]}
                        </p>
                      </div>
                      <div className="text-end shrink-0">
                        <p className="text-xs font-bold text-[#192A57] font-mono tabular-num">
                          {formatDzd(item.priceDzd, lang)}
                        </p>
                        <p className="text-[10px] text-[#0F8A5F] font-medium">
                          {selectedQuickResult === item.id
                            ? isAr
                              ? 'تم التحديد'
                              : 'Sélectionné'
                            : isAr
                              ? 'اطلب الآن'
                              : 'Choisir'}
                        </p>
                      </div>
                    </button>
                  ))}
                  {filteredCatalog.length === 0 && (
                    <p className="py-3 text-center text-xs text-[#5A657D]">
                      {isAr ? 'لا توجد نتائج مطابقة — جرّب رقم الشاصي' : 'Aucun résultat — essayez le N° VIN'}
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* Quick Service Grid */}
            <div className="px-4 mt-4 pb-5">
              <div className="flex items-center justify-between mb-2.5">
                <h4 className="text-xs font-bold text-[#14182B]">
                  {isAr ? 'الخدمات السريعة' : 'Services rapides'}
                </h4>
                <span className="text-[11px] text-[#5A657D]">
                  {isAr ? 'اضغط لبدء الطلب' : 'Tapez pour commander'}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                {quickActions.map((action) => {
                  const Icon = action.icon;
                  const isUrgent = action.id === 'towing';
                  return (
                    <motion.button
                      key={action.id}
                      type="button"
                      whileHover={{ y: -4 }}
                      whileTap={{ scale: 0.97 }}
                      transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                      onClick={() => launchServiceInRequest(action.id)}
                      className={`rounded-2xl p-3.5 text-start border cursor-pointer min-h-[100px] flex flex-col justify-between ${
                        isUrgent
                          ? 'btn-coral-glow text-white border-[#E85A50]'
                          : 'bg-white text-[#111528] border-[#111528]/[0.08] hover:border-[#19244B]/40 hover:shadow-[0_14px_30px_-16px_rgba(17,21,40,0.18)]'
                      }`}
                    >
                      <Icon
                        className={`w-5 h-5 ${isUrgent ? 'text-white' : 'text-[#19244B]'}`}
                        aria-hidden="true"
                      />
                      <div className="mt-2.5">
                        <p className="font-display text-xs font-bold leading-snug">{action.title}</p>
                        <p
                          className={`text-[10px] mt-0.5 leading-snug ${
                            isUrgent ? 'text-white/85' : 'text-[#5A657D]'
                          }`}
                        >
                          {action.subtitle}
                        </p>
                      </div>
                    </motion.button>
                  );
                })}
              </div>

              {/* Dedicated OBD2 Scanner Entry Card */}
              <motion.button
                type="button"
                whileHover={{ y: -3 }}
                whileTap={{ scale: 0.98 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                onClick={() => onOpenScanner?.()}
                className="mt-3 w-full rounded-2xl bg-[#111528] text-white border border-[#111528] p-3.5 text-start flex items-center justify-between gap-3 cursor-pointer hover:bg-[#19244B] min-h-[64px]"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-10 h-10 rounded-xl bg-[#E85A50] text-white flex items-center justify-center shrink-0">
                    <ScanLine className="w-5 h-5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="font-display text-xs font-bold text-white">
                      {isAr ? 'فحص Scanner · تشخيص OBD2' : 'Scanner OBD2 · Diagnostic IA'}
                    </p>
                    <p className="text-[11px] text-white/75 truncate mt-0.5">
                      {isAr
                        ? 'فسّر أكواد الأعطال أو احجز فحص ما قبل الشراء'
                        : 'Décodez un code DTC ou réservez avant achat'}
                    </p>
                  </div>
                </div>
                <ForwardChevron className="w-4 h-4 text-[#F6A59E] shrink-0" aria-hidden="true" />
              </motion.button>

              {/* Interactive Spare Parts Visual Highlight */}
              <motion.button
                type="button"
                whileHover={{ y: -3 }}
                whileTap={{ scale: 0.98 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                onClick={() => launchServiceInRequest('parts')}
                className="mt-4 w-full rounded-2xl bg-white border border-[#111528]/[0.08] overflow-hidden flex items-center gap-3.5 p-3 text-start cursor-pointer hover:border-[#19244B]/35 hover:shadow-[0_14px_30px_-16px_rgba(17,21,40,0.16)]"
              >
                <div className="w-16 h-16 rounded-xl overflow-hidden shrink-0 bg-[#111528]">
                  <ResilientImage
                    src={IMAGES.sparePartsKit}
                    alt={
                      isAr
                        ? 'باقة الصيانة الدورية وقطع الغيار الأصلية من عباس أوطو تشمل قرص المكابح والزيت والفلتر'
                        : 'Kit de pièces détachées OEM ABBAS AUTO : disque de frein, plaquettes, filtre et huile 5W40'
                    }
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-display text-xs font-bold text-[#111528]">
                    {isAr ? 'باقة الصيانة الدورية 60,000 كم' : 'Pack révision 60 000 km'}
                  </p>
                  <p className="text-[11px] text-[#5A657D] mt-0.5">
                    {isAr ? 'زيت 5W40 + 3 فلاتر + فحص 24 نقطة' : 'Huile 5W40 + 3 filtres + 24 points'}
                  </p>
                  <p className="text-xs font-bold text-[#E85A50] font-mono tabular-num mt-1">
                    {formatDzd(7600, lang)}
                  </p>
                </div>
                <ForwardChevron className="w-4 h-4 text-[#5A657D] shrink-0" aria-hidden="true" />
              </motion.button>
            </div>
          </PhoneFrame>
          </motion.div>

          {/* ================= RIGHT COLUMN: 4-STEP SERVICE REQUEST ================= */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.08 }}
            transition={{ duration: 0.38, delay: 0.06, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-7 w-full"
          >
          <PhoneFrame
            screenTitle={isAr ? 'طلب الخدمة (4 خطوات)' : 'Demande de Service (4 Étapes)'}
            lang={lang}
            darkStatus={true}
            bottomBar={
              !orderConfirmed ? (
                <div className="p-3 bg-white border-t border-[#E2E7F0] flex items-center gap-2">
                  {step > 1 && (
                    <button
                      type="button"
                      onClick={() => setStep((s) => (s > 1 ? ((s - 1) as 1 | 2 | 3 | 4) : s))}
                      className="h-11 px-3.5 rounded-xl border border-[#D8DFE9] text-[#14182B] text-xs font-semibold hover:bg-[#F7F8FA] transition-colors inline-flex items-center gap-1 cursor-pointer shrink-0"
                    >
                      <BackChevron className="w-4 h-4" aria-hidden="true" />
                      {isAr ? 'السابق' : 'Retour'}
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={submittingOrder || (step === 4 && !user && signingIn)}
                    onClick={async () => {
                      if (step < 4) {
                        setOrderError(null);
                        setStep((s) => (s + 1) as 1 | 2 | 3 | 4);
                        return;
                      }
                      if (!user) {
                        setOrderError(null);
                        await signInWithGoogle();
                        return;
                      }
                      const normalizedPhone = normalizeDzPhone(customerPhone);
                      if (normalizedPhone === null) {
                        setOrderError(
                          isAr
                            ? 'رقم الهاتف الجزائري غير صالح — استعمل صيغة 05/06/07XXXXXXXX أو +213.'
                            : 'Numéro algérien invalide — format 05/06/07XXXXXXXX ou +213.'
                        );
                        return;
                      }
                      if (!normalizedPhone) {
                        setOrderError(
                          isAr
                            ? 'أدخل رقم هاتفك (+213) ليتواصل معك السائق ويرسل تنبيهات واتساب / SMS.'
                            : 'Saisissez votre numéro (+213) pour recevoir les alertes WhatsApp / SMS du chauffeur.'
                        );
                        return;
                      }
                      try {
                        localStorage.setItem('abbas_customer_phone', normalizedPhone);
                      } catch {
                        // Ignore storage restrictions
                      }

                      const attachedPhotos = ['front', 'rear', 'right', 'left']
                        .map((k) => uploadedPhotos[k])
                        .filter((url): url is string => Boolean(url));

                      setSubmittingOrder(true);
                      setOrderError(null);
                      setChargilyCheckout(null);
                      setChargilyNotice(null);
                      try {
                        const createdFs = await createFirestoreRequest({
                          ownerId: user.uid,
                          ownerName: user.displayName || 'ABBAS AUTO Client',
                          serviceType,
                          vehicleId: selectedVehicle.id,
                          vehicleName: selectedVehicle.name,
                          flatbedType,
                          wilayaCode: selectedPoint.code,
                          locationLabel: selectedPoint.commune[lang],
                          pickupLat: activePickupPos.lat,
                          pickupLng: activePickupPos.lng,
                          dropoffLat: selectedPoint.workshopLat,
                          dropoffLng: selectedPoint.workshopLng,
                          paymentMethod,
                          totalDzd,
                          customerPhone: normalizedPhone,
                          conditionPhotos: attachedPhotos,
                        });
                        const createdOrder: ServiceRequest = {
                          id: createdFs.id,
                          reference: createdFs.reference,
                          serviceType,
                          vehicleId: selectedVehicle.id,
                          vehicleName: selectedVehicle.name,
                          flatbedType,
                          wilayaId: selectedPoint.id,
                          locationLabel: selectedPoint.commune[lang],
                          paymentMethod,
                          totalDzd,
                          status: 'searching',
                          createdAt: new Date().toISOString(),
                        };

                        setSavedOrder(createdOrder);

                        // Launch real Chargily Pay V2 checkout session for Edahabia / CIB
                        if (paymentMethod === 'edahabia' || paymentMethod === 'cib') {
                          try {
                            const session = await createChargilyCheckout({
                              orderId: createdOrder.id,
                              orderReference: createdOrder.reference,
                              amountDzd: totalDzd,
                              paymentMethod,
                              description: `ABBAS AUTO ${createdOrder.reference} · ${selectedVehicle.name}`,
                              locale: lang,
                            });
                            setChargilyCheckout(session);
                            try {
                              sessionStorage.setItem('abbas_last_checkout_id', session.checkoutId);
                            } catch {
                              // Ignore storage restrictions
                            }
                            void saveFirestorePaymentLog(user.uid, session).catch(() => {});
                          } catch (payErr) {
                            setChargilyNotice(
                              payErr instanceof Error
                                ? payErr.message
                                : isAr
                                  ? 'تعذر إنشاء جلسة Chargily Pay حالياً.'
                                  : 'Impossible de créer la session Chargily Pay pour le moment.'
                            );
                          }
                        }

                        setOrderConfirmed(true);
                      } catch (err) {
                        setOrderError(
                          err instanceof Error
                            ? err.message
                            : isAr
                              ? 'تعذر حفظ الطلب حالياً، حاول مجدداً.'
                              : 'Impossible d’enregistrer la demande, réessayez.'
                        );
                      } finally {
                        setSubmittingOrder(false);
                      }
                    }}
                    className="btn-coral-glow flex-1 h-11 rounded-xl disabled:opacity-60 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    {submittingOrder ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                        <span>{isAr ? 'جاري إرسال الطلب...' : 'Envoi en cours...'}</span>
                      </>
                    ) : step < 4 ? (
                      <>
                        <span>{isAr ? 'المتابعة للخطوة التالية' : 'Continuer'}</span>
                        <ForwardChevron className="w-4 h-4" aria-hidden="true" />
                      </>
                    ) : !user ? (
                      <>
                        {signingIn ? (
                          <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                        ) : (
                          <LogIn className="w-4 h-4" aria-hidden="true" />
                        )}
                        <span>
                          {signingIn
                            ? isAr
                              ? 'جاري تسجيل الدخول...'
                              : 'Connexion...'
                            : isAr
                              ? 'سجّل الدخول بـ Google لتأكيد الطلب'
                              : 'Connexion Google pour confirmer'}
                        </span>
                      </>
                    ) : (
                      <span>
                        {paymentMethod === 'cod'
                          ? isAr
                            ? `تأكيد الطلب · ${formatDzd(totalDzd, lang)}`
                            : `Confirmer · ${formatDzd(totalDzd, lang)}`
                          : isAr
                            ? `الدفع عبر Chargily · ${formatDzd(totalDzd, lang)}`
                            : `Payer via Chargily · ${formatDzd(totalDzd, lang)}`}
                      </span>
                    )}
                  </button>
                </div>
              ) : (
                <div className="p-3 bg-white border-t border-[#E2E7F0]">
                  <button
                    type="button"
                    onClick={() => {
                      setOrderConfirmed(false);
                      setSavedOrder(null);
                      setChargilyCheckout(null);
                      setChargilyNotice(null);
                      setOrderError(null);
                      setStep(1);
                    }}
                    className="w-full h-11 rounded-xl bg-[#111528] hover:bg-[#19244B] text-white text-xs font-bold transition-colors cursor-pointer"
                  >
                    {isAr ? 'إنشاء طلب خدمة جديد' : 'Nouvelle demande de service'}
                  </button>
                </div>
              )
            }
          >
            {/* Dark Navy Stepper Header */}
            <div className="surface-hero text-white px-5 pt-4 pb-5">
              <div className="flex items-center justify-between mb-3.5">
                <h4 className="font-display text-sm font-bold">
                  {isAr ? 'طلب خدمة جديد' : 'Nouvelle demande'}
                </h4>
                <span className="font-mono text-xs text-[#F4A09A] tabular-num">
                  {orderConfirmed
                    ? isAr
                      ? 'مؤكّد'
                      : 'Confirmé'
                    : `${step} / 4`}
                </span>
              </div>

              {/* 4-Step Progress Bar (Interactive Step Jump) */}
              <div className="grid grid-cols-4 gap-1.5">
                {([1, 2, 3, 4] as const).map((s) => {
                  const active = !orderConfirmed && step === s;
                  const done = orderConfirmed || step > s;
                  return (
                    <button
                      key={s}
                      type="button"
                      onClick={() => {
                        setOrderConfirmed(false);
                        setStep(s);
                      }}
                      className="text-start cursor-pointer group"
                    >
                      <div
                        className={`h-1.5 rounded-full transition-colors ${
                          active
                            ? 'bg-[#E85A50]'
                            : done
                              ? 'bg-[#0F8A5F]'
                              : 'bg-white/20 group-hover:bg-white/35'
                        }`}
                      />
                      <span
                        className={`block text-[10px] mt-1.5 truncate ${
                          active ? 'text-white font-semibold' : 'text-white/60'
                        }`}
                      >
                        {s === 1
                          ? isAr
                            ? 'الخدمة'
                            : 'Service'
                          : s === 2
                            ? isAr
                              ? 'السيارة والموقع'
                              : 'Lieu'
                            : s === 3
                              ? isAr
                                ? 'الصور'
                                : 'Photos'
                              : isAr
                                ? 'الدفع'
                                : 'Paiement'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Step Body Content with 60fps AnimatePresence Transitions */}
            <div className="p-4 space-y-3.5">
              {orderError && (
                <div
                  role="alert"
                  className="rounded-xl bg-[#E85A50]/10 border border-[#E85A50]/30 p-3 flex items-start gap-2 text-xs text-[#B91C1C]"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{orderError}</span>
                </div>
              )}

              <AnimatePresence mode="wait">
                <motion.div
                  key={orderConfirmed ? 'confirmed' : `step-${step}`}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                  className="space-y-3.5"
                >

              {orderConfirmed ? (
                <div className="rounded-2xl bg-white border border-[#E2E7F0] p-5 text-center space-y-3">
                  <div className="w-12 h-12 rounded-full bg-[#0F8A5F]/12 text-[#0F8A5F] mx-auto flex items-center justify-center">
                    <Check className="w-6 h-6" aria-hidden="true" />
                  </div>
                  <h5 className="text-base font-bold text-[#14182B]">
                    {isAr ? 'تم تسجيل طلبك وحفظه بنجاح!' : 'Demande enregistrée avec succès !'}
                  </h5>
                  <p className="text-xs text-[#5A657D] leading-relaxed">
                    {isAr
                      ? `جارٍ توجيه أقرب سطحة (${flatbedType === 'hydraulic' ? 'هيدروليكية' : 'عادية'}) إلى ${selectedPoint.commune.ar}.`
                      : `Affectation du plateau (${flatbedType === 'hydraulic' ? 'hydraulique' : 'standard'}) vers ${selectedPoint.commune.fr}.`}
                  </p>
                  <div className="rounded-xl bg-[#F7F8FA] p-3 text-start space-y-1.5 text-xs">
                    <div className="flex justify-between">
                      <span className="text-[#5A657D]">{isAr ? 'رقم الطلب' : 'Référence'}</span>
                      <span className="font-mono font-semibold text-[#14182B]" dir="ltr">
                        {savedOrder?.reference || '#AA-90482'}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#5A657D]">{isAr ? 'المركبة' : 'Véhicule'}</span>
                      <span className="font-semibold text-[#14182B]">
                        {savedOrder?.vehicleName || selectedVehicle.name}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#5A657D]">{isAr ? 'الإجمالي الثابت' : 'Total fixe'}</span>
                      <span className="font-mono font-bold text-[#E85A50] tabular-num">
                        {formatDzd(totalDzd, lang)}
                      </span>
                    </div>
                    {chargilyCheckout && (
                      <div className="flex justify-between pt-1 border-t border-[#E2E7F0]">
                        <span className="text-[#5A657D]">Chargily Pay</span>
                        <span
                          className={`font-bold ${
                            chargilyCheckout.status === 'paid'
                              ? 'text-[#0F8A5F]'
                              : chargilyCheckout.status === 'failed' ||
                                  chargilyCheckout.status === 'canceled'
                                ? 'text-[#B91C1C]'
                                : 'text-[#D97706]'
                          }`}
                        >
                          {chargilyCheckout.status === 'paid'
                            ? isAr
                              ? 'تم الدفع بنجاح'
                              : 'Payé'
                            : chargilyCheckout.status === 'pending'
                              ? isAr
                                ? 'بانتظار إتمام الدفع'
                                : 'En attente de paiement'
                              : isAr
                                ? 'غير مكتمل'
                                : 'Échoué / Annulé'}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Real Chargily Pay Hosted Checkout Link + Authoritative Status Check */}
                  {chargilyCheckout && chargilyCheckout.checkoutUrl && (
                    <div className="space-y-2 pt-1">
                      {chargilyCheckout.status !== 'paid' && (
                        <a
                          href={chargilyCheckout.checkoutUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="w-full h-10 rounded-xl bg-[#0F8A5F] hover:bg-[#0C714E] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors"
                        >
                          <CreditCard className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>
                            {isAr
                              ? `إتمام الدفع (${paymentMethod === 'edahabia' ? 'الذهبية' : 'CIB'})`
                              : `Payer via Chargily (${paymentMethod.toUpperCase()})`}
                          </span>
                          <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                        </a>
                      )}
                      <button
                        type="button"
                        disabled={checkingPayment}
                        onClick={async () => {
                          setCheckingPayment(true);
                          try {
                            const latest = await getChargilyCheckoutStatus(
                              chargilyCheckout.checkoutId
                            );
                            setChargilyCheckout(latest);
                            if (user) {
                              void saveFirestorePaymentLog(user.uid, latest).catch(() => {});
                            }
                          } finally {
                            setCheckingPayment(false);
                          }
                        }}
                        className="w-full h-9 rounded-xl bg-[#F7F8FA] border border-[#E2E7F0] hover:border-[#192A57] text-[#14182B] text-[11px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                      >
                        <RefreshCw
                          className={`w-3 h-3 ${checkingPayment ? 'animate-spin' : ''}`}
                          aria-hidden="true"
                        />
                        <span>
                          {isAr ? 'التحقق من حالة الدفع' : 'Vérifier le statut du paiement'}
                        </span>
                      </button>
                    </div>
                  )}

                  {chargilyNotice && (
                    <div className="rounded-xl bg-amber-50 border border-amber-200 p-2.5 text-start text-[11px] text-amber-900 leading-relaxed">
                      {chargilyNotice}
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={onJumpToTracking}
                    className="w-full h-10 rounded-xl bg-[#E85A50]/10 text-[#E85A50] text-xs font-bold hover:bg-[#E85A50]/15 transition-colors cursor-pointer"
                  >
                    {isAr ? 'فتح التتبع المباشر للسائق' : 'Ouvrir le suivi en direct'}
                  </button>
                </div>
              ) : step === 1 ? (
                /* STEP 1: SERVICE TYPE */
                <>
                  <p className="text-xs font-bold text-[#14182B]">
                    {isAr ? 'الخطوة 1: اختر نوع الخدمة المطلوبة' : 'Étape 1 : Sélectionnez le type de service'}
                  </p>
                  <div className="space-y-2.5">
                    {quickActions.map((item) => {
                      const Icon = item.icon;
                      const active = serviceType === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setServiceType(item.id)}
                          className={`w-full rounded-xl p-3.5 border text-start flex items-center gap-3 transition-all cursor-pointer min-h-[64px] ${
                            active
                              ? 'bg-[#192A57] text-white border-[#192A57]'
                              : 'bg-white text-[#14182B] border-[#E2E7F0] hover:border-[#192A57]/50'
                          }`}
                        >
                          <div
                            className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
                              active ? 'bg-[#E85A50] text-white' : 'bg-[#F7F8FA] text-[#192A57]'
                            }`}
                          >
                            <Icon className="w-5 h-5" aria-hidden="true" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-xs font-bold">{item.title}</p>
                            <p
                              className={`text-[11px] mt-0.5 ${
                                active ? 'text-white/75' : 'text-[#5A657D]'
                              }`}
                            >
                              {item.subtitle}
                            </p>
                          </div>
                          {active && <Check className="w-4 h-4 text-[#E85A50] shrink-0" aria-hidden="true" />}
                        </button>
                      );
                    })}
                  </div>
                </>
              ) : step === 2 ? (
                /* STEP 2: VEHICLE, FLATBED TYPE & ALGERIAN WILAYA MAP PIN */
                <>
                  <div>
                    <p className="text-xs font-bold text-[#14182B] mb-2">
                      {isAr ? 'اختر سيارتك من كراجي' : 'Choisissez votre véhicule'}
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      {VEHICLES.slice(0, 2).map((v) => (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() => setVehicleId(v.id)}
                          className={`rounded-xl p-2.5 border text-start cursor-pointer transition-colors ${
                            vehicleId === v.id
                              ? 'bg-[#192A57] text-white border-[#192A57]'
                              : 'bg-white text-[#14182B] border-[#E2E7F0]'
                          }`}
                        >
                          <p className="text-xs font-bold truncate">{v.name}</p>
                          <p
                            className={`text-[10px] font-mono mt-0.5 ${
                              vehicleId === v.id ? 'text-white/75' : 'text-[#5A657D]'
                            }`}
                            dir="ltr"
                          >
                            {v.plate}
                          </p>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Standard vs Hydraulic Flatbed Toggle */}
                  <div>
                    <p className="text-xs font-bold text-[#14182B] mb-2">
                      {isAr ? 'نوع السطحة (Remorquage)' : 'Type de plateau (Remorquage)'}
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setFlatbedType('standard')}
                        className={`rounded-xl p-2.5 border text-start cursor-pointer ${
                          flatbedType === 'standard'
                            ? 'border-[#E85A50] bg-[#E85A50]/8 text-[#14182B]'
                            : 'border-[#E2E7F0] bg-white text-[#5A657D]'
                        }`}
                      >
                        <p className="text-xs font-bold text-[#14182B]">
                          {isAr ? 'سطحة عادية' : 'Plateau standard'}
                        </p>
                        <p className="text-[10px] mt-0.5">
                          {isAr ? 'تسعيرة أساسية' : 'Tarif de base'}
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={() => setFlatbedType('hydraulic')}
                        className={`rounded-xl p-2.5 border text-start cursor-pointer ${
                          flatbedType === 'hydraulic'
                            ? 'border-[#E85A50] bg-[#E85A50]/8 text-[#14182B]'
                            : 'border-[#E2E7F0] bg-white text-[#5A657D]'
                        }`}
                      >
                        <p className="text-xs font-bold text-[#14182B]">
                          {isAr ? 'سطحة هيدروليكية' : 'Plateau hydraulique'}
                        </p>
                        <p className="text-[10px] text-[#E85A50] font-mono tabular-num mt-0.5">
                          +900 {isAr ? 'د.ج' : 'DA'}
                        </p>
                      </button>
                    </div>
                  </div>

                  {/* Interactive Algerian Wilaya/Commune Map Pin */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <p className="text-xs font-bold text-[#14182B]">
                        {isAr ? 'نقطة الاستلام (الولاية / البلدية)' : 'Point de prise en charge'}
                      </p>
                      <span className="text-[10px] font-mono text-[#5A657D] tabular-num">
                        {selectedPoint.distanceKm} km · {selectedPoint.etaMin} min
                      </span>
                    </div>

                    {/* Live Interactive Google Map Pickup Pin */}
                    <PickupPinMap
                      lang={lang}
                      position={activePickupPos}
                      label={`${selectedPoint.code} · ${selectedPoint.commune[lang]}`}
                      onPickPosition={(pos) => setCustomPickupPos(pos)}
                    />

                    {/* Wilaya Quick Selector */}
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {WILAYA_POINTS.map((pt) => (
                        <button
                          key={pt.id}
                          type="button"
                          onClick={() => {
                            setWilayaId(pt.id);
                            setCustomPickupPos(null);
                          }}
                          className={`px-2.5 py-1 rounded-lg text-[10px] font-semibold border transition-colors cursor-pointer ${
                            pt.id === wilayaId
                              ? 'bg-[#1E223D] text-white border-[#1E223D]'
                              : 'bg-white text-[#4A5568] border-[#E2E7F0] hover:border-[#192A57]'
                          }`}
                        >
                          {pt.code} · {pt.wilaya[lang]}
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              ) : step === 3 ? (
                /* STEP 3: REAL PHOTO DOCUMENTATION OF VEHICLE CONDITION */
                <>
                  <input
                    ref={photoInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    capture="environment"
                    onChange={handleConditionPhotoChange}
                    className="hidden"
                  />

                  <div className="rounded-2xl bg-[#192A57]/[0.06] border border-[#192A57]/15 p-3 flex items-center gap-3">
                    <div className="w-16 h-12 rounded-xl overflow-hidden shrink-0 border border-[#111528]/10 bg-[#111528]">
                      <ResilientImage
                        src={IMAGES.carConditionFront}
                        alt={
                          isAr
                            ? 'نموذج مرجعي لتوثيق الواجهة الأمامية والهيكل قبل التحميل على السطحة'
                            : 'Exemple de photo de référence pour documenter la carrosserie avant remorquage'
                        }
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#192A57]">
                        {isAr ? 'توثيق حالة السيارة بصور حقيقية' : 'Photos réelles avant chargement'}
                      </p>
                      <p className="text-[11px] text-[#4A5568] mt-0.5 leading-relaxed">
                        {isAr
                          ? 'اضغط على أي زاوية لفتح كاميرا الهاتف أو اختيار صورة حقيقية — تُضغط وتُحفظ بأمان.'
                          : 'Appuyez sur un angle pour prendre une vraie photo — compressée et sauvegardée.'}
                      </p>
                    </div>
                  </div>

                  {photoUploadError && (
                    <div
                      role="alert"
                      className="rounded-xl bg-[#E85A50]/10 border border-[#E85A50]/30 p-2.5 flex items-center gap-2 text-[11px] text-[#B91C1C]"
                    >
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{photoUploadError}</span>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-2.5">
                    {photoAngles.map((angle) => {
                      const realUrl = uploadedPhotos[angle.id];
                      const captured = Boolean(realUrl);
                      const isUploading = uploadingAngle === angle.id;
                      return (
                        <button
                          key={angle.id}
                          type="button"
                          disabled={isUploading}
                          onClick={() => triggerAngleUpload(angle.id)}
                          className={`rounded-xl overflow-hidden border text-start transition-all cursor-pointer disabled:opacity-70 ${
                            captured
                              ? 'border-[#0F8A5F] bg-white'
                              : 'border-dashed border-[#94A3B8] bg-[#FAFBFD] hover:border-[#192A57]'
                          }`}
                        >
                          <div className="h-24 relative bg-[#1E223D]/5 flex items-center justify-center overflow-hidden">
                            {isUploading ? (
                              <div className="flex flex-col items-center text-[#192A57]">
                                <Loader2 className="w-5 h-5 animate-spin mb-1" aria-hidden="true" />
                                <span className="text-[10px] font-semibold">
                                  {isAr ? 'جاري الرفع...' : 'Envoi...'}
                                </span>
                              </div>
                            ) : realUrl ? (
                              <>
                                <ResilientImage
                                  src={realUrl}
                                  alt={angle.label}
                                  className="w-full h-full object-cover"
                                />
                                <span className="absolute top-1.5 end-1.5 w-5 h-5 rounded-full bg-[#0F8A5F] text-white flex items-center justify-center">
                                  <Check className="w-3 h-3" aria-hidden="true" />
                                </span>
                                <span className="absolute bottom-1 start-1 px-1.5 py-0.5 rounded bg-[#1E223D]/80 text-white text-[9px] font-semibold inline-flex items-center gap-1">
                                  <Upload className="w-2.5 h-2.5" aria-hidden="true" />
                                  {isAr ? 'تحديث' : 'Modifier'}
                                </span>
                              </>
                            ) : (
                              <div className="flex flex-col items-center text-[#5A657D]">
                                <Camera className="w-5 h-5 mb-1" aria-hidden="true" />
                                <span className="text-[10px] font-semibold">
                                  {isAr ? 'التقاط / رفع صورة' : 'Prendre / Importer'}
                                </span>
                              </div>
                            )}
                          </div>
                          <div className="p-2 flex items-center justify-between">
                            <span className="text-[11px] font-semibold text-[#14182B]">
                              {angle.label}
                            </span>
                            <span
                              className={`text-[10px] font-medium ${
                                captured ? 'text-[#0F8A5F]' : 'text-[#5A657D]'
                              }`}
                            >
                              {captured
                                ? isAr
                                  ? 'مرفوعة'
                                  : 'Sauvée'
                                : isAr
                                  ? 'اختياري'
                                  : 'Optionnel'}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  <p className="text-[11px] text-[#5A657D] font-mono tabular-num text-center">
                    {isAr
                      ? `تم رفع ${capturedCount} من 4 زوايا (تُرفق مباشرة مع الطلب للورشة والسائق)`
                      : `${capturedCount}/4 angles sauvegardés (joints à votre demande)`}
                  </p>
                </>
              ) : (
                /* STEP 4: TRANSPARENT PRICING & ALGERIAN PAYMENT METHODS */
                <>
                  <div className="rounded-xl bg-white border border-[#E2E7F0] p-3.5 space-y-2">
                    <div className="flex items-center justify-between pb-2 border-b border-[#EEF1F6]">
                      <span className="text-xs font-bold text-[#14182B]">
                        {isAr ? 'تفصيل التسعيرة الشفافة' : 'Détail tarifaire transparent'}
                      </span>
                      <span className="text-[10px] font-semibold text-[#0F8A5F]">
                        {isAr ? 'سعر نهائي' : 'Prix garanti'}
                      </span>
                    </div>
                    <div className="flex justify-between text-xs">
                      <span className="text-[#5A657D]">
                        {isAr
                          ? `تنقّل أساسي (${selectedPoint.distanceKm} كم)`
                          : `Déplacement base (${selectedPoint.distanceKm} km)`}
                      </span>
                      <span className="font-mono font-semibold text-[#14182B] tabular-num">
                        {formatDzd(serviceBaseFee, lang)}
                      </span>
                    </div>
                    {hydraulicFee > 0 && (
                      <div className="flex justify-between text-xs">
                        <span className="text-[#5A657D]">
                          {isAr ? 'خيار السطحة الهيدروليكية' : 'Option plateau hydraulique'}
                        </span>
                        <span className="font-mono font-semibold text-[#14182B] tabular-num">
                          {formatDzd(hydraulicFee, lang)}
                        </span>
                      </div>
                    )}
                    <div className="flex justify-between text-xs">
                      <span className="text-[#5A657D]">
                        {isAr ? 'تأمين النقل وتوثيق الصور' : 'Assurance & dossier photos'}
                      </span>
                      <span className="text-[#0F8A5F] font-semibold">
                        {Object.keys(uploadedPhotos).length > 0
                          ? isAr
                            ? `${Object.keys(uploadedPhotos).length} صورة مرفقة · مجاني`
                            : `${Object.keys(uploadedPhotos).length} photo(s) · Inclus`
                          : isAr
                            ? 'مجاني'
                            : 'Inclus'}
                      </span>
                    </div>
                    <div className="pt-2 border-t border-[#EEF1F6] flex items-center justify-between">
                      <span className="text-xs font-bold text-[#14182B]">
                        {isAr ? 'الإجمالي المستحق' : 'Total à payer'}
                      </span>
                      <span className="text-base font-bold text-[#E85A50] font-mono tabular-num">
                        {formatDzd(totalDzd, lang)}
                      </span>
                    </div>
                  </div>

                  {!user && (
                    <div className="rounded-xl bg-[#192A57]/6 border border-[#192A57]/20 p-3 flex items-start justify-between gap-2.5">
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#14182B]">
                          {isAr
                            ? 'تسجيل الدخول مطلوب لإرسال الطلب المباشر'
                            : 'Connexion requise pour confirmer la demande'}
                        </p>
                        <p className="text-[10px] text-[#4A5568] mt-0.5 leading-relaxed">
                          {isAr
                            ? 'يُربط طلبك بحسابك لمتابعة السطحة مباشرة، استلام تقرير الفحص الرقمي، وحفظ إيصالات Chargily.'
                            : 'Lie votre demande au suivi en direct du plateau, au devis digital et à vos reçus Chargily.'}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={signingIn}
                        onClick={() => void signInWithGoogle()}
                        className="shrink-0 h-8 px-2.5 rounded-lg bg-[#192A57] hover:bg-[#1E223D] disabled:opacity-60 text-white text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
                      >
                        {signingIn ? (
                          <Loader2 className="w-3 h-3 animate-spin" aria-hidden="true" />
                        ) : (
                          <LogIn className="w-3 h-3" aria-hidden="true" />
                        )}
                        <span>{isAr ? 'دخول' : 'Connexion'}</span>
                      </button>
                    </div>
                  )}

                  {/* Customer Phone (+213) for Driver & WhatsApp/SMS Alerts */}
                  <div className="rounded-xl bg-white border border-[#E2E7F0] p-3.5 space-y-1.5">
                    <label
                      htmlFor="abbas-customer-phone"
                      className="flex items-center justify-between text-xs font-bold text-[#14182B]"
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <Phone className="w-3.5 h-3.5 text-[#E85A50]" aria-hidden="true" />
                        {isAr ? 'رقم هاتفك الجزائري (+213)' : 'Votre téléphone algérien (+213)'}
                      </span>
                      <span className="text-[10px] font-medium text-[#5A657D]">
                        {isAr ? 'لتنبيهات واتساب / SMS' : 'Alertes WhatsApp / SMS'}
                      </span>
                    </label>
                    <input
                      id="abbas-customer-phone"
                      type="tel"
                      dir="ltr"
                      value={customerPhone}
                      onChange={(e) => {
                        setCustomerPhone(e.target.value);
                        if (orderError) setOrderError(null);
                      }}
                      placeholder="+213 554 12 89 04"
                      className="w-full h-10 px-3 rounded-lg bg-[#F7F8FA] border border-[#D8DFE9] focus:border-[#192A57] focus:outline-none text-xs font-mono text-[#14182B]"
                    />
                  </div>

                  {/* Algerian Payment Rails */}
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <p className="text-xs font-bold text-[#14182B]">
                        {isAr ? 'اختر وسيلة الدفع' : 'Mode de paiement'}
                      </p>
                      <span className="text-[10px] font-semibold text-[#5A657D]">
                        {chargilyConfig?.configured
                          ? `Chargily Pay (${chargilyConfig.mode === 'live' ? 'Live' : 'Test'})`
                          : 'Chargily Pay · SATIM'}
                      </span>
                    </div>
                    <div className="space-y-2">
                      {(
                        [
                          {
                            id: 'cod' as const,
                            icon: Banknote,
                            title: isAr ? 'الدفع عند الاستلام (نقداً)' : 'Paiement à la livraison (Espèces)',
                            sub: isAr ? 'ادفع للسائق بعد إتمام الخدمة' : 'Règlement direct après intervention',
                          },
                          {
                            id: 'edahabia' as const,
                            icon: CreditCard,
                            title: isAr ? 'البطاقة الذهبية — Edahabia' : 'Carte Edahabia — Algérie Poste',
                            sub: isAr ? 'دفع آمن عبر Chargily Pay (بريد الجزائر)' : 'Paiement sécurisé Chargily Pay (Algérie Poste)',
                          },
                          {
                            id: 'cib' as const,
                            icon: ShieldCheck,
                            title: isAr ? 'بطاقة CIB البنكية' : 'Carte bancaire CIB',
                            sub: isAr ? 'دفع فوري عبر Chargily Pay (SATIM)' : 'Paiement immédiat Chargily Pay (SATIM)',
                          },
                        ] as const
                      ).map((pm) => {
                        const Icon = pm.icon;
                        const active = paymentMethod === pm.id;
                        return (
                          <button
                            key={pm.id}
                            type="button"
                            onClick={() => setPaymentMethod(pm.id)}
                            className={`w-full rounded-xl p-3 border text-start flex items-center gap-3 cursor-pointer transition-colors ${
                              active
                                ? 'border-[#E85A50] bg-[#E85A50]/6'
                                : 'border-[#E2E7F0] bg-white hover:border-[#192A57]/40'
                            }`}
                          >
                            <Icon
                              className={`w-4 h-4 shrink-0 ${
                                active ? 'text-[#E85A50]' : 'text-[#192A57]'
                              }`}
                              aria-hidden="true"
                            />
                            <div className="flex-1 min-w-0">
                              <p className="text-xs font-bold text-[#14182B]">{pm.title}</p>
                              <p className="text-[10px] text-[#5A657D]">{pm.sub}</p>
                            </div>
                            <span
                              className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                                active ? 'border-[#E85A50] bg-[#E85A50]' : 'border-[#CBD5E1]'
                              }`}
                            >
                              {active && <Check className="w-2.5 h-2.5 text-white" aria-hidden="true" />}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </>
              )}
                </motion.div>
              </AnimatePresence>
            </div>
          </PhoneFrame>
          </motion.div>
        </div>

        {/* ================= ASYMMETRIC BENTO CAPABILITY & PROOF STRIP ================= */}
        <div className="mt-12 grid grid-cols-1 md:grid-cols-12 gap-6">
          {/* Bento Tile 1 (Span 6): Certified Partner Garage Inspection Photo Feature */}
          <motion.button
            type="button"
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.12 }}
            whileHover={{ y: -4 }}
            whileTap={{ scale: 0.985 }}
            transition={{ duration: 0.36, ease: [0.16, 1, 0.3, 1] }}
            onClick={() => {
              if (onOpenGarage) onOpenGarage();
              else onJumpToTracking();
            }}
            className="md:col-span-6 relative rounded-3xl overflow-hidden min-h-[228px] text-start border border-[#111528]/[0.08] shadow-[0_14px_36px_-18px_rgba(17,21,40,0.18)] group cursor-pointer"
          >
            <ResilientImage
              src={IMAGES.garageInspection}
              alt={
                isAr
                  ? 'ورشة معتمدة من عباس أوطو مجهزة بجهاز فحص رقمي ورافعة هيدروليكية'
                  : 'Atelier partenaire certifié ABBAS AUTO équipé d’un pont élévateur et tablette de diagnostic'
              }
              className="w-full h-full object-cover absolute inset-0 transition-transform duration-500 ease-out group-hover:scale-[1.04]"
            />
            <div
              className="absolute inset-0 bg-gradient-to-t from-[#111528]/92 via-[#111528]/45 to-[#111528]/10"
              aria-hidden="true"
            />
            <div className="relative z-10 h-full p-6 flex flex-col justify-between">
              <p className="text-xs font-semibold text-[#F6A59E]">
                {isAr ? '02. الفحص الرقمي الموثّق' : '02. Inspection digitale certifiée'}
              </p>
              <div className="mt-12 flex items-end justify-between gap-4">
                <div>
                  <h3 className="font-display text-lg sm:text-xl font-extrabold text-white leading-snug">
                    {isAr
                      ? 'قارن بين الأصلي والدرجة الأولى قبل أي إصلاح'
                      : 'Comparez Origine, 1er choix et Occasion avant travaux'}
                  </h3>
                  <p className="text-xs text-white/75 mt-1.5 max-w-md leading-relaxed">
                    {isAr
                      ? 'تقرير مصوّر يصل لهاتفك لحظياً من الورشات الشريكة مع موافقة بضغطة زر.'
                      : 'Devis illustré envoyé en direct depuis l’atelier avec validation en 1 clic.'}
                  </p>
                </div>
                <span className="w-10 h-10 rounded-xl bg-white/15 backdrop-blur-md text-white flex items-center justify-center shrink-0 group-hover:bg-[#E85A50] transition-colors">
                  <ForwardChevron className="w-5 h-5" aria-hidden="true" />
                </span>
              </div>
            </div>
          </motion.button>

          {/* Bento Tile 2 (Span 3): Chargily Pay & Fixed DZD Transparency */}
          <motion.button
            type="button"
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.15 }}
            whileHover={{ y: -4 }}
            whileTap={{ scale: 0.98 }}
            transition={{ duration: 0.36, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
            onClick={() => {
              setOrderConfirmed(false);
              setStep(4);
              document.getElementById('app-screens')?.scrollIntoView({ behavior: 'smooth' });
            }}
            className="md:col-span-3 surface-card rounded-3xl p-6 text-start flex flex-col justify-between cursor-pointer hover:border-[#19244B]/30"
          >
            <div>
              <div className="w-10 h-10 rounded-2xl bg-[#111528] text-white flex items-center justify-center">
                <CreditCard className="w-5 h-5" aria-hidden="true" />
              </div>
              <p className="text-xs font-medium text-[#5A657D] mt-4">
                {isAr ? 'الدفع الجزائري المؤمّن' : 'Paiement algérien sécurisé'}
              </p>
              <h3 className="font-display text-base font-extrabold text-[#111528] mt-1">
                {isAr ? 'الذهبية، CIB أو نقداً' : 'Edahabia, CIB ou Espèces'}
              </h3>
              <p className="text-xs text-[#5A657D] mt-2 leading-relaxed">
                {isAr
                  ? 'تسعيرة ثابتة تظهر قبل التأكيد مع إيصال رقمي فوري عبر Chargily Pay.'
                  : 'Tarif garanti avant confirmation avec reçu numérique via Chargily Pay.'}
              </p>
            </div>
            <p className="text-xs font-bold text-[#E85A50] mt-5 inline-flex items-center gap-1">
              <span>{isAr ? 'معاينة خيارات الدفع' : 'Voir le paiement'}</span>
              <ForwardChevron className="w-3.5 h-3.5" aria-hidden="true" />
            </p>
          </motion.button>

          {/* Bento Tile 3 (Span 3): Live 58-Wilaya GPS Tracking */}
          <motion.button
            type="button"
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.15 }}
            whileHover={{ y: -4 }}
            whileTap={{ scale: 0.98 }}
            transition={{ duration: 0.36, delay: 0.16, ease: [0.16, 1, 0.3, 1] }}
            onClick={onJumpToTracking}
            className="md:col-span-3 surface-hero rounded-3xl p-6 text-start text-white border border-white/[0.1] flex flex-col justify-between cursor-pointer shadow-[0_14px_36px_-18px_rgba(17,21,40,0.3)]"
          >
            <div>
              <div className="w-10 h-10 rounded-2xl bg-[#E85A50] text-white flex items-center justify-center">
                <Navigation className="w-5 h-5" aria-hidden="true" />
              </div>
              <p className="text-xs font-medium text-white/65 mt-4">
                {isAr ? 'تتبع لحظي 24/7' : 'Suivi temps réel 24/7'}
              </p>
              <h3 className="font-display text-base font-extrabold text-white mt-1">
                {isAr ? 'خريطة السطحة المباشرة' : 'Carte plateau en direct'}
              </h3>
              <p className="text-xs text-white/75 mt-2 leading-relaxed">
                {isAr
                  ? 'شاهد موقع السائق والمسافة المتبقية دقيقة بدقيقة مع تنبيهات واتساب.'
                  : 'Position du chauffeur, ETA en direct et alertes WhatsApp +213.'}
              </p>
            </div>
            <p className="text-xs font-bold text-[#F6A59E] mt-5 inline-flex items-center gap-1">
              <span>{isAr ? 'فتح التتبع المباشر' : 'Ouvrir le suivi live'}</span>
              <ForwardChevron className="w-3.5 h-3.5" aria-hidden="true" />
            </p>
          </motion.button>
        </div>
      </div>
    </section>
  );
}
