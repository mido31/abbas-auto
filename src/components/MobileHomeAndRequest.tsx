import { useState } from 'react';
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
  Home,
  ClipboardList,
  Car,
  User,
  Navigation,
  Loader2,
  AlertCircle,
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
  createServiceRequest,
  type ServiceRequest,
} from '../services/apiService';
import { PhoneFrame } from './PhoneFrame';
import { ResilientImage } from './ResilientImage';

interface MobileHomeAndRequestProps {
  lang: Lang;
  onJumpToTracking: () => void;
}

type ServiceType = 'towing' | 'mobile' | 'garage' | 'parts';
type FlatbedType = 'hydraulic' | 'standard';
type PaymentMethod = 'cod' | 'edahabia' | 'cib';

export function MobileHomeAndRequest({ lang, onJumpToTracking }: MobileHomeAndRequestProps) {
  const isAr = lang === 'ar';

  // Screen 01: Home & Quick Search state
  const [searchMode, setSearchMode] = useState<'part' | 'symptom' | 'vin'>('part');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeBottomTab, setActiveBottomTab] = useState<'home' | 'orders' | 'garage' | 'profile'>('home');
  const [selectedQuickResult, setSelectedQuickResult] = useState<string | null>(null);

  // Screen 02: 4-Step Service Request state
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [serviceType, setServiceType] = useState<ServiceType>('towing');
  const [vehicleId, setVehicleId] = useState<string>(VEHICLES[0].id);
  const [flatbedType, setFlatbedType] = useState<FlatbedType>('hydraulic');
  const [wilayaId, setWilayaId] = useState<string>(WILAYA_POINTS[0].id);
  const [capturedAngles, setCapturedAngles] = useState<Record<string, boolean>>({
    front: true,
    rear: true,
    right: true,
    left: false,
  });
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('edahabia');
  const [orderConfirmed, setOrderConfirmed] = useState(false);
  const [submittingOrder, setSubmittingOrder] = useState(false);
  const [orderError, setOrderError] = useState<string | null>(null);
  const [savedOrder, setSavedOrder] = useState<ServiceRequest | null>(null);

  const selectedVehicle = VEHICLES.find((v) => v.id === vehicleId) || VEHICLES[0];
  const selectedPoint = WILAYA_POINTS.find((w) => w.id === wilayaId) || WILAYA_POINTS[0];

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
    { id: 'front', label: isAr ? 'الواجهة الأمامية' : 'Face avant', hasPhoto: true },
    { id: 'rear', label: isAr ? 'الواجهة الخلفية' : 'Face arrière', hasPhoto: false },
    { id: 'right', label: isAr ? 'الجانب الأيمن' : 'Côté droit', hasPhoto: false },
    { id: 'left', label: isAr ? 'الجانب الأيسر' : 'Côté gauche', hasPhoto: false },
  ];

  const capturedCount = Object.values(capturedAngles).filter(Boolean).length;
  const ForwardChevron = isAr ? ChevronLeft : ChevronRight;
  const BackChevron = isAr ? ChevronRight : ChevronLeft;

  const launchServiceInRequest = (type: ServiceType) => {
    setServiceType(type);
    setOrderConfirmed(false);
    setStep(2);
  };

  return (
    <section id="app-screens" className="py-20 border-b border-[#E2E7F0] bg-[#F7F8FA]">
      <div className="max-w-[1200px] mx-auto px-6">
        {/* Section Editorial Heading */}
        <div className="max-w-2xl mb-12">
          <p className="text-xs font-medium text-[#E85A50] mb-2">
            {isAr ? '03. شاشات التطبيق التفاعلية · الرئيسية وطلب الخدمة' : '03. Écrans Mobiles Interactifs · Accueil & Demande'}
          </p>
          <h2 className="text-2xl md:text-3xl font-bold text-[#14182B] tracking-tight">
            {isAr
              ? 'بحث سريع بالقطعة أو الشاصي، وطلب خدمة من 4 خطوات مضبوطة'
              : 'Recherche pièce/VIN ultra-rapide et demande de service en 4 étapes'}
          </h2>
          <p className="text-sm md:text-base text-[#5A657D] mt-2 leading-relaxed">
            {isAr
              ? 'كلتا الشاشتين تفاعليتان بالكامل: جرّب البحث أو اضغط على أي خدمة سريعة في الشاشة الأولى لتنتقل تلقائياً إلى تدفق الطلب في الشاشة الثانية.'
              : 'Les deux maquettes sont interactives : testez la recherche ou sélectionnez un service rapide à gauche pour piloter le tunnel en 4 étapes.'}
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 items-start justify-items-center">
          {/* ================= PHONE MOCKUP 1: HOME & QUICK SEARCH ================= */}
          <PhoneFrame
            screenCode="SCR-01"
            screenTitle={isAr ? 'الرئيسية والبحث السريع' : 'Accueil & Recherche Rapide'}
            screenSubtitle={
              isAr
                ? 'بحث بالقطعة / العطل / الشاصي + اختصارات الخدمة + شريط الطلب النشط'
                : 'Recherche pièce / symptôme / VIN + actions rapides + suivi actif'
            }
            lang={lang}
            darkStatus={true}
            bottomBar={
              <div className="grid grid-cols-4 bg-white border-t border-[#E2E7F0] h-14 px-1">
                {[
                  { id: 'home' as const, icon: Home, label: isAr ? 'الرئيسية' : 'Accueil' },
                  { id: 'orders' as const, icon: ClipboardList, label: isAr ? 'طلباتي' : 'Commandes' },
                  { id: 'garage' as const, icon: Car, label: isAr ? 'كراجي' : 'Garage' },
                  { id: 'profile' as const, icon: User, label: isAr ? 'حسابي' : 'Profil' },
                ].map((tab) => {
                  const Icon = tab.icon;
                  const active = activeBottomTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => {
                        setActiveBottomTab(tab.id);
                        if (tab.id === 'garage' || tab.id === 'orders') {
                          onJumpToTracking();
                        }
                      }}
                      className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] cursor-pointer transition-colors ${
                        active ? 'text-[#E85A50]' : 'text-[#5A657D] hover:text-[#1E223D]'
                      }`}
                    >
                      <Icon className="w-4 h-4" aria-hidden="true" />
                      <span className="text-[10px] font-semibold">{tab.label}</span>
                    </button>
                  );
                })}
              </div>
            }
          >
            {/* Dark Navy Top Header inside Phone */}
            <div className="bg-[#1E223D] text-white px-4 pt-3 pb-5">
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

                {/* Search Mode Segmented Buttons */}
                <div className="grid grid-cols-3 gap-1 mt-2.5 p-1 bg-[#F7F8FA] rounded-lg">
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
                      className={`py-1.5 text-[11px] font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                        searchMode === m.id
                          ? 'bg-[#1E223D] text-white'
                          : 'text-[#5A657D] hover:text-[#14182B]'
                      }`}
                    >
                      {m.label}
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
              <div className="grid grid-cols-2 gap-2.5">
                {quickActions.map((action) => {
                  const Icon = action.icon;
                  const isUrgent = action.id === 'towing';
                  return (
                    <button
                      key={action.id}
                      type="button"
                      onClick={() => launchServiceInRequest(action.id)}
                      className={`rounded-xl p-3.5 text-start border transition-all cursor-pointer min-h-[96px] flex flex-col justify-between ${
                        isUrgent
                          ? 'bg-[#E85A50] text-white border-[#E85A50] hover:bg-[#D1473D]'
                          : 'bg-white text-[#14182B] border-[#E2E7F0] hover:border-[#192A57]'
                      }`}
                    >
                      <Icon
                        className={`w-5 h-5 ${isUrgent ? 'text-white' : 'text-[#192A57]'}`}
                        aria-hidden="true"
                      />
                      <div className="mt-2">
                        <p className="text-xs font-bold leading-snug">{action.title}</p>
                        <p
                          className={`text-[10px] mt-0.5 leading-snug ${
                            isUrgent ? 'text-white/85' : 'text-[#5A657D]'
                          }`}
                        >
                          {action.subtitle}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Spare Parts Visual Highlight */}
              <div className="mt-4 rounded-xl bg-white border border-[#E2E7F0] overflow-hidden flex items-center gap-3 p-2.5">
                <div className="w-16 h-16 rounded-lg overflow-hidden shrink-0">
                  <ResilientImage
                    src={IMAGES.sparePartsKit}
                    alt={isAr ? 'طقم قطع غيار أصلية' : 'Kit pièces détachées OEM'}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-[#14182B]">
                    {isAr ? 'باقة الصيانة الدورية 60,000 كم' : 'Pack révision 60 000 km'}
                  </p>
                  <p className="text-[11px] text-[#5A657D] mt-0.5">
                    {isAr ? 'زيت 5W40 + 3 فلاتر + فحص 24 نقطة' : 'Huile 5W40 + 3 filtres + 24 points'}
                  </p>
                  <p className="text-xs font-bold text-[#E85A50] font-mono tabular-num mt-1">
                    {formatDzd(7600, lang)}
                  </p>
                </div>
              </div>
            </div>
          </PhoneFrame>

          {/* ================= PHONE MOCKUP 2: 4-STEP SERVICE REQUEST ================= */}
          <PhoneFrame
            screenCode="SCR-02"
            screenTitle={isAr ? 'طلب الخدمة (4 خطوات)' : 'Demande de Service (4 Étapes)'}
            screenSubtitle={
              isAr
                ? 'نوع الخدمة ← السيارة والولاية ← صور الحالة ← التسعيرة والدفع'
                : 'Service → Véhicule & Wilaya → Photos → Tarif & Paiement'
            }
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
                    disabled={submittingOrder}
                    onClick={async () => {
                      if (step < 4) {
                        setOrderError(null);
                        setStep((s) => (s + 1) as 1 | 2 | 3 | 4);
                        return;
                      }
                      setSubmittingOrder(true);
                      setOrderError(null);
                      try {
                        const created = await createServiceRequest({
                          serviceType,
                          vehicleId: selectedVehicle.id,
                          vehicleName: selectedVehicle.name,
                          flatbedType,
                          wilayaId: selectedPoint.id,
                          locationLabel: selectedPoint.commune[lang],
                          paymentMethod,
                          totalDzd,
                        });
                        setSavedOrder(created);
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
                    className="flex-1 h-11 rounded-xl bg-[#E85A50] hover:bg-[#D1473D] disabled:opacity-60 text-white text-xs font-bold transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer"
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
                    ) : (
                      <span>
                        {isAr
                          ? `تأكيد الطلب · ${formatDzd(totalDzd, lang)}`
                          : `Confirmer · ${formatDzd(totalDzd, lang)}`}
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
                      setOrderError(null);
                      setStep(1);
                    }}
                    className="w-full h-11 rounded-xl bg-[#1E223D] hover:bg-[#192A57] text-white text-xs font-bold transition-colors cursor-pointer"
                  >
                    {isAr ? 'إنشاء طلب تجريبي جديد' : 'Nouvelle demande de test'}
                  </button>
                </div>
              )
            }
          >
            {/* Dark Navy Stepper Header */}
            <div className="bg-[#1E223D] text-white px-4 pt-3 pb-4">
              <div className="flex items-center justify-between mb-3">
                <h4 className="text-sm font-bold">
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

            {/* Step Body Content */}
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
                  </div>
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

                    {/* Stylized Vector Map */}
                    <div className="relative h-32 rounded-xl overflow-hidden border border-[#D8DFE9] bg-[#E8EEF7]">
                      <svg
                        viewBox="0 0 320 140"
                        className="w-full h-full"
                        aria-hidden="true"
                      >
                        <rect width="320" height="140" fill="#E8EEF7" />
                        <path
                          d="M0 30 Q90 40 160 22 T320 35"
                          stroke="#FFFFFF"
                          strokeWidth="7"
                          fill="none"
                        />
                        <path
                          d="M20 120 Q110 75 190 95 T310 70"
                          stroke="#FFFFFF"
                          strokeWidth="6"
                          fill="none"
                        />
                        <path
                          d="M110 0 L135 140"
                          stroke="#FFFFFF"
                          strokeWidth="5"
                          fill="none"
                        />
                        <path
                          d="M225 0 L205 140"
                          stroke="#D5DFEE"
                          strokeWidth="3"
                          fill="none"
                        />
                        <path
                          d="M0 95 L320 110"
                          stroke="#D5DFEE"
                          strokeWidth="3"
                          fill="none"
                        />
                      </svg>
                      {WILAYA_POINTS.map((pt) => {
                        const isSel = pt.id === wilayaId;
                        return (
                          <button
                            key={pt.id}
                            type="button"
                            onClick={() => setWilayaId(pt.id)}
                            style={{ left: `${pt.x}%`, top: `${pt.y}%` }}
                            aria-label={`${pt.code} - ${pt.wilaya[lang]}`}
                            className={`absolute -translate-x-1/2 -translate-y-1/2 transition-transform cursor-pointer ${
                              isSel ? 'scale-110 z-10' : 'opacity-75 hover:opacity-100'
                            }`}
                          >
                            <span
                              className={`flex items-center justify-center w-6 h-6 rounded-full shadow-md ${
                                isSel
                                  ? 'bg-[#E85A50] text-white ring-4 ring-[#E85A50]/25'
                                  : 'bg-[#192A57] text-white'
                              }`}
                            >
                              <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                            </span>
                          </button>
                        );
                      })}
                      <div className="absolute bottom-2 inset-x-2 bg-white/95 backdrop-blur-sm rounded-lg px-2.5 py-1.5 border border-[#E2E7F0] flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold text-[#14182B] truncate">
                          {selectedPoint.code} · {selectedPoint.commune[lang]}
                        </span>
                      </div>
                    </div>

                    {/* Wilaya Quick Selector */}
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {WILAYA_POINTS.map((pt) => (
                        <button
                          key={pt.id}
                          type="button"
                          onClick={() => setWilayaId(pt.id)}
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
                /* STEP 3: PHOTO DOCUMENTATION OF VEHICLE CONDITION */
                <>
                  <div className="rounded-xl bg-[#192A57]/8 border border-[#192A57]/15 p-3">
                    <p className="text-xs font-bold text-[#192A57]">
                      {isAr ? 'توثيق حالة السيارة قبل التحميل' : 'État des lieux photo avant chargement'}
                    </p>
                    <p className="text-[11px] text-[#4A5568] mt-1 leading-relaxed">
                      {isAr
                        ? 'يحفظ حقك وحق سائق السطحة بطابع زمني موثّق. اضغط على أي زاوية لالتقاط أو تأكيد الصورة.'
                        : 'Horodaté pour protéger conducteur et dépanneur. Cliquez sur un angle pour valider la prise.'}
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    {photoAngles.map((angle) => {
                      const captured = capturedAngles[angle.id];
                      return (
                        <button
                          key={angle.id}
                          type="button"
                          onClick={() =>
                            setCapturedAngles((prev) => ({
                              ...prev,
                              [angle.id]: !prev[angle.id],
                            }))
                          }
                          className={`rounded-xl overflow-hidden border text-start transition-all cursor-pointer ${
                            captured
                              ? 'border-[#0F8A5F] bg-white'
                              : 'border-dashed border-[#94A3B8] bg-[#FAFBFD]'
                          }`}
                        >
                          <div className="h-24 relative bg-[#1E223D]/5 flex items-center justify-center overflow-hidden">
                            {captured ? (
                              <>
                                <ResilientImage
                                  src={IMAGES.carConditionFront}
                                  alt={angle.label}
                                  className={`w-full h-full object-cover ${
                                    angle.id === 'rear'
                                      ? 'scale-x-[-1] brightness-95'
                                      : angle.id === 'right'
                                        ? 'scale-110'
                                        : ''
                                  }`}
                                />
                                <span className="absolute top-1.5 end-1.5 w-5 h-5 rounded-full bg-[#0F8A5F] text-white flex items-center justify-center">
                                  <Check className="w-3 h-3" aria-hidden="true" />
                                </span>
                              </>
                            ) : (
                              <div className="flex flex-col items-center text-[#5A657D]">
                                <Camera className="w-5 h-5 mb-1" aria-hidden="true" />
                                <span className="text-[10px] font-semibold">
                                  {isAr ? 'التقاط صورة' : 'Prendre photo'}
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
                              {captured ? (isAr ? 'مُوثّق' : 'OK') : isAr ? 'مطلوب' : 'Requis'}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  <p className="text-[11px] text-[#5A657D] font-mono tabular-num text-center">
                    {isAr
                      ? `تم توثيق ${capturedCount} من 4 زوايا`
                      : `${capturedCount} sur 4 angles documentés`}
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
                        {isAr ? 'مجاني' : 'Inclus'}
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

                  {/* Algerian Payment Rails */}
                  <div>
                    <p className="text-xs font-bold text-[#14182B] mb-2">
                      {isAr ? 'اختر وسيلة الدفع' : 'Mode de paiement'}
                    </p>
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
                            sub: isAr ? 'دفع فوري آمن عبر بوابة SATIM' : 'Paiement sécurisé passerelle SATIM',
                          },
                          {
                            id: 'cib' as const,
                            icon: ShieldCheck,
                            title: isAr ? 'بطاقة CIB البنكية' : 'Carte bancaire CIB',
                            sub: isAr ? 'جميع البنوك الجزائرية المعتمدة' : 'Toutes les banques algériennes',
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
            </div>
          </PhoneFrame>
        </div>
      </div>
    </section>
  );
}
