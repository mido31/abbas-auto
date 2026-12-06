import { useCallback, useEffect, useState } from 'react';
import {
  Check,
  ShieldAlert,
  Phone,
  Share2,
  Plus,
  Car,
  Fuel,
  FileText,
  MapPin,
  ChevronDown,
  Clock,
  Loader2,
  AlertCircle,
  Trash2,
  Gauge,
} from 'lucide-react';
import {
  HISTORY_RECORDS,
  IMAGES,
  INSPECTION_ITEMS,
  VEHICLES,
  formatDzd,
  type Lang,
  type PartTier,
  type Vehicle,
} from '../data/abbasAutoData';
import {
  getVehicles,
  createVehicle,
  updateVehicle,
  deleteVehicle,
} from '../services/apiService';
import { PhoneFrame } from './PhoneFrame';
import { ResilientImage } from './ResilientImage';

interface InspectionAndGarageProps {
  lang: Lang;
  garageTab: 'garage' | 'tracking' | 'history';
  onGarageTabChange: (tab: 'garage' | 'tracking' | 'history') => void;
}

export function InspectionAndGarage({
  lang,
  garageTab,
  onGarageTabChange,
}: InspectionAndGarageProps) {
  const isAr = lang === 'ar';

  // Screen 03: Digital Inspection Report state
  const [selectedTiers, setSelectedTiers] = useState<Record<string, PartTier>>({
    'brake-pads': 'origine',
    'oil-filter': 'adaptable',
    'gpl-filter': 'adaptable',
    'wipers-cabin': 'adaptable',
  });
  const [optionalIncluded, setOptionalIncluded] = useState<Record<string, boolean>>({
    'gpl-filter': true,
    'wipers-cabin': false,
  });
  const [quoteApproved, setQuoteApproved] = useState(false);

  // Screen 04: My Garage, Live Tracking & Digital History state (API-backed)
  const [vehicles, setVehicles] = useState<Vehicle[]>(VEHICLES);
  const [vehiclesLoading, setVehiclesLoading] = useState(true);
  const [vehiclesError, setVehiclesError] = useState<string | null>(null);
  const [savingVehicle, setSavingVehicle] = useState(false);
  const [mutatingVehicleId, setMutatingVehicleId] = useState<string | null>(null);

  const [activeVehicleId, setActiveVehicleId] = useState<string>(VEHICLES[0].id);
  const [showAddCar, setShowAddCar] = useState(false);
  const [newCarName, setNewCarName] = useState('');
  const [newCarPlate, setNewCarPlate] = useState('');
  const [newCarFuel, setNewCarFuel] = useState<'gpl' | 'essence' | 'diesel'>('gpl');

  const [trackingStage, setTrackingStage] = useState<0 | 1 | 2 | 3>(1);
  const [driverNotice, setDriverNotice] = useState<string | null>(null);
  const [expandedInvoice, setExpandedInvoice] = useState<string>(HISTORY_RECORDS[0].id);

  const loadVehicles = useCallback(async () => {
    setVehiclesLoading(true);
    setVehiclesError(null);
    try {
      const list = await getVehicles();
      setVehicles(list);
      if (list.length > 0) {
        setActiveVehicleId((curr) => (list.some((v) => v.id === curr) ? curr : list[0].id));
      }
    } catch (err) {
      setVehiclesError(
        err instanceof Error ? err.message : 'تعذر تحميل قائمة السيارات من الخادم.'
      );
    } finally {
      setVehiclesLoading(false);
    }
  }, []);

  useEffect(() => {
    loadVehicles();
  }, [loadVehicles]);

  // Calculate Inspection Quote Total live
  const activeInspectionItems = INSPECTION_ITEMS.filter(
    (item) => item.mandatory || optionalIncluded[item.id]
  );

  const partsTotalDzd = activeInspectionItems.reduce((sum, item) => {
    const tier = selectedTiers[item.id] || 'adaptable';
    return sum + item.tiers[tier].priceDzd;
  }, 0);

  const laborTotalDzd = activeInspectionItems.reduce((sum, item) => sum + item.laborDzd, 0);
  const grandTotalDzd = partsTotalDzd + laborTotalDzd;

  const tierLabels: Record<PartTier, { short: string; full: string }> = {
    origine: {
      short: isAr ? 'أصلي OEM' : 'Origine',
      full: isAr ? 'أصلي (Origine / OEM)' : 'Origine / OEM',
    },
    adaptable: {
      short: isAr ? 'درجة أولى' : '1er choix',
      full: isAr ? 'بديل درجة أولى' : 'Adaptable 1er choix',
    },
    occasion: {
      short: isAr ? 'مستعمل' : 'La casse',
      full: isAr ? 'مستعمل مفحوص (La casse)' : 'Occasion / La casse',
    },
  };

  const handleAddCar = async () => {
    if (!newCarName.trim()) return;
    setSavingVehicle(true);
    setVehiclesError(null);
    try {
      const added = await createVehicle({
        name: newCarName.trim(),
        plate: newCarPlate.trim() || undefined,
        fuel: newCarFuel,
      });
      setVehicles((prev) => [added, ...prev]);
      setActiveVehicleId(added.id);
      setNewCarName('');
      setNewCarPlate('');
      setShowAddCar(false);
    } catch (err) {
      setVehiclesError(
        err instanceof Error ? err.message : 'تعذر حفظ السيارة، حاول مرة أخرى.'
      );
    } finally {
      setSavingVehicle(false);
    }
  };

  const handleBumpMileage = async (car: Vehicle) => {
    setMutatingVehicleId(car.id);
    setVehiclesError(null);
    try {
      const updated = await updateVehicle(car.id, { mileageKm: car.mileageKm + 1000 });
      setVehicles((prev) => prev.map((v) => (v.id === car.id ? updated : v)));
    } catch (err) {
      setVehiclesError(
        err instanceof Error ? err.message : 'تعذر تحديث عداد المسافة.'
      );
    } finally {
      setMutatingVehicleId(null);
    }
  };

  const handleDeleteCar = async (id: string) => {
    setMutatingVehicleId(id);
    setVehiclesError(null);
    try {
      await deleteVehicle(id);
      setVehicles((prev) => {
        const next = prev.filter((v) => v.id !== id);
        if (activeVehicleId === id && next.length > 0) {
          setActiveVehicleId(next[0].id);
        }
        return next;
      });
    } catch (err) {
      setVehiclesError(
        err instanceof Error ? err.message : 'تعذر حذف السيارة من كراجي.'
      );
    } finally {
      setMutatingVehicleId(null);
    }
  };

  const trackingSteps = [
    { label: isAr ? 'تم التعيين' : 'Assigné', eta: '15 min' },
    { label: isAr ? 'في الطريق' : 'En route', eta: '11 min' },
    { label: isAr ? 'جاري التحميل' : 'Chargement', eta: '0 min' },
    { label: isAr ? 'وصلت للورشة' : 'À l’atelier', eta: 'OK' },
  ];

  const truckCoords = [
    { x: 48, y: 112 },
    { x: 128, y: 84 },
    { x: 215, y: 62 },
    { x: 268, y: 38 },
  ][trackingStage];

  return (
    <section id="inspection-garage" className="py-20 border-b border-[#E2E7F0] bg-white">
      <div className="max-w-[1200px] mx-auto px-6">
        <div className="max-w-2xl mb-12">
          <p className="text-xs font-medium text-[#E85A50] mb-2">
            {isAr
              ? '04. تقرير الفحص الرقمي، كراجي، والتتبع المباشر'
              : '04. Rapport d’Inspection, Mon Garage & Suivi Live'}
          </p>
          <h2 className="text-2xl md:text-3xl font-bold text-[#14182B] tracking-tight">
            {isAr
              ? 'شفافية كاملة في اختيار قطع الغيار وإدارة أسطولك العائلي من مكان واحد'
              : 'Contrôle total sur le devis pièces et gestion complète de vos véhicules'}
          </h2>
          <p className="text-sm md:text-base text-[#5A657D] mt-2 leading-relaxed">
            {isAr
              ? 'جرّب التبديل بين قطع "أصلي"، "درجة أولى"، و"مستعمل مفحوص" أو تفعيل البنود الاختيارية لملاحظة تحديث التسعيرة بالدينار الجزائري فوراً.'
              : 'Testez les gammes Origine / 1er choix / Occasion, cochez les options et explorez les onglets Mon Garage, Suivi Live et Historique.'}
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 items-start justify-items-center">
          {/* ================= PHONE MOCKUP 3: DIGITAL INSPECTION REPORT ================= */}
          <PhoneFrame
            screenCode="SCR-03"
            screenTitle={isAr ? 'تقرير الفحص الرقمي والموافقة' : 'Rapport d’Inspection & Devis'}
            screenSubtitle={
              isAr
                ? 'إلزامي مقابل اختياري + 3 مستويات لقطع الغيار بالدينار الجزائري'
                : 'Obligatoire vs Optionnel + 3 gammes de pièces en DA'
            }
            lang={lang}
            darkStatus={true}
            bottomBar={
              <div className="p-3 bg-white border-t border-[#E2E7F0]">
                <div className="flex items-center justify-between mb-2 text-xs">
                  <span className="text-[#5A657D]">
                    {isAr
                      ? `القطع (${formatDzd(partsTotalDzd, lang)}) + اليد العاملة (${formatDzd(laborTotalDzd, lang)})`
                      : `Pièces (${formatDzd(partsTotalDzd, lang)}) + MO (${formatDzd(laborTotalDzd, lang)})`}
                  </span>
                  <span className="font-mono font-bold text-sm text-[#14182B] tabular-num">
                    {formatDzd(grandTotalDzd, lang)}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setQuoteApproved((prev) => !prev)}
                  className={`w-full h-11 rounded-xl text-xs font-bold transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5 ${
                    quoteApproved
                      ? 'bg-[#0F8A5F] text-white'
                      : 'bg-[#E85A50] hover:bg-[#D1473D] text-white'
                  }`}
                >
                  <Check className="w-4 h-4" aria-hidden="true" />
                  {quoteApproved
                    ? isAr
                      ? 'تم اعتماد التسعيرة — الورشة بدأت الصيانة'
                      : 'Devis approuvé — Atelier en cours'
                    : isAr
                      ? 'الموافقة بضغطة واحدة والبدء بالصيانة'
                      : 'Approuver en 1 tap et lancer l’atelier'}
                </button>
              </div>
            }
          >
            {/* Dark Header + Certified Garage Banner */}
            <div className="bg-[#1E223D] text-white px-4 pt-3 pb-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] text-[#F4A09A] font-medium">
                    {quoteApproved
                      ? isAr
                        ? 'معتمد · قيد التنفيذ'
                        : 'Approuvé · En cours'
                      : isAr
                        ? 'بانتظار الموافقة · #REP-884'
                        : 'En attente d’approbation · #REP-884'}
                  </p>
                  <h4 className="text-sm font-bold mt-0.5">
                    {isAr ? 'ورشة عباس أوطو — بئر الجير، وهران' : 'Atelier ABBAS AUTO — Bir El Djir, Oran'}
                  </h4>
                </div>
                <div className="w-11 h-11 rounded-lg overflow-hidden border border-white/20 shrink-0">
                  <ResilientImage
                    src={IMAGES.garageInspection}
                    alt={isAr ? 'فني الورشة أثناء الفحص الرقمي' : 'Technicien atelier inspection'}
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>
              <p className="text-[11px] text-white/70 mt-2 font-mono tabular-num">
                Renault Symbol 2019 · 114,200 km · GPL
              </p>
            </div>

            <div className="p-3.5 space-y-4">
              {/* MANDATORY SECTION */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#14182B]">
                    <ShieldAlert className="w-3.5 h-3.5 text-[#E85A50]" aria-hidden="true" />
                    {isAr ? 'إلزامي للسلامة (Mandatory)' : 'Obligatoire sécurité'}
                  </span>
                  <span className="text-[10px] text-[#5A657D]">
                    {isAr ? '2 بنود أساسية' : '2 postes clés'}
                  </span>
                </div>

                <div className="space-y-2.5">
                  {INSPECTION_ITEMS.filter((i) => i.mandatory).map((item) => {
                    const tier = selectedTiers[item.id] || 'origine';
                    const tierData = item.tiers[tier];
                    return (
                      <div
                        key={item.id}
                        className="rounded-xl bg-white border border-[#E2E7F0] p-3 space-y-2.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-xs font-bold text-[#14182B]">{item.name[lang]}</p>
                            <p className="text-[10px] text-[#5A657D] mt-0.5 leading-snug">
                              {item.note[lang]}
                            </p>
                          </div>
                          <span className="font-mono text-xs font-bold text-[#192A57] tabular-num shrink-0">
                            {formatDzd(tierData.priceDzd, lang)}
                          </span>
                        </div>

                        {/* 3-Tier Part Selector */}
                        <div className="grid grid-cols-3 gap-1 p-1 bg-[#F7F8FA] rounded-lg">
                          {(['origine', 'adaptable', 'occasion'] as const).map((t) => {
                            const isSel = tier === t;
                            return (
                              <button
                                key={t}
                                type="button"
                                onClick={() => {
                                  setQuoteApproved(false);
                                  setSelectedTiers((prev) => ({ ...prev, [item.id]: t }));
                                }}
                                className={`py-1.5 px-1 rounded-md text-[10px] font-semibold transition-colors cursor-pointer ${
                                  isSel
                                    ? 'bg-[#192A57] text-white shadow-sm'
                                    : 'text-[#5A657D] hover:text-[#14182B]'
                                }`}
                              >
                                <span className="block truncate">{tierLabels[t].short}</span>
                                <span
                                  className={`block font-mono text-[9px] tabular-num mt-0.5 ${
                                    isSel ? 'text-[#F4A09A]' : 'text-[#7A8499]'
                                  }`}
                                >
                                  {formatDzd(item.tiers[t].priceDzd, lang)}
                                </span>
                              </button>
                            );
                          })}
                        </div>

                        <div className="flex items-center justify-between text-[10px] text-[#5A657D]">
                          <span>
                            {tierData.brand} · {tierData.warranty[lang]}
                          </span>
                          <span className="font-mono tabular-num">
                            {isAr
                              ? `تركيب: ${formatDzd(item.laborDzd, lang)}`
                              : `MO : ${formatDzd(item.laborDzd, lang)}`}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* OPTIONAL SECTION */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-[#14182B]">
                    {isAr ? 'اختياري / موصى به (Optional)' : 'Optionnel / Recommandé'}
                  </span>
                  <span className="text-[10px] text-[#5A657D]">
                    {isAr ? 'اختر حسب ميزانيتك' : 'Selon votre budget'}
                  </span>
                </div>

                <div className="space-y-2.5">
                  {INSPECTION_ITEMS.filter((i) => !i.mandatory).map((item) => {
                    const included = !!optionalIncluded[item.id];
                    const tier = selectedTiers[item.id] || 'adaptable';
                    const tierData = item.tiers[tier];
                    return (
                      <div
                        key={item.id}
                        className={`rounded-xl border p-3 space-y-2 transition-colors ${
                          included
                            ? 'bg-white border-[#192A57]/35'
                            : 'bg-[#F8FAFC] border-[#E2E7F0] opacity-85'
                        }`}
                      >
                        <div className="flex items-start gap-2.5">
                          <button
                            type="button"
                            role="checkbox"
                            aria-checked={included}
                            onClick={() => {
                              setQuoteApproved(false);
                              setOptionalIncluded((prev) => ({
                                ...prev,
                                [item.id]: !prev[item.id],
                              }));
                            }}
                            className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 mt-0.5 cursor-pointer transition-colors ${
                              included
                                ? 'bg-[#E85A50] border-[#E85A50] text-white'
                                : 'bg-white border-[#CBD5E1]'
                            }`}
                          >
                            {included && <Check className="w-3.5 h-3.5" aria-hidden="true" />}
                          </button>
                          <div className="flex-1 min-w-0">
                            <p className="text-xs font-bold text-[#14182B]">{item.name[lang]}</p>
                            <p className="text-[10px] text-[#5A657D] mt-0.5">{item.note[lang]}</p>
                          </div>
                          <span className="font-mono text-xs font-bold text-[#14182B] tabular-num shrink-0">
                            {formatDzd(tierData.priceDzd, lang)}
                          </span>
                        </div>

                        {included && (
                          <div className="grid grid-cols-3 gap-1 p-1 bg-[#F7F8FA] rounded-lg">
                            {(['origine', 'adaptable', 'occasion'] as const).map((t) => {
                              const isSel = tier === t;
                              return (
                                <button
                                  key={t}
                                  type="button"
                                  onClick={() => {
                                    setQuoteApproved(false);
                                    setSelectedTiers((prev) => ({ ...prev, [item.id]: t }));
                                  }}
                                  className={`py-1 px-1 rounded-md text-[10px] font-semibold cursor-pointer ${
                                    isSel
                                      ? 'bg-[#192A57] text-white'
                                      : 'text-[#5A657D] hover:text-[#14182B]'
                                  }`}
                                >
                                  {tierLabels[t].short}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </PhoneFrame>

          {/* ================= PHONE MOCKUP 4: MY GARAGE, LIVE TRACKING & HISTORY ================= */}
          <PhoneFrame
            screenCode="SCR-04"
            screenTitle={isAr ? 'كراجي، التتبع المباشر والسجل' : 'Mon Garage, Suivi Live & Historique'}
            screenSubtitle={
              isAr
                ? 'إدارة عدة سيارات (بنزين/ديزل/GPL) + خريطة السطحة + أرشيف الصيانة'
                : 'Multi-véhicules (Essence/Diesel/GPL) + carte live + carnet digital'
            }
            lang={lang}
            darkStatus={true}
          >
            {/* Dark Navy Header + Segmented Switcher */}
            <div className="bg-[#1E223D] text-white px-4 pt-3 pb-4">
              <h4 className="text-sm font-bold mb-3">
                {garageTab === 'garage'
                  ? isAr
                    ? 'كراجي — سياراتي المسجلة'
                    : 'Mon Garage — Mes véhicules'
                  : garageTab === 'tracking'
                    ? isAr
                      ? 'التتبع المباشر للسطحة'
                      : 'Suivi en direct du plateau'
                    : isAr
                      ? 'سجل الصيانة الرقمي'
                      : 'Carnet d’entretien digital'}
              </h4>
              <div className="grid grid-cols-3 gap-1 p-1 bg-white/10 rounded-xl">
                {(
                  [
                    { id: 'garage' as const, label: isAr ? 'كراجي' : 'Garage' },
                    { id: 'tracking' as const, label: isAr ? 'التتبع المباشر' : 'Suivi Live' },
                    { id: 'history' as const, label: isAr ? 'السجل الرقمي' : 'Historique' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => onGarageTabChange(tab.id)}
                    className={`py-2 text-[11px] font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                      garageTab === tab.id
                        ? 'bg-[#E85A50] text-white'
                        : 'text-white/75 hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="p-3.5 space-y-3">
              {/* TAB 1: MY GARAGE */}
              {garageTab === 'garage' && (
                <>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#14182B]">
                      {isAr ? `${vehicles.length} سيارات مضافة` : `${vehicles.length} véhicules enregistrés`}
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowAddCar((v) => !v)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#E85A50] hover:text-[#D1473D] cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      {isAr ? 'إضافة سيارة' : 'Ajouter'}
                    </button>
                  </div>

                  {showAddCar && (
                    <div className="rounded-xl bg-white border border-[#192A57]/30 p-3 space-y-2">
                      <input
                        type="text"
                        value={newCarName}
                        onChange={(e) => setNewCarName(e.target.value)}
                        placeholder={isAr ? 'مثال: Dacia Sandero Stepway 2022' : 'Ex : Dacia Sandero Stepway 2022'}
                        className="w-full h-9 px-3 rounded-lg bg-[#F7F8FA] border border-[#E2E7F0] text-xs text-[#14182B]"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={newCarPlate}
                          onChange={(e) => setNewCarPlate(e.target.value)}
                          placeholder="09142-122-31"
                          dir="ltr"
                          className="h-9 px-3 rounded-lg bg-[#F7F8FA] border border-[#E2E7F0] text-xs font-mono text-[#14182B]"
                        />
                        <select
                          value={newCarFuel}
                          onChange={(e) => setNewCarFuel(e.target.value as 'gpl' | 'essence' | 'diesel')}
                          className="h-9 px-2 rounded-lg bg-[#F7F8FA] border border-[#E2E7F0] text-xs text-[#14182B]"
                        >
                          <option value="gpl">{isAr ? 'بنزين + GPL' : 'Essence + GPL'}</option>
                          <option value="essence">{isAr ? 'بنزين' : 'Essence'}</option>
                          <option value="diesel">{isAr ? 'ديزل' : 'Diesel'}</option>
                        </select>
                      </div>
                      <button
                        type="button"
                        disabled={savingVehicle || !newCarName.trim()}
                        onClick={handleAddCar}
                        className="w-full h-9 rounded-lg bg-[#192A57] disabled:opacity-50 text-white text-xs font-semibold cursor-pointer inline-flex items-center justify-center gap-1.5"
                      >
                        {savingVehicle && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
                        {isAr ? 'حفظ في كراجي' : 'Enregistrer dans Mon Garage'}
                      </button>
                    </div>
                  )}

                  {vehiclesError && (
                    <div
                      role="alert"
                      className="rounded-xl bg-[#E85A50]/10 border border-[#E85A50]/30 p-2.5 flex items-center justify-between gap-2 text-[11px] text-[#B91C1C]"
                    >
                      <span className="inline-flex items-center gap-1.5 min-w-0">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span className="truncate">{vehiclesError}</span>
                      </span>
                      <button
                        type="button"
                        onClick={loadVehicles}
                        className="font-bold underline shrink-0 cursor-pointer"
                      >
                        {isAr ? 'إعادة' : 'Réessayer'}
                      </button>
                    </div>
                  )}

                  {vehiclesLoading ? (
                    <div className="py-8 flex flex-col items-center justify-center gap-2 text-xs text-[#5A657D]">
                      <Loader2 className="w-5 h-5 animate-spin text-[#E85A50]" aria-hidden="true" />
                      <span>{isAr ? 'جاري تحميل سياراتك...' : 'Chargement de vos véhicules...'}</span>
                    </div>
                  ) : vehicles.length === 0 ? (
                    <div className="rounded-xl bg-white border border-dashed border-[#CBD5E1] p-5 text-center text-xs text-[#5A657D]">
                      {isAr
                        ? 'لا توجد سيارات مسجلة بعد — اضغط على "إضافة سيارة" للبدء.'
                        : 'Aucun véhicule enregistré — cliquez sur Ajouter.'}
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {vehicles.map((car) => {
                        const active = car.id === activeVehicleId;
                        const isMutating = mutatingVehicleId === car.id;
                        const remainingKm = Math.max(0, car.nextServiceKm - car.mileageKm);
                        return (
                          <div
                            key={car.id}
                            onClick={() => setActiveVehicleId(car.id)}
                            role="button"
                            tabIndex={0}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                setActiveVehicleId(car.id);
                              }
                            }}
                            className={`w-full text-start rounded-xl p-3.5 border transition-all cursor-pointer ${
                              active
                                ? 'bg-[#192A57] text-white border-[#192A57]'
                                : 'bg-white text-[#14182B] border-[#E2E7F0] hover:border-[#192A57]/40'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex items-center gap-2.5">
                                <div
                                  className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                                    active ? 'bg-[#E85A50] text-white' : 'bg-[#F7F8FA] text-[#192A57]'
                                  }`}
                                >
                                  <Car className="w-4 h-4" aria-hidden="true" />
                                </div>
                                <div>
                                  <p className="text-xs font-bold">
                                    {car.name} <span className="font-mono font-normal opacity-75">{car.year}</span>
                                  </p>
                                  <p
                                    className={`text-[11px] flex items-center gap-1 mt-0.5 ${
                                      active ? 'text-white/80' : 'text-[#5A657D]'
                                    }`}
                                  >
                                    <Fuel className="w-3 h-3" aria-hidden="true" />
                                    {car.engine[lang]}
                                  </p>
                                </div>
                              </div>
                              {/* Authentic Algerian Plate Style */}
                              <span
                                dir="ltr"
                                className="px-2 py-0.5 rounded bg-[#FACC15] text-[#14182B] font-mono text-[10px] font-bold tabular-num shrink-0"
                              >
                                {car.plate}
                              </span>
                            </div>

                            <div
                              className={`mt-3 pt-2.5 border-t grid grid-cols-2 gap-2 text-[10px] ${
                                active ? 'border-white/15 text-white/80' : 'border-[#EEF1F6] text-[#5A657D]'
                              }`}
                            >
                              <div>
                                <span className="block opacity-75">{isAr ? 'الفيدونج القادم بعد' : 'Prochaine vidange'}</span>
                                <span className="font-mono font-bold tabular-num text-xs">
                                  {remainingKm.toLocaleString('fr-DZ')} km
                                </span>
                              </div>
                              <div>
                                <span className="block opacity-75">{isAr ? 'المراقبة التقنية' : 'Contrôle technique'}</span>
                                <span className="font-semibold text-xs">{car.controlTechniqueDate[lang]}</span>
                              </div>
                            </div>

                            {/* Quick CRUD actions (PATCH mileage & DELETE vehicle) */}
                            <div
                              className={`mt-2.5 pt-2 border-t flex items-center justify-between gap-2 text-[10px] ${
                                active ? 'border-white/15' : 'border-[#EEF1F6]'
                              }`}
                            >
                              <button
                                type="button"
                                disabled={isMutating}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleBumpMileage(car);
                                }}
                                className={`inline-flex items-center gap-1 font-semibold cursor-pointer disabled:opacity-50 ${
                                  active ? 'text-[#F4A09A] hover:text-white' : 'text-[#192A57] hover:text-[#E85A50]'
                                }`}
                              >
                                <Gauge className="w-3 h-3" aria-hidden="true" />
                                {isAr ? '+1,000 كم (تحديث العداد)' : '+1 000 km'}
                              </button>
                              <button
                                type="button"
                                disabled={isMutating}
                                aria-label={isAr ? `حذف ${car.name}` : `Supprimer ${car.name}`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleDeleteCar(car.id);
                                }}
                                className={`inline-flex items-center gap-1 font-semibold cursor-pointer disabled:opacity-50 ${
                                  active ? 'text-white/70 hover:text-[#F4A09A]' : 'text-[#5A657D] hover:text-[#E85A50]'
                                }`}
                              >
                                <Trash2 className="w-3 h-3" aria-hidden="true" />
                                {isAr ? 'حذف' : 'Retirer'}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </>
              )}

              {/* TAB 2: LIVE MAP TRACKING */}
              {garageTab === 'tracking' && (
                <>
                  {/* Stylized Algiers Live Tracking Map */}
                  <div className="relative h-48 rounded-2xl overflow-hidden border border-[#D8DFE9] bg-[#E5EDF7]">
                    <svg viewBox="0 0 320 180" className="w-full h-full" aria-hidden="true">
                      <rect width="320" height="180" fill="#E5EDF7" />
                      {/* Mediterranean Bay accent at top */}
                      <path d="M0 0 H320 V24 Q240 36 160 22 T0 30 Z" fill="#C7D9F0" />
                      {/* Road network */}
                      <path d="M18 140 Q105 92 195 72 T300 32" stroke="#FFFFFF" strokeWidth="9" fill="none" />
                      <path d="M90 180 L135 28" stroke="#FFFFFF" strokeWidth="6" fill="none" />
                      <path d="M0 105 L320 120" stroke="#FFFFFF" strokeWidth="5" fill="none" />
                      {/* Active coral route line */}
                      <path
                        d="M48 112 Q125 84 215 62 T268 38"
                        stroke="#E85A50"
                        strokeWidth="4"
                        strokeDasharray="6 4"
                        fill="none"
                      />
                      {/* Destination Workshop Pin */}
                      <circle cx="268" cy="38" r="8" fill="#192A57" />
                      <circle cx="268" cy="38" r="3" fill="#FFFFFF" />
                      {/* Tow Truck Live Position */}
                      <circle cx={truckCoords.x} cy={truckCoords.y} r="13" fill="#E85A50" fillOpacity="0.22" />
                      <circle cx={truckCoords.x} cy={truckCoords.y} r="7" fill="#E85A50" stroke="#FFFFFF" strokeWidth="2" />
                    </svg>

                    <div className="absolute top-2.5 inset-x-2.5 flex items-center justify-between gap-2">
                      <div className="bg-[#1E223D]/95 text-white rounded-lg px-2.5 py-1 text-[10px] font-semibold flex items-center gap-1.5">
                        <Clock className="w-3 h-3 text-[#E85A50]" aria-hidden="true" />
                        <span className="font-mono tabular-num">
                          {isAr
                            ? `الوصول: ${trackingSteps[trackingStage].eta}`
                            : `Arrivée : ${trackingSteps[trackingStage].eta}`}
                        </span>
                      </div>
                      <div className="bg-white/95 text-[#14182B] rounded-lg px-2 py-1 text-[10px] font-semibold border border-[#E2E7F0]">
                        {isAr ? 'وهران - بئر الجير' : 'Oran - Bir El Djir'}
                      </div>
                    </div>

                    {/* Interactive Stage Simulator inside Map */}
                    <div className="absolute bottom-2 inset-x-2 grid grid-cols-4 gap-1 bg-white/95 backdrop-blur-sm p-1 rounded-xl border border-[#E2E7F0]">
                      {trackingSteps.map((st, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setTrackingStage(idx as 0 | 1 | 2 | 3)}
                          className={`py-1 px-1 rounded-lg text-[9px] font-bold transition-colors cursor-pointer truncate ${
                            trackingStage === idx
                              ? 'bg-[#E85A50] text-white'
                              : idx < trackingStage
                                ? 'bg-[#0F8A5F]/12 text-[#0F8A5F]'
                                : 'text-[#5A657D] hover:bg-[#F7F8FA]'
                          }`}
                        >
                          {st.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Driver Card */}
                  <div className="rounded-xl bg-white border border-[#E2E7F0] p-3.5">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-xl overflow-hidden shrink-0 border border-[#E2E7F0]">
                        <ResilientImage
                          src={IMAGES.driverAvatar}
                          alt={isAr ? 'أحمد بن علي — سائق سطحة عباس أوطو' : 'Ahmed Benali — Chauffeur plateau ABBAS AUTO'}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-xs font-bold text-[#14182B]">
                            {isAr ? 'أحمد بن علي' : 'Ahmed Benali'}
                          </p>
                          <span className="font-mono text-[11px] font-bold text-[#D97706] tabular-num">
                            4.9 ★
                          </span>
                        </div>
                        <p className="text-[11px] text-[#5A657D] mt-0.5">
                          {isAr ? 'سطحة هيدروليكية Isuzu · لوحة 04192-319-31' : 'Plateau hydraulique Isuzu · 04192-319-31'}
                        </p>
                        <p className="text-[11px] font-mono text-[#192A57] font-semibold mt-0.5 tabular-num" dir="ltr">
                          +213 554 12 89 04
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 mt-3">
                      <button
                        type="button"
                        onClick={() =>
                          setDriverNotice(
                            isAr
                              ? 'جاري الاتصال بالسائق أحمد (+213 554 12 89 04)...'
                              : 'Appel vers Ahmed (+213 554 12 89 04)...'
                          )
                        }
                        className="h-10 rounded-xl bg-[#192A57] hover:bg-[#1E223D] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Phone className="w-3.5 h-3.5" aria-hidden="true" />
                        {isAr ? 'اتصال بالسائق' : 'Appeler'}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setDriverNotice(
                            isAr
                              ? 'تم نسخ رابط التتبع المباشر (abbasauto.dz/track) للمشاركة.'
                              : 'Lien de suivi en direct (abbasauto.dz/track) copié.'
                          )
                        }
                        className="h-10 rounded-xl bg-[#F7F8FA] hover:bg-[#E6EAF2] text-[#14182B] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
                        {isAr ? 'مشاركة المسار' : 'Partager'}
                      </button>
                    </div>
                    {driverNotice && (
                      <p className="text-[11px] text-[#0F8A5F] font-medium mt-2.5 text-center">
                        {driverNotice}
                      </p>
                    )}
                  </div>

                  {/* Pickup / Dropoff Summary */}
                  <div className="rounded-xl bg-white border border-[#E2E7F0] p-3 text-xs space-y-2">
                    <div className="flex items-start gap-2">
                      <MapPin className="w-3.5 h-3.5 text-[#E85A50] shrink-0 mt-0.5" aria-hidden="true" />
                      <div>
                        <p className="text-[10px] text-[#5A657D]">{isAr ? 'نقطة الاستلام' : 'Prise en charge'}</p>
                        <p className="font-semibold text-[#14182B]">
                          {isAr ? 'وهران - بئر الجير (طريق الألفية 31)' : 'Oran - Bir El Djir (Millénium 31)'}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-start gap-2 pt-2 border-t border-[#EEF1F6]">
                      <MapPin className="w-3.5 h-3.5 text-[#192A57] shrink-0 mt-0.5" aria-hidden="true" />
                      <div>
                        <p className="text-[10px] text-[#5A657D]">{isAr ? 'الوجهة المعتمدة' : 'Atelier destination'}</p>
                        <p className="font-semibold text-[#14182B]">
                          {isAr ? 'ورشة عباس أوطو — بئر الجير، وهران (31)' : 'Atelier ABBAS AUTO — Bir El Djir, Oran (31)'}
                        </p>
                      </div>
                    </div>
                  </div>
                </>
              )}

              {/* TAB 3: DIGITAL MAINTENANCE HISTORY */}
              {garageTab === 'history' && (
                <div className="space-y-2.5">
                  <div className="rounded-xl bg-[#192A57] text-white p-3.5 flex items-center justify-between">
                    <div>
                      <p className="text-[10px] text-white/70">
                        {isAr ? 'إجمالي الصيانة الموثّقة (2026)' : 'Total entretien vérifié (2026)'}
                      </p>
                      <p className="text-lg font-bold font-mono tabular-num mt-0.5">
                        {formatDzd(37400, lang)}
                      </p>
                    </div>
                    <FileText className="w-6 h-6 text-[#E85A50]" aria-hidden="true" />
                  </div>

                  {HISTORY_RECORDS.map((rec) => {
                    const isOpen = expandedInvoice === rec.id;
                    return (
                      <div
                        key={rec.id}
                        className="rounded-xl bg-white border border-[#E2E7F0] overflow-hidden"
                      >
                        <button
                          type="button"
                          onClick={() => setExpandedInvoice(isOpen ? '' : rec.id)}
                          className="w-full p-3 text-start flex items-center justify-between gap-2 cursor-pointer"
                        >
                          <div className="min-w-0">
                            <p className="text-[10px] text-[#5A657D]">
                              {rec.date[lang]} · {rec.vehicleName}
                            </p>
                            <p className="text-xs font-bold text-[#14182B] truncate mt-0.5">
                              {rec.service[lang]}
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <span className="font-mono text-xs font-bold text-[#192A57] tabular-num">
                              {formatDzd(rec.totalDzd, lang)}
                            </span>
                            <ChevronDown
                              className={`w-3.5 h-3.5 text-[#5A657D] transition-transform ${
                                isOpen ? 'rotate-180' : ''
                              }`}
                              aria-hidden="true"
                            />
                          </div>
                        </button>
                        {isOpen && (
                          <div className="px-3 pb-3 pt-2 border-t border-[#EEF1F6] bg-[#FAFBFD] text-[11px] space-y-1.5">
                            <div className="flex justify-between">
                              <span className="text-[#5A657D]">{isAr ? 'الشريك' : 'Partenaire'}</span>
                              <span className="font-medium text-[#14182B]">{rec.garage[lang]}</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-[#5A657D]">{isAr ? 'فئة القطع' : 'Gamme'}</span>
                              <span className="font-medium text-[#14182B]">{rec.tierLabel[lang]}</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-[#5A657D]">{isAr ? 'العداد' : 'Kilométrage'}</span>
                              <span className="font-mono tabular-num text-[#14182B]">
                                {rec.mileageKm.toLocaleString('fr-DZ')} km
                              </span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-[#5A657D]">{isAr ? 'الدفع' : 'Paiement'}</span>
                              <span className="font-medium text-[#0F8A5F]">{rec.paymentMethod[lang]}</span>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </PhoneFrame>
        </div>
      </div>
    </section>
  );
}
