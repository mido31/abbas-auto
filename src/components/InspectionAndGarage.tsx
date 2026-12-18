import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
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
  CreditCard,
  ExternalLink,
  Camera,
  RefreshCw,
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
  createChargilyCheckout,
  getChargilyCheckoutStatus,
  getVehicles,
  createVehicle,
  updateVehicle,
  deleteVehicle,
  uploadPhoto,
  type ChargilyCheckoutRecord,
  type ChargilyMethod,
} from '../services/apiService';
import {
  addFirestoreVehicle,
  createFirestoreInspection,
  deleteFirestoreVehicle,
  saveFirestorePaymentLog,
  subscribeOwnerRequests,
  subscribeUserInspections,
  subscribeUserVehicles,
  updateFirestoreInspection,
  updateFirestoreVehicleMileage,
  type FirestoreInspectionReport,
  type FirestoreServiceRequest,
} from '../services/firestoreService';
import { useAuth } from '../context/AuthContext';
import { calculateDistanceKm, estimateEtaMinutes } from '../utils/geo';
import { compressImageFileToDataUrl } from '../utils/imageUpload';
import { LiveTrackingMap } from './LiveGoogleMap';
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
  const [quotePayMethod, setQuotePayMethod] = useState<ChargilyMethod>('edahabia');
  const [quotePaying, setQuotePaying] = useState(false);
  const [quoteSyncing, setQuoteSyncing] = useState(false);
  const [quoteCheckout, setQuoteCheckout] = useState<ChargilyCheckoutRecord | null>(null);
  const [quotePayNotice, setQuotePayNotice] = useState<string | null>(null);
  const [checkingQuotePay, setCheckingQuotePay] = useState(false);
  const [firestoreInspections, setFirestoreInspections] = useState<FirestoreInspectionReport[]>([]);
  const [inspectionPhotoUrl, setInspectionPhotoUrl] = useState<string>('');
  const [uploadingInspectionPhoto, setUploadingInspectionPhoto] = useState(false);
  const inspectionPhotoInputRef = useRef<HTMLInputElement | null>(null);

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

  const { user, authReady } = useAuth();
  const [liveRequests, setLiveRequests] = useState<FirestoreServiceRequest[]>([]);
  const [trackingStage, setTrackingStage] = useState<0 | 1 | 2 | 3>(1);
  const [driverNotice, setDriverNotice] = useState<string | null>(null);
  const [expandedInvoice, setExpandedInvoice] = useState<string>(HISTORY_RECORDS[0].id);

  const loadLocalVehicles = useCallback(async () => {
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
    if (!authReady) return;
    if (!user) {
      setLiveRequests([]);
      setFirestoreInspections([]);
      void loadLocalVehicles();
      return;
    }

    setVehiclesLoading(true);
    setVehiclesError(null);
    const unsubVehicles = subscribeUserVehicles(
      user.uid,
      (list) => {
        setVehicles(list);
        setVehiclesLoading(false);
        if (list.length > 0) {
          setActiveVehicleId((curr) => (list.some((v) => v.id === curr) ? curr : list[0].id));
        }
      },
      (err) => {
        setVehiclesError(err.message);
        setVehiclesLoading(false);
      }
    );

    const unsubRequests = subscribeOwnerRequests(user.uid, (reqs) => {
      setLiveRequests(reqs);
    });

    const unsubInspections = subscribeUserInspections(user.uid, (reports) => {
      setFirestoreInspections(reports);
      const latest = reports[0];
      if (latest) {
        try {
          const parsedTiers = JSON.parse(latest.selectedTiersJson) as Record<string, PartTier>;
          if (parsedTiers && typeof parsedTiers === 'object' && Object.keys(parsedTiers).length > 0) {
            setSelectedTiers((prev) => ({ ...prev, ...parsedTiers }));
          }
        } catch {
          // Ignore malformed JSON
        }
        try {
          const parsedOpt = JSON.parse(latest.optionalIncludedJson) as Record<string, boolean>;
          if (parsedOpt && typeof parsedOpt === 'object') {
            setOptionalIncluded((prev) => ({ ...prev, ...parsedOpt }));
          }
        } catch {
          // Ignore malformed JSON
        }
        if (latest.photoUrl) setInspectionPhotoUrl(latest.photoUrl);
        setQuoteApproved(latest.status === 'approved' || latest.status === 'paid');
      }
    });

    return () => {
      unsubVehicles();
      unsubRequests();
      unsubInspections();
    };
  }, [authReady, user, loadLocalVehicles]);

  const activeInspection = firestoreInspections[0] || null;
  const activeQuoteRef = activeInspection?.reference || '#REP-884';
  const activeQuoteGarage =
    activeInspection?.garageName ||
    (isAr ? 'ورشة عباس أوطو — بئر الجير، وهران' : 'Atelier ABBAS AUTO — Bir El Djir, Oran');
  const activeQuoteVehicle = activeInspection?.vehicleName || 'Renault Symbol 2019 · 114,200 km · GPL';
  const activeQuotePaid = activeInspection?.status === 'paid' || quoteCheckout?.status === 'paid';

  // Calculate Inspection Quote Total live
  const computeQuoteTotals = (
    tiers: Record<string, PartTier>,
    optional: Record<string, boolean>
  ) => {
    const active = INSPECTION_ITEMS.filter((item) => item.mandatory || optional[item.id]);
    const parts = active.reduce(
      (sum, item) => sum + item.tiers[tiers[item.id] || 'adaptable'].priceDzd,
      0
    );
    const labor = active.reduce((sum, item) => sum + item.laborDzd, 0);
    return { parts, labor, grand: parts + labor };
  };

  const { parts: partsTotalDzd, labor: laborTotalDzd, grand: grandTotalDzd } = computeQuoteTotals(
    selectedTiers,
    optionalIncluded
  );

  const handleWorkshopPhotoUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingInspectionPhoto(true);
    setQuotePayNotice(null);
    try {
      const compressed = await compressImageFileToDataUrl(file);
      const uploaded = await uploadPhoto(compressed);
      setInspectionPhotoUrl(uploaded.url);
      if (user && activeInspection) {
        await updateFirestoreInspection(activeInspection.id, { photoUrl: uploaded.url });
      }
    } catch (err) {
      setQuotePayNotice(
        err instanceof Error
          ? err.message
          : isAr
            ? 'تعذر رفع صورة الورشة.'
            : 'Impossible d’envoyer la photo atelier.'
      );
    } finally {
      setUploadingInspectionPhoto(false);
    }
  };

  const syncSelectionToFirestore = (
    nextTiers: Record<string, PartTier>,
    nextOptional: Record<string, boolean>
  ) => {
    if (!user || !activeInspection || activeInspection.status === 'paid') return;
    const totals = computeQuoteTotals(nextTiers, nextOptional);
    void updateFirestoreInspection(activeInspection.id, {
      selectedTiersJson: JSON.stringify(nextTiers),
      optionalIncludedJson: JSON.stringify(nextOptional),
      partsTotalDzd: totals.parts,
      laborTotalDzd: totals.labor,
      grandTotalDzd: totals.grand,
    }).catch(() => {});
  };

  const handleApproveQuote = async () => {
    setQuoteSyncing(true);
    setQuoteCheckout(null);
    setQuotePayNotice(null);
    try {
      if (user) {
        if (activeInspection) {
          await updateFirestoreInspection(activeInspection.id, {
            selectedTiersJson: JSON.stringify(selectedTiers),
            optionalIncludedJson: JSON.stringify(optionalIncluded),
            partsTotalDzd,
            laborTotalDzd,
            grandTotalDzd,
            status: 'approved',
          });
        } else {
          const created = await createFirestoreInspection({
            ownerId: user.uid,
            ownerName: user.displayName || 'ABBAS AUTO Client',
            vehicleName: vehicles[0]?.name || 'Renault Symbol 2019',
            garageName: isAr
              ? 'ورشة عباس أوطو — بئر الجير، وهران'
              : 'Atelier ABBAS AUTO — Bir El Djir, Oran',
            photoUrl: inspectionPhotoUrl,
            selectedTiersJson: JSON.stringify(selectedTiers),
            optionalIncludedJson: JSON.stringify(optionalIncluded),
            partsTotalDzd,
            laborTotalDzd,
            grandTotalDzd,
          });
          await updateFirestoreInspection(created.id, { status: 'approved' });
        }
      }
      setQuoteApproved(true);
    } catch (err) {
      setQuotePayNotice(
        err instanceof Error
          ? err.message
          : isAr
            ? 'تعذر مزامنة الموافقة مع قاعدة البيانات.'
            : 'Impossible de synchroniser l’approbation.'
      );
    } finally {
      setQuoteSyncing(false);
    }
  };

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
      if (user) {
        const addedId = await addFirestoreVehicle(user.uid, {
          name: newCarName.trim(),
          plate: newCarPlate.trim() || undefined,
          fuel: newCarFuel,
        });
        setActiveVehicleId(addedId);
      } else {
        const added = await createVehicle({
          name: newCarName.trim(),
          plate: newCarPlate.trim() || undefined,
          fuel: newCarFuel,
        });
        setVehicles((prev) => [added, ...prev]);
        setActiveVehicleId(added.id);
      }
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
      if (user) {
        await updateFirestoreVehicleMileage(car.id, car.mileageKm + 1000);
      } else {
        const updated = await updateVehicle(car.id, { mileageKm: car.mileageKm + 1000 });
        setVehicles((prev) => prev.map((v) => (v.id === car.id ? updated : v)));
      }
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
      if (user) {
        await deleteFirestoreVehicle(id);
      } else {
        await deleteVehicle(id);
        setVehicles((prev) => {
          const next = prev.filter((v) => v.id !== id);
          if (activeVehicleId === id && next.length > 0) {
            setActiveVehicleId(next[0].id);
          }
          return next;
        });
      }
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

  const activeLiveReq = liveRequests.find((r) => r.status !== 'cancelled') || null;

  const simulatedDriverCoords = [
    { lat: 35.7025, lng: -0.598 },
    { lat: 35.713, lng: -0.578 },
    { lat: 35.7225, lng: -0.5624 },
    { lat: 35.7365, lng: -0.542 },
  ][trackingStage];

  const liveDriverPos = activeLiveReq
    ? { lat: activeLiveReq.driverLat, lng: activeLiveReq.driverLng }
    : simulatedDriverCoords;

  const livePickupPos = activeLiveReq
    ? { lat: activeLiveReq.pickupLat, lng: activeLiveReq.pickupLng }
    : { lat: 35.7225, lng: -0.5624 };

  const liveWorkshopPos = activeLiveReq
    ? { lat: activeLiveReq.dropoffLat, lng: activeLiveReq.dropoffLng }
    : { lat: 35.7365, lng: -0.542 };

  const liveDistanceKm = activeLiveReq
    ? calculateDistanceKm(
        liveDriverPos,
        activeLiveReq.status === 'awaiting_approval' ? liveWorkshopPos : livePickupPos
      )
    : null;

  const liveEtaMinutes =
    liveDistanceKm !== null ? estimateEtaMinutes(liveDistanceKm) : null;

  const liveUpdatedLabel = activeLiveReq?.updatedAt?.toDate
    ? activeLiveReq.updatedAt.toDate().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
    : null;

  return (
    <section id="inspection-garage" className="py-12 md:py-16">
      <div className="max-w-[1200px] mx-auto px-5 sm:px-6">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.12 }}
          transition={{ duration: 0.36, ease: [0.16, 1, 0.3, 1] }}
          className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-9"
        >
          <div>
            <p className="text-xs font-semibold text-[#E85A50] tracking-[0.04em]">
              {isAr ? '02. الورشة الذكية والمتابعة' : '02. Atelier digital & Suivi'}
            </p>
            <h2 className="font-display text-2xl md:text-3xl font-extrabold text-[#111528] mt-1">
              {isAr
                ? 'تقرير الفحص الرقمي، كراجي والتتبع المباشر'
                : 'Devis d’inspection, Mon Garage & Suivi Live'}
            </h2>
            <p className="text-sm text-[#5A657D] mt-1.5 max-w-2xl leading-relaxed">
              {isAr
                ? 'اختر مستوى قطع الغيار ووافق بضغطة واحدة، أو تابع مسار السطحة وأدر سياراتك المسجلة.'
                : 'Comparez les gammes de pièces, validez votre devis en 1 clic et suivez votre dépannage en direct.'}
            </p>
          </div>
          <span className="text-xs font-medium text-[#5A657D] whitespace-nowrap shrink-0">
            {isAr ? 'متزامن لحظياً مع الورشة' : 'Synchronisé en direct avec l’atelier'}
          </span>
        </motion.div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-stretch">
          {/* ================= LEFT COLUMN: DIGITAL INSPECTION REPORT ================= */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.08 }}
            transition={{ duration: 0.38, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6 w-full"
          >
          <PhoneFrame
            screenTitle={isAr ? 'تقرير الفحص الرقمي والموافقة' : 'Rapport d’Inspection & Devis'}
            lang={lang}
            darkStatus={true}
            bottomBar={
              <div className="p-3.5 bg-white border-t border-[#111528]/[0.08] space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#5A657D]">
                    {isAr
                      ? `القطع (${formatDzd(partsTotalDzd, lang)}) + اليد العاملة (${formatDzd(laborTotalDzd, lang)})`
                      : `Pièces (${formatDzd(partsTotalDzd, lang)}) + MO (${formatDzd(laborTotalDzd, lang)})`}
                  </span>
                  <span className="font-mono font-bold text-sm text-[#111528] tabular-num">
                    {formatDzd(grandTotalDzd, lang)}
                  </span>
                </div>

                {!quoteApproved ? (
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.97 }}
                    disabled={quoteSyncing}
                    onClick={() => void handleApproveQuote()}
                    className="btn-coral-glow w-full h-11 rounded-xl disabled:opacity-60 text-white text-xs font-bold cursor-pointer inline-flex items-center justify-center gap-1.5"
                  >
                    {quoteSyncing ? (
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <Check className="w-4 h-4" aria-hidden="true" />
                    )}
                    {isAr
                      ? 'الموافقة بضغطة واحدة والبدء بالصيانة'
                      : 'Approuver en 1 tap et lancer l’atelier'}
                  </motion.button>
                ) : activeQuotePaid ? (
                  <div className="w-full py-2.5 px-3 rounded-xl bg-[#0F8A5F]/12 border border-[#0F8A5F]/30 text-[#0F8A5F] text-xs font-bold text-center inline-flex items-center justify-center gap-1.5">
                    <Check className="w-4 h-4" aria-hidden="true" />
                    <span>
                      {isAr
                        ? `تم اعتماد ودفع الفاتورة ${activeQuoteRef} عبر Chargily Pay`
                        : `Devis ${activeQuoteRef} approuvé et payé via Chargily Pay`}
                    </span>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-[#0F8A5F] inline-flex items-center gap-1">
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        {isAr
                          ? `تم اعتماد ${activeQuoteRef}${activeInspection ? ' (مُزامن)' : ''}`
                          : `Devis ${activeQuoteRef} approuvé`}
                      </span>
                      <div className="inline-flex rounded-lg bg-[#F7F8FA] p-0.5 border border-[#E2E7F0]">
                        {(['edahabia', 'cib'] as const).map((m) => (
                          <button
                            key={m}
                            type="button"
                            onClick={() => setQuotePayMethod(m)}
                            className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase cursor-pointer ${
                              quotePayMethod === m
                                ? 'bg-[#192A57] text-white'
                                : 'text-[#5A657D]'
                            }`}
                          >
                            {m}
                          </button>
                        ))}
                      </div>
                    </div>

                    {quoteCheckout?.checkoutUrl ? (
                      <div className="space-y-1.5">
                        <a
                          href={quoteCheckout.checkoutUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="w-full h-10 rounded-xl bg-[#0F8A5F] hover:bg-[#0C714E] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
                        >
                          <CreditCard className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>
                            {isAr ? 'فتح صفحة الدفع Chargily Pay' : 'Ouvrir Chargily Pay'}
                          </span>
                          <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                        </a>
                        <button
                          type="button"
                          disabled={checkingQuotePay}
                          onClick={async () => {
                            setCheckingQuotePay(true);
                            try {
                              const latest = await getChargilyCheckoutStatus(
                                quoteCheckout.checkoutId
                              );
                              setQuoteCheckout(latest);
                              if (user) {
                                void saveFirestorePaymentLog(user.uid, latest).catch(() => {});
                              }
                              if (latest.status === 'paid' && user && activeInspection) {
                                await updateFirestoreInspection(activeInspection.id, {
                                  status: 'paid',
                                });
                              }
                            } finally {
                              setCheckingQuotePay(false);
                            }
                          }}
                          className="w-full h-8 rounded-lg bg-[#F7F8FA] border border-[#E2E7F0] hover:border-[#192A57] text-[#14182B] text-[10px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <RefreshCw
                            className={`w-3 h-3 ${checkingQuotePay ? 'animate-spin' : ''}`}
                            aria-hidden="true"
                          />
                          <span>
                            {isAr ? 'تحديث حالة الدفع' : 'Vérifier le paiement'}
                          </span>
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={quotePaying}
                        onClick={async () => {
                          setQuotePaying(true);
                          setQuotePayNotice(null);
                          try {
                            const session = await createChargilyCheckout({
                              orderId: activeInspection?.id || 'rep-884',
                              orderReference: activeQuoteRef,
                              amountDzd: grandTotalDzd,
                              paymentMethod: quotePayMethod,
                              description: `ABBAS AUTO Atelier · ${activeQuoteRef}`,
                              locale: lang,
                            });
                            setQuoteCheckout(session);
                            try {
                              sessionStorage.setItem('abbas_last_checkout_id', session.checkoutId);
                              if (activeInspection?.id) {
                                sessionStorage.setItem(
                                  'abbas_last_inspection_id',
                                  activeInspection.id
                                );
                              }
                            } catch {
                              // Ignore storage restrictions
                            }
                            if (user) {
                              void saveFirestorePaymentLog(user.uid, session).catch(() => {});
                            }
                          } catch (err) {
                            setQuotePayNotice(
                              err instanceof Error
                                ? err.message
                                : isAr
                                  ? 'أضف CHARGILY_SECRET_KEY في إعدادات الخادم لتفعيل الدفع.'
                                  : 'Ajoutez CHARGILY_SECRET_KEY dans les secrets serveur.'
                            );
                          } finally {
                            setQuotePaying(false);
                          }
                        }}
                        className="w-full h-10 rounded-xl bg-[#192A57] hover:bg-[#1E223D] disabled:opacity-60 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        {quotePaying ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                        ) : (
                          <CreditCard className="w-3.5 h-3.5 text-[#E85A50]" aria-hidden="true" />
                        )}
                        <span>
                          {isAr
                            ? `دفع عبر Chargily (${quotePayMethod === 'edahabia' ? 'الذهبية' : 'CIB'})`
                            : `Payer via Chargily (${quotePayMethod.toUpperCase()})`}
                        </span>
                      </button>
                    )}

                    {quotePayNotice && (
                      <p className="text-[10px] text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5 leading-snug">
                        {quotePayNotice}
                      </p>
                    )}
                  </div>
                )}
              </div>
            }
          >
            {/* Dark Header + Certified Garage Banner */}
            <div className="surface-hero text-white px-5 pt-4 pb-5">
              <input
                ref={inspectionPhotoInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                capture="environment"
                onChange={handleWorkshopPhotoUpload}
                className="hidden"
              />
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[11px] text-[#F6A59E] font-medium truncate">
                    {activeQuotePaid
                      ? isAr
                        ? `مدفوع · ${activeQuoteRef}`
                        : `Payé · ${activeQuoteRef}`
                      : quoteApproved
                        ? isAr
                          ? `معتمد · قيد التنفيذ (${activeQuoteRef})`
                          : `Approuvé · En cours (${activeQuoteRef})`
                        : isAr
                          ? `بانتظار الموافقة · ${activeQuoteRef}${activeInspection ? ' · حي' : ''}`
                          : `En attente · ${activeQuoteRef}${activeInspection ? ' · Live' : ''}`}
                  </p>
                  <h4 className="font-display text-sm font-bold mt-0.5 truncate">{activeQuoteGarage}</h4>
                </div>
                <button
                  type="button"
                  disabled={uploadingInspectionPhoto}
                  onClick={() => inspectionPhotoInputRef.current?.click()}
                  title={isAr ? 'رفع صورة حقيقية من الورشة' : 'Importer une vraie photo atelier'}
                  className="relative w-12 h-12 rounded-lg overflow-hidden border border-white/25 shrink-0 cursor-pointer group"
                >
                  <ResilientImage
                    src={inspectionPhotoUrl || IMAGES.garageInspection}
                    alt={
                      isAr
                        ? 'فني الورشة المعتمدة من عباس أوطو يفحص المركبة رقمياً على الرافعة'
                        : 'Technicien de l’atelier certifié ABBAS AUTO lors de l’inspection digitale sur pont'
                    }
                    className="w-full h-full object-cover"
                  />
                  <span className="absolute inset-0 bg-[#1E223D]/55 flex items-center justify-center opacity-85 group-hover:opacity-100 transition-opacity">
                    {uploadingInspectionPhoto ? (
                      <Loader2 className="w-4 h-4 animate-spin text-white" aria-hidden="true" />
                    ) : (
                      <Camera className="w-4 h-4 text-white" aria-hidden="true" />
                    )}
                  </span>
                </button>
              </div>
              <p className="text-[11px] text-white/70 mt-2 font-mono tabular-num truncate">
                {activeQuoteVehicle}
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
                                  if (activeQuotePaid) return;
                                  const nextTiers = { ...selectedTiers, [item.id]: t };
                                  setSelectedTiers(nextTiers);
                                  if (!activeInspection) setQuoteApproved(false);
                                  syncSelectionToFirestore(nextTiers, optionalIncluded);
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
                              if (activeQuotePaid) return;
                              const nextOptional = {
                                ...optionalIncluded,
                                [item.id]: !optionalIncluded[item.id],
                              };
                              setOptionalIncluded(nextOptional);
                              if (!activeInspection) setQuoteApproved(false);
                              syncSelectionToFirestore(selectedTiers, nextOptional);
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
                                    if (activeQuotePaid) return;
                                    const nextTiers = { ...selectedTiers, [item.id]: t };
                                    setSelectedTiers(nextTiers);
                                    if (!activeInspection) setQuoteApproved(false);
                                    syncSelectionToFirestore(nextTiers, optionalIncluded);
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
          </motion.div>

          {/* ================= RIGHT COLUMN: MY GARAGE, LIVE TRACKING & HISTORY ================= */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.08 }}
            transition={{ duration: 0.38, delay: 0.06, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6 w-full"
          >
          <PhoneFrame
            screenTitle={isAr ? 'كراجي، التتبع المباشر والسجل' : 'Mon Garage, Suivi Live & Historique'}
            lang={lang}
            darkStatus={true}
          >
            {/* Dark Navy Header + Animated Segmented Switcher */}
            <div className="surface-hero text-white px-5 pt-4 pb-5">
              <h4 className="font-display text-sm font-bold mb-3.5">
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
              <div className="grid grid-cols-3 gap-1 p-1 glass-dark rounded-2xl">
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
                    className={`relative py-2 text-[11px] font-semibold rounded-xl transition-colors cursor-pointer whitespace-nowrap min-h-[38px] ${
                      garageTab === tab.id
                        ? 'text-white'
                        : 'text-white/75 hover:text-white'
                    }`}
                  >
                    {garageTab === tab.id && (
                      <motion.span
                        layoutId="garageSubTabActive"
                        transition={{ type: 'spring', stiffness: 440, damping: 34 }}
                        className="absolute inset-0 rounded-xl btn-coral-glow"
                      />
                    )}
                    <span className="relative z-10">{tab.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="p-3.5 space-y-3">
              <AnimatePresence mode="wait">
                <motion.div
                  key={garageTab}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                  className="space-y-3"
                >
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
                        onClick={() => void loadLocalVehicles()}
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
                            className={`w-full text-start rounded-xl p-3.5 border transition-all duration-150 hover:-translate-y-0.5 cursor-pointer ${
                              active
                                ? 'bg-[#192A57] text-white border-[#192A57] shadow-[0_12px_24px_-16px_rgba(25,42,87,0.55)]'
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
                  {/* Live Google Maps Tracking View */}
                  <LiveTrackingMap
                    lang={lang}
                    driverPosition={liveDriverPos}
                    pickupPosition={livePickupPos}
                    workshopPosition={liveWorkshopPos}
                    driverLabel={
                      activeLiveReq?.assignedDriverName ||
                      (isAr ? 'أحمد بن علي — سطحة وهران' : 'Ahmed Benali — Plateau Oran')
                    }
                    pickupLabel={
                      activeLiveReq?.locationLabel ||
                      (isAr ? 'وهران - بئر الجير' : 'Oran - Bir El Djir')
                    }
                    workshopLabel={
                      isAr
                        ? 'ورشة عباس أوطو — بئر الجير'
                        : 'Atelier ABBAS AUTO — Bir El Djir'
                    }
                  />

                  {/* Status Bar + Live GPS Distance/ETA or Stage Simulator */}
                  <div className="rounded-xl bg-white border border-[#E2E7F0] p-2.5 space-y-2">
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-[#14182B]">
                        <Clock className="w-3.5 h-3.5 text-[#E85A50]" aria-hidden="true" />
                        {activeLiveReq && liveEtaMinutes !== null && liveDistanceKm !== null
                          ? isAr
                            ? `${liveEtaMinutes} د · ${liveDistanceKm.toFixed(1)} كم`
                            : `${liveEtaMinutes} min · ${liveDistanceKm.toFixed(1)} km`
                          : isAr
                            ? `الوصول المتوقع: ${trackingSteps[trackingStage].eta}`
                            : `Arrivée estimée : ${trackingSteps[trackingStage].eta}`}
                      </span>
                      <span className="text-[10px] font-mono font-semibold text-[#5A657D] tabular-num" dir="ltr">
                        {activeLiveReq
                          ? liveUpdatedLabel
                            ? `GPS ${liveUpdatedLabel}`
                            : activeLiveReq.reference
                          : isAr
                            ? 'وهران - بئر الجير'
                            : 'Oran - Bir El Djir'}
                      </span>
                    </div>

                    {!activeLiveReq && (
                      <div className="grid grid-cols-4 gap-1 bg-[#F7F8FA] p-1 rounded-lg">
                        {trackingSteps.map((st, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => setTrackingStage(idx as 0 | 1 | 2 | 3)}
                            className={`py-1 px-1 rounded-md text-[9px] font-bold transition-colors cursor-pointer truncate ${
                              trackingStage === idx
                                ? 'bg-[#E85A50] text-white'
                                : idx < trackingStage
                                  ? 'bg-[#0F8A5F]/12 text-[#0F8A5F]'
                                  : 'text-[#5A657D] hover:bg-white'
                            }`}
                          >
                            {st.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Driver Card */}
                  <div className="rounded-xl bg-white border border-[#E2E7F0] p-3.5">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-xl overflow-hidden shrink-0 border border-[#E2E7F0]">
                        <ResilientImage
                          src={IMAGES.driverAvatar}
                          alt={
                            isAr
                              ? 'صورة سائق السطحة الهيدروليكية أحمد بن علي بالزي الرسمي لعباس أوطو'
                              : 'Portrait d’Ahmed Benali, chauffeur de plateau hydraulique ABBAS AUTO en tenue officielle'
                          }
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-xs font-bold text-[#14182B] truncate">
                            {activeLiveReq?.assignedDriverName ||
                              (isAr ? 'أحمد بن علي' : 'Ahmed Benali')}
                          </p>
                          <span className="font-mono text-[11px] font-bold text-[#D97706] tabular-num shrink-0">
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
                </motion.div>
              </AnimatePresence>
            </div>
          </PhoneFrame>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
