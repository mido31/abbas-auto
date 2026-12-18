import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { motion } from 'motion/react';
import {
  ShieldCheck,
  Truck,
  Navigation,
  LogIn,
  LogOut,
  Plus,
  CheckCircle2,
  XCircle,
  Radio,
  MapPin,
  Loader2,
  UserCheck,
  AlertCircle,
  LocateFixed,
  Square,
  Smartphone,
  MessageCircle,
  Send,
  FileCheck2,
  Camera,
  ExternalLink,
  CreditCard,
  RefreshCw,
  Cloud,
  Phone,
  X,
} from 'lucide-react';
import {
  IMAGES,
  INSPECTION_ITEMS,
  WILAYA_POINTS,
  formatDzd,
  type Lang,
} from '../data/abbasAutoData';
import { useAuth } from '../context/AuthContext';
import { useDriverGpsTracker } from '../hooks/useDriverGpsTracker';
import { calculateDistanceKm, estimateEtaMinutes } from '../utils/geo';
import { compressImageFileToDataUrl } from '../utils/imageUpload';
import {
  getChargilyCheckoutStatus,
  getNotificationConfig,
  getUploadStorageConfig,
  sendAlgerianNotification,
  uploadPhoto,
  type NotificationChannel,
  type NotificationConfigInfo,
  type NotificationEvent,
  type NotificationRecord,
  type UploadStorageConfig,
} from '../services/apiService';
import {
  addFirestoreNotificationLog,
  assignDriverToRequest,
  cancelOwnerRequest,
  createFirestoreInspection,
  createFirestoreRequest,
  saveFirestorePaymentLog,
  seedDefaultFleetDrivers,
  subscribeAllInspections,
  subscribeAllNotifications,
  subscribeAllPayments,
  subscribeAllRequests,
  subscribeDriverRequests,
  subscribeFleetDrivers,
  subscribeOwnerRequests,
  subscribeUserInspections,
  subscribeUserNotifications,
  subscribeUserPayments,
  toggleDriverAvailability,
  updateRequestProgress,
  type DispatchStatus,
  type FleetDriver,
  type FirestoreInspectionReport,
  type FirestoreNotificationLog,
  type FirestorePaymentLog,
  type FirestoreServiceRequest,
} from '../services/firestoreService';
import {
  DispatchFleetMap,
  type FleetMarkerItem,
  type MapLatLng,
} from './LiveGoogleMap';
import { ResilientImage } from './ResilientImage';

interface DispatchDashboardProps {
  lang: Lang;
  portalMode: 'driver' | 'admin';
  onJumpToTracking: () => void;
  onOpenShowcase?: () => void;
}

const PREVIEW_MARKERS: FleetMarkerItem[] = [
  {
    id: 'preview-req-1',
    title: '#AA-90482 · Renault Symbol',
    subtitle: 'Oran - Bir El Djir (Millénium)',
    statusLabel: 'En route · 11 min',
    position: { lat: 35.7225, lng: -0.5624 },
    kind: 'request',
  },
  {
    id: 'preview-drv-1',
    title: 'Ahmed Benali · سطحة وهران 01',
    subtitle: 'Plateau hydraulique Isuzu · 04192-319-31',
    statusLabel: 'Disponible · Oran (31)',
    position: { lat: 35.7065, lng: -0.592 },
    kind: 'driver',
  },
  {
    id: 'preview-ws-1',
    title: 'Atelier ABBAS AUTO — Bir El Djir',
    subtitle: 'Zone Millénium, Oran (31)',
    statusLabel: 'Atelier agréé',
    position: { lat: 35.7365, lng: -0.542 },
    kind: 'workshop',
  },
];

export function DispatchDashboard({
  lang,
  portalMode,
  onJumpToTracking,
  onOpenShowcase,
}: DispatchDashboardProps) {
  const isAr = lang === 'ar';
  const isDriverPortal = portalMode === 'driver';
  const {
    user,
    authReady,
    isAdmin,
    profileRole,
    signingIn,
    authError,
    signInWithGoogle,
    signOutUser,
    switchProfileRole,
  } = useAuth();

  const [activeConsoleTab, setActiveConsoleTab] = useState<
    'requests' | 'driver' | 'inspections' | 'fleet' | 'logs'
  >(portalMode === 'driver' ? 'driver' : 'requests');

  useEffect(() => {
    setActiveConsoleTab(portalMode === 'driver' ? 'driver' : 'requests');
  }, [portalMode]);
  const [statusFilter, setStatusFilter] = useState<'all' | DispatchStatus>('all');
  const [requests, setRequests] = useState<FirestoreServiceRequest[]>([]);
  const [driverRequests, setDriverRequests] = useState<FirestoreServiceRequest[]>([]);
  const [drivers, setDrivers] = useState<FleetDriver[]>([]);
  const [inspections, setInspections] = useState<FirestoreInspectionReport[]>([]);
  const [paymentLogs, setPaymentLogs] = useState<FirestorePaymentLog[]>([]);
  const [notificationLogs, setNotificationLogs] = useState<FirestoreNotificationLog[]>([]);
  const [uploadStorage, setUploadStorage] = useState<UploadStorageConfig | null>(null);
  const [selectedRequestId, setSelectedRequestId] = useState<string | null>(null);
  const [busyActionId, setBusyActionId] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // WhatsApp / SMS (+213) Customer Alert State
  const [alertPhone, setAlertPhone] = useState('+213 554 12 89 04');
  const [alertEvent, setAlertEvent] = useState<NotificationEvent>('dispatched');
  const [sendingChannel, setSendingChannel] = useState<NotificationChannel | null>(null);
  const [notifyConfig, setNotifyConfig] = useState<NotificationConfigInfo | null>(null);
  const [lastAlert, setLastAlert] = useState<NotificationRecord | null>(null);
  const [zoomedPhotoUrl, setZoomedPhotoUrl] = useState<string | null>(null);

  // Partner Garage Inspection Builder State
  const [newInspVehicle, setNewInspVehicle] = useState('Renault Symbol 2019');
  const [newInspGarage, setNewInspGarage] = useState('ورشة عباس أوطو المعتمدة — بئر الجير');
  const [newInspPhotoUrl, setNewInspPhotoUrl] = useState('');
  const [uploadingGaragePhoto, setUploadingGaragePhoto] = useState(false);
  const garagePhotoInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    void getNotificationConfig()
      .then((cfg) => setNotifyConfig(cfg))
      .catch(() =>
        setNotifyConfig({ twilioSmsConfigured: false, twilioWhatsappConfigured: false })
      );
    void getUploadStorageConfig()
      .then((cfg) => setUploadStorage(cfg))
      .catch(() => setUploadStorage({ provider: 'local_ephemeral', persistent: false }));
  }, []);

  // Subscribe to Firestore collections strictly when authenticated
  useEffect(() => {
    if (!authReady || !user) {
      setRequests([]);
      setDriverRequests([]);
      setDrivers([]);
      setInspections([]);
      setPaymentLogs([]);
      setNotificationLogs([]);
      return;
    }

    const unsubRequests = isAdmin
      ? subscribeAllRequests((list) => setRequests(list))
      : subscribeOwnerRequests(user.uid, (list) => setRequests(list));

    const unsubDriverReqs = subscribeDriverRequests(user.uid, (list) =>
      setDriverRequests(list)
    );

    const unsubDrivers = subscribeFleetDrivers((list) => setDrivers(list));

    const unsubInspections = isAdmin
      ? subscribeAllInspections((list) => setInspections(list))
      : subscribeUserInspections(user.uid, (list) => setInspections(list));

    const unsubPayments = isAdmin
      ? subscribeAllPayments((list) => setPaymentLogs(list))
      : subscribeUserPayments(user.uid, (list) => setPaymentLogs(list));

    const unsubNotifications = isAdmin
      ? subscribeAllNotifications((list) => setNotificationLogs(list))
      : subscribeUserNotifications(user.uid, (list) => setNotificationLogs(list));

    return () => {
      unsubRequests();
      unsubDriverReqs();
      unsubDrivers();
      unsubInspections();
      unsubPayments();
      unsubNotifications();
    };
  }, [authReady, user, isAdmin]);

  const statusMeta: Record<
    DispatchStatus,
    { label: string; colorClass: string }
  > = {
    searching: {
      label: isAr ? 'جارٍ البحث عن سطحة' : 'Recherche plateau',
      colorClass: 'text-[#D97706] bg-[#D97706]/12',
    },
    en_route: {
      label: isAr ? 'السطحة في الطريق' : 'Plateau en route',
      colorClass: 'text-[#E85A50] bg-[#E85A50]/12',
    },
    awaiting_approval: {
      label: isAr ? 'بانتظار الموافقة بالورشة' : 'Devis en attente',
      colorClass: 'text-[#192A57] bg-[#192A57]/12',
    },
    completed: {
      label: isAr ? 'مكتمل' : 'Terminé',
      colorClass: 'text-[#0F8A5F] bg-[#0F8A5F]/12',
    },
    cancelled: {
      label: isAr ? 'ملغى' : 'Annulé',
      colorClass: 'text-[#64748B] bg-[#64748B]/12',
    },
  };

  const visibleRequests = useMemo(() => {
    const base = activeConsoleTab === 'driver' && !isAdmin ? driverRequests : requests;
    if (statusFilter === 'all') return base;
    return base.filter((r) => r.status === statusFilter);
  }, [activeConsoleTab, isAdmin, driverRequests, requests, statusFilter]);

  const selectedRequest = useMemo(() => {
    if (selectedRequestId) {
      return (
        requests.find((r) => r.id === selectedRequestId) ||
        driverRequests.find((r) => r.id === selectedRequestId) ||
        null
      );
    }
    return visibleRequests[0] || null;
  }, [selectedRequestId, requests, driverRequests, visibleRequests]);

  // Auto-populate customer +213 phone when switching selected dispatch request
  useEffect(() => {
    if (selectedRequest?.customerPhone) {
      setAlertPhone(selectedRequest.customerPhone);
    }
  }, [selectedRequest?.id, selectedRequest?.customerPhone]);

  const canOperateSelected = Boolean(
    user &&
      selectedRequest &&
      selectedRequest.status !== 'completed' &&
      selectedRequest.status !== 'cancelled' &&
      (isAdmin ||
        (selectedRequest.assignedDriverUid !== '' &&
          selectedRequest.assignedDriverUid === user.uid))
  );

  const myDriverUnit = useMemo(() => {
    if (!user) return null;
    if (selectedRequest?.assignedDriverId) {
      const matched = drivers.find((d) => d.driverId === selectedRequest.assignedDriverId);
      if (matched && (isAdmin || matched.uid === user.uid)) return matched;
    }
    return drivers.find((d) => d.uid === user.uid) || null;
  }, [user, selectedRequest, drivers, isAdmin]);

  const gps = useDriverGpsTracker({
    requestId: selectedRequest?.id ?? null,
    requestStatus: selectedRequest?.status,
    driverUnitId: myDriverUnit?.driverId ?? null,
    canBroadcast: canOperateSelected,
  });

  const liveDistanceToTargetKm = useMemo(() => {
    if (!selectedRequest) return null;
    const driverPos = gps.lastFix
      ? { lat: gps.lastFix.lat, lng: gps.lastFix.lng }
      : { lat: selectedRequest.driverLat, lng: selectedRequest.driverLng };
    const targetPos =
      selectedRequest.status === 'awaiting_approval'
        ? { lat: selectedRequest.dropoffLat, lng: selectedRequest.dropoffLng }
        : { lat: selectedRequest.pickupLat, lng: selectedRequest.pickupLng };
    return calculateDistanceKm(driverPos, targetPos);
  }, [selectedRequest, gps.lastFix]);

  const liveEtaMin =
    liveDistanceToTargetKm !== null
      ? estimateEtaMinutes(liveDistanceToTargetKm, gps.lastFix?.speedKmh)
      : null;

  const arrivedAtPickup =
    liveDistanceToTargetKm !== null &&
    liveDistanceToTargetKm <= 0.15 &&
    selectedRequest?.status === 'en_route';

  const gpsErrorText = useMemo(() => {
    if (!gps.errorCode) return null;
    switch (gps.errorCode) {
      case 'permission_denied':
        return isAr
          ? 'تم رفض إذن الموقع — فعّل خدمة الموقع (GPS) من إعدادات المتصفح ثم أعد المحاولة.'
          : 'Autorisation GPS refusée — activez la localisation dans le navigateur puis réessayez.';
      case 'unsupported':
        return isAr
          ? 'هذا المتصفح لا يدعم تتبع GPS المباشر.'
          : 'Ce navigateur ne prend pas en charge la géolocalisation GPS.';
      case 'timeout':
        return isAr
          ? 'انتهت مهلة التقاط إشارة GPS — تأكد من تفعيل الموقع أو جرّب التحديث اليدوي.'
          : 'Délai GPS dépassé — vérifiez votre signal ou envoyez un point manuellement.';
      case 'position_unavailable':
        return isAr
          ? 'إشارة الموقع غير متاحة حالياً في هذا المكان.'
          : 'Signal de position momentanément indisponible.';
      default:
        return gps.errorMessage;
    }
  }, [gps.errorCode, gps.errorMessage, isAr]);

  const mapMarkers = useMemo<FleetMarkerItem[]>(() => {
    if (!user) return PREVIEW_MARKERS;

    const reqMarkers: FleetMarkerItem[] = visibleRequests.map((r) => ({
      id: `req-${r.id}`,
      title: `${r.reference} · ${r.vehicleName}`,
      subtitle: `${r.locationLabel} (${formatDzd(r.totalDzd, lang)})`,
      statusLabel: statusMeta[r.status].label,
      position: { lat: r.pickupLat, lng: r.pickupLng },
      kind: 'request',
    }));

    const drvMarkers: FleetMarkerItem[] = drivers.map((d) => ({
      id: `drv-${d.id}`,
      title: d.name,
      subtitle: `${d.plate} · W${d.wilaya}`,
      statusLabel: d.available
        ? isAr
          ? 'متاح للتوجيه'
          : 'Disponible'
        : isAr
          ? 'في مهمة'
          : 'En mission',
      position: { lat: d.lat, lng: d.lng },
      kind: 'driver',
    }));

    if (selectedRequest && (selectedRequest.assignedDriverName || gps.lastFix)) {
      const truckPos = gps.lastFix
        ? { lat: gps.lastFix.lat, lng: gps.lastFix.lng }
        : { lat: selectedRequest.driverLat, lng: selectedRequest.driverLng };
      drvMarkers.push({
        id: `live-truck-${selectedRequest.id}`,
        title: `${selectedRequest.assignedDriverName || (isAr ? 'هاتف السائق' : 'Chauffeur GPS')} (${selectedRequest.reference})`,
        subtitle: gps.isTracking
          ? isAr
            ? 'بث GPS مباشر من الهاتف'
            : 'GPS téléphone en direct'
          : isAr
            ? 'الموقع الحي للسطحة'
            : 'Position GPS temps réel',
        statusLabel: statusMeta[selectedRequest.status].label,
        position: truckPos,
        kind: 'driver',
      });
    }

    return reqMarkers.length > 0 || drvMarkers.length > 0
      ? [...reqMarkers, ...drvMarkers]
      : PREVIEW_MARKERS;
  }, [user, visibleRequests, drivers, selectedRequest, gps.lastFix, gps.isTracking, lang, isAr]);

  const focusPosition: MapLatLng | undefined =
    gps.isTracking && gps.lastFix
      ? { lat: gps.lastFix.lat, lng: gps.lastFix.lng }
      : selectedRequest
        ? { lat: selectedRequest.pickupLat, lng: selectedRequest.pickupLng }
        : undefined;

  const routeOrigin: MapLatLng | null = selectedRequest
    ? gps.lastFix
      ? { lat: gps.lastFix.lat, lng: gps.lastFix.lng }
      : { lat: selectedRequest.driverLat, lng: selectedRequest.driverLng }
    : null;

  const routeDestination: MapLatLng | null = selectedRequest
    ? { lat: selectedRequest.pickupLat, lng: selectedRequest.pickupLng }
    : null;

  const handleQuickDemoRequest = async () => {
    if (!user) return;
    setBusyActionId('seed-request');
    setActionError(null);
    setActionNotice(null);
    try {
      const point = WILAYA_POINTS[Math.floor(Math.random() * WILAYA_POINTS.length)];
      const jitterLat = (Math.random() - 0.5) * 0.012;
      const jitterLng = (Math.random() - 0.5) * 0.012;
      const created = await createFirestoreRequest({
        ownerId: user.uid,
        ownerName: user.displayName || 'ABBAS AUTO Client',
        serviceType: 'towing',
        vehicleId: 'symbol-2019',
        vehicleName: 'Renault Symbol 2019',
        flatbedType: 'hydraulic',
        wilayaCode: point.code,
        locationLabel: point.commune[lang],
        pickupLat: Number((point.lat + jitterLat).toFixed(5)),
        pickupLng: Number((point.lng + jitterLng).toFixed(5)),
        dropoffLat: point.workshopLat,
        dropoffLng: point.workshopLng,
        paymentMethod: 'edahabia',
        totalDzd: point.baseTowingDzd + 900,
        customerPhone: '+213554128904',
      });
      setSelectedRequestId(created.id);
      setActionNotice(
        isAr
          ? `تم إنشاء الطلب المباشر ${created.reference} في قاعدة البيانات.`
          : `Demande temps réel ${created.reference} enregistrée dans Firestore.`
      );
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Erreur création demande');
    } finally {
      setBusyActionId(null);
    }
  };

  const handleSeedFleet = async () => {
    if (!user || !isAdmin) return;
    setBusyActionId('seed-fleet');
    setActionError(null);
    try {
      await seedDefaultFleetDrivers(user.uid);
      setActionNotice(
        isAr
          ? 'تم تفعيل أسطول 3 وحدات (وهران، الجزائر، قسنطينة) بنجاح.'
          : 'Flotte de 3 unités initialisée (Oran, Alger, Constantine).'
      );
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Erreur initialisation flotte');
    } finally {
      setBusyActionId(null);
    }
  };

  const handleAssignDriver = async (req: FirestoreServiceRequest, driver: FleetDriver) => {
    setBusyActionId(req.id);
    setActionError(null);
    try {
      await assignDriverToRequest(req.id, {
        driverId: driver.driverId,
        uid: driver.uid || (user?.uid ?? ''),
        name: driver.name,
        lat: driver.lat,
        lng: driver.lng,
      });
      setActionNotice(
        isAr
          ? `تم توجيه ${driver.name} إلى الطلب ${req.reference}.`
          : `${driver.name} assigné à la demande ${req.reference}.`
      );
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Erreur assignation');
    } finally {
      setBusyActionId(null);
    }
  };

  const handleMoveDriverCloser = async (req: FirestoreServiceRequest) => {
    setBusyActionId(`gps-${req.id}`);
    setActionError(null);
    try {
      const nextLat = Number((req.driverLat + (req.pickupLat - req.driverLat) * 0.45).toFixed(5));
      const nextLng = Number((req.driverLng + (req.pickupLng - req.driverLng) * 0.45).toFixed(5));
      await updateRequestProgress(req.id, {
        driverLat: nextLat,
        driverLng: nextLng,
        status: req.status === 'searching' ? 'en_route' : req.status,
      });
      setActionNotice(
        isAr
          ? `تم تحديث موقع GPS للسطحة للطلب ${req.reference} مباشرة.`
          : `Position GPS du plateau mise à jour pour ${req.reference}.`
      );
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Erreur GPS');
    } finally {
      setBusyActionId(null);
    }
  };

  const handleAdvanceStatus = async (req: FirestoreServiceRequest, nextStatus: DispatchStatus) => {
    setBusyActionId(`st-${req.id}`);
    setActionError(null);
    try {
      await updateRequestProgress(req.id, { status: nextStatus });
      setActionNotice(
        isAr
          ? `تم تحديث حالة ${req.reference} إلى: ${statusMeta[nextStatus].label}`
          : `Statut de ${req.reference} mis à jour : ${statusMeta[nextStatus].label}`
      );
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Erreur mise à jour statut');
    } finally {
      setBusyActionId(null);
    }
  };

  const handleCancelOrder = async (req: FirestoreServiceRequest) => {
    setBusyActionId(`cancel-${req.id}`);
    setActionError(null);
    try {
      await cancelOwnerRequest(req.id);
      setActionNotice(
        isAr ? `تم إلغاء الطلب ${req.reference}.` : `Demande ${req.reference} annulée.`
      );
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Erreur annulation');
    } finally {
      setBusyActionId(null);
    }
  };

  const handleSendCustomerAlert = async (
    channel: NotificationChannel,
    targetReq?: FirestoreServiceRequest | null
  ) => {
    const req = targetReq ?? selectedRequest;
    const phoneToUse = (targetReq?.customerPhone || alertPhone).trim();
    const eventToUse: NotificationEvent = targetReq
      ? targetReq.status === 'completed'
        ? 'completed'
        : targetReq.status === 'awaiting_approval'
          ? 'arrived'
          : 'dispatched'
      : alertEvent;

    if (targetReq) {
      setSelectedRequestId(targetReq.id);
      if (targetReq.customerPhone) setAlertPhone(targetReq.customerPhone);
      setAlertEvent(eventToUse);
    }

    setSendingChannel(channel);
    setActionError(null);
    try {
      const record = await sendAlgerianNotification({
        phone: phoneToUse,
        channel,
        event: eventToUse,
        lang,
        reference: req?.reference || '#AA-90482',
        vehicleName: req?.vehicleName || 'Renault Symbol 2019',
        driverName: req?.assignedDriverName || 'Ahmed Benali',
        etaMinutes: liveEtaMin ?? 8,
        totalDzd: req?.totalDzd,
      });
      setLastAlert(record);
      if (user) {
        void addFirestoreNotificationLog(user.uid, record).catch(() => {});
      }
      setActionNotice(
        record.deliveryMode === 'twilio'
          ? isAr
            ? `تم إرسال إشعار ${channel === 'whatsapp' ? 'واتساب' : 'SMS'} تلقائياً إلى ${record.phone} وحفظه في Firestore.`
            : `Alerte ${channel.toUpperCase()} envoyée au ${record.phone} et enregistrée dans Firestore.`
          : isAr
            ? `تم تجهيز رسالة ${channel === 'whatsapp' ? 'واتساب' : 'SMS'} للرقم ${record.phone} وحفظها في Firestore.`
            : `Message ${channel.toUpperCase()} prêt pour ${record.phone} et enregistré dans Firestore.`
      );
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : isAr
            ? 'تعذر إرسال الإشعار، تحقق من رقم الهاتف الجزائري (+213).'
            : 'Erreur lors de l’envoi de l’alerte +213.'
      );
    } finally {
      setSendingChannel(null);
    }
  };

  const handleUploadGaragePhoto = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingGaragePhoto(true);
    setActionError(null);
    try {
      const compressed = await compressImageFileToDataUrl(file);
      const uploaded = await uploadPhoto(compressed);
      setNewInspPhotoUrl(uploaded.url);
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : isAr
            ? 'تعذر رفع صورة الفحص.'
            : 'Impossible d’envoyer la photo d’inspection.'
      );
    } finally {
      setUploadingGaragePhoto(false);
    }
  };

  const handleCreateLiveInspection = async () => {
    if (!user || !newInspVehicle.trim() || !newInspGarage.trim()) return;
    setBusyActionId('create-inspection');
    setActionError(null);
    try {
      const defaultTiers = {
        'brake-pads': 'origine' as const,
        'oil-filter': 'adaptable' as const,
        'gpl-filter': 'adaptable' as const,
        'wipers-cabin': 'adaptable' as const,
      };
      const defaultOptional = {
        'gpl-filter': true,
        'wipers-cabin': false,
      };
      const activeItems = INSPECTION_ITEMS.filter(
        (item) => item.mandatory || defaultOptional[item.id as keyof typeof defaultOptional]
      );
      const partsTotalDzd = activeItems.reduce(
        (sum, item) =>
          sum + item.tiers[defaultTiers[item.id as keyof typeof defaultTiers] || 'adaptable'].priceDzd,
        0
      );
      const laborTotalDzd = activeItems.reduce((sum, item) => sum + item.laborDzd, 0);
      const grandTotalDzd = partsTotalDzd + laborTotalDzd;

      const targetOwnerId = selectedRequest?.ownerId || user.uid;
      const targetOwnerName = selectedRequest?.ownerName || user.displayName || 'ABBAS AUTO Client';

      const created = await createFirestoreInspection({
        ownerId: targetOwnerId,
        ownerName: targetOwnerName,
        vehicleName: newInspVehicle.trim(),
        garageName: newInspGarage.trim(),
        photoUrl: newInspPhotoUrl,
        selectedTiersJson: JSON.stringify(defaultTiers),
        optionalIncludedJson: JSON.stringify(defaultOptional),
        partsTotalDzd,
        laborTotalDzd,
        grandTotalDzd,
      });

      setActionNotice(
        isAr
          ? `تم إرسال تقرير الفحص ${created.reference} مباشرة إلى هاتف الزبون للموافقة والدفع.`
          : `Rapport d’inspection ${created.reference} synchronisé en direct vers le client.`
      );
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Erreur création rapport');
    } finally {
      setBusyActionId(null);
    }
  };

  const nextStatusFor = (current: DispatchStatus): DispatchStatus | null => {
    if (current === 'searching') return 'en_route';
    if (current === 'en_route') return 'awaiting_approval';
    if (current === 'awaiting_approval') return 'completed';
    return null;
  };

  return (
    <section id="dispatch-board" className="py-12 md:py-16">
      <div className="max-w-[1200px] mx-auto px-5 sm:px-6">
        {/* Section Header + Account Action */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.36, ease: [0.16, 1, 0.3, 1] }}
          className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-9"
        >
          <div className="max-w-2xl">
            <p className="text-xs font-semibold text-[#E85A50] tracking-[0.04em] mb-1.5">
              {isDriverPortal
                ? isAr
                  ? 'وضع السائق · السطحة والميكانيكي المتنقل'
                  : 'Mode Chauffeur · Plateau & Mécanicien mobile'
                : isAr
                  ? 'بوابة الإدارة والورشات المعتمدة'
                  : 'Portail Admin Dispatch & Ateliers Partenaires'}
            </p>
            <h1 className="font-display text-2xl md:text-3xl font-extrabold text-[#111528]">
              {isDriverPortal
                ? isAr
                  ? 'بث موقعك المباشر (GPS) وإدارة مهام الإنقاذ على الطريق'
                  : 'Diffuser votre position GPS et gérer vos interventions'
                : isAr
                  ? 'توجيه السطحات، تقارير الورشات، وإشعارات الزبائن (+213)'
                  : 'Dispatch des plateaux, devis ateliers et alertes clients (+213)'}
            </h1>
            <p className="text-sm text-[#5A657D] mt-2 leading-relaxed">
              {isDriverPortal
                ? isAr
                  ? 'ابدأ بث موقع هاتفك لتظهر سطحتك لحظياً على خريطة الزبون، وأرسل تنبيهات الوصول بضغطة زر.'
                  : 'Activez le GPS de votre téléphone pour partager votre trajet en direct au client et confirmer votre arrivée.'
                : isAr
                  ? 'وزّع الطلبات على السطحات المتاحة، أنشئ تقارير فحص رقمية بصور الورشة، وتابع موافقات ودفع الزبائن مباشرة.'
                  : 'Assignez les plateaux disponibles, créez des devis d’inspection avec photos réelles et suivez les approbations en direct.'}
            </p>
          </div>

          {/* Account & Role Bar */}
          <div className="shrink-0">
            {!authReady ? (
              <div className="surface-card inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs text-[#5A657D]">
                <Loader2 className="w-4 h-4 animate-spin text-[#E85A50]" aria-hidden="true" />
                <span>{isAr ? 'جاري التحقق من الحساب...' : 'Vérification session...'}</span>
              </div>
            ) : !user ? (
              <motion.button
                type="button"
                whileTap={{ scale: 0.97 }}
                disabled={signingIn}
                onClick={signInWithGoogle}
                className="btn-coral-glow inline-flex items-center gap-2.5 px-5 py-3 rounded-2xl disabled:opacity-60 text-white text-xs font-bold cursor-pointer min-h-[46px]"
              >
                {signingIn ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <LogIn className="w-4 h-4 text-white" aria-hidden="true" />
                )}
                <span>
                  {isAr ? 'تسجيل الدخول بحساب Google' : 'Connexion avec Google'}
                </span>
              </motion.button>
            ) : (
              <div className="surface-card rounded-2xl p-3 flex flex-wrap items-center gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-xs font-bold text-[#14182B] truncate max-w-[180px]">
                      {user.displayName || user.email}
                    </p>
                    <span className="text-[10px] font-bold text-[#E85A50]">
                      {isAdmin
                        ? isAr
                          ? 'مدير التوجيه (Admin)'
                          : 'Admin Dispatch'
                        : profileRole === 'driver'
                          ? isAr
                            ? 'سائق سطحة'
                            : 'Chauffeur'
                          : isAr
                            ? 'صاحب سيارة'
                            : 'Propriétaire'}
                    </span>
                  </div>
                  <p className="text-[10px] text-[#5A657D] font-mono" dir="ltr">
                    {user.email}
                  </p>
                </div>

                {!isAdmin && (
                  <button
                    type="button"
                    onClick={() =>
                      switchProfileRole(profileRole === 'owner' ? 'driver' : 'owner')
                    }
                    className="px-2.5 py-1.5 rounded-lg bg-[#F7F8FA] hover:bg-[#E6EAF2] text-[#192A57] text-[11px] font-semibold transition-colors cursor-pointer"
                  >
                    {profileRole === 'owner'
                      ? isAr
                        ? 'التبديل لوضع السائق'
                        : 'Mode Chauffeur'
                      : isAr
                        ? 'التبديل لوضع الزبون'
                        : 'Mode Client'}
                  </button>
                )}

                <button
                  type="button"
                  onClick={signOutUser}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E2E7F0] hover:border-[#E85A50] text-[#5A657D] hover:text-[#E85A50] text-[11px] font-semibold transition-colors cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{isAr ? 'خروج' : 'Déconnexion'}</span>
                </button>
              </div>
            )}
          </div>
        </motion.div>

        {/* Auth or Action Alerts */}
        {(authError || actionError) && (
          <div
            role="alert"
            className="mb-6 rounded-xl bg-[#E85A50]/10 border border-[#E85A50]/30 p-3.5 flex items-center gap-2.5 text-xs text-[#B91C1C]"
          >
            <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{authError || actionError}</span>
          </div>
        )}

        {actionNotice && (
          <div className="mb-6 rounded-xl bg-[#0F8A5F]/10 border border-[#0F8A5F]/25 p-3.5 flex items-center justify-between gap-3 text-xs text-[#0F8A5F] font-semibold">
            <span className="inline-flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              {actionNotice}
            </span>
            <button
              type="button"
              onClick={onJumpToTracking}
              className="underline font-bold shrink-0 cursor-pointer"
            >
              {isAr ? 'معاينة التتبع في تطبيق الزبون' : 'Voir sur le suivi client'}
            </button>
          </div>
        )}

        {/* Main 12-Column Operational Workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left 7 Columns: Live Google Map + Summary Metrics */}
          <div className="lg:col-span-7 space-y-4">
            <DispatchFleetMap
              lang={lang}
              markers={mapMarkers}
              focusPosition={focusPosition}
              routeOrigin={routeOrigin}
              routeDestination={routeDestination}
            />

            {/* Operational KPI Strip */}
            <div className="grid grid-cols-3 gap-3">
              <div className="surface-card rounded-2xl p-4">
                <p className="text-[11px] font-medium text-[#5A657D]">
                  {isAr ? 'الطلبات النشطة' : 'Demandes actives'}
                </p>
                <p className="text-xl font-bold font-mono text-[#111528] tabular-num mt-1">
                  {user
                    ? requests.filter((r) => r.status !== 'completed' && r.status !== 'cancelled').length
                    : 3}
                </p>
              </div>
              <div className="surface-card rounded-2xl p-4">
                <p className="text-[11px] font-medium text-[#5A657D]">
                  {isAr ? 'السطحات المتاحة' : 'Plateaux dispo'}
                </p>
                <p className="text-xl font-bold font-mono text-[#0F8A5F] tabular-num mt-1">
                  {user ? drivers.filter((d) => d.available).length : 3}
                </p>
              </div>
              <div className="surface-card rounded-2xl p-4">
                <p className="text-[11px] font-medium text-[#5A657D]">
                  {isAr ? 'الطلبات المكتملة' : 'Missions terminées'}
                </p>
                <p className="text-xl font-bold font-mono text-[#192A57] tabular-num mt-1">
                  {user ? requests.filter((r) => r.status === 'completed').length : 12}
                </p>
              </div>
            </div>

            {/* WhatsApp / SMS (+213) Customer Alert Dispatcher */}
            <div className="surface-card rounded-2xl p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-[#0F8A5F]/12 text-[#0F8A5F] flex items-center justify-center shrink-0">
                    <MessageCircle className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-[#14182B]">
                      {isAr
                        ? 'إشعارات الزبون عبر واتساب و SMS (+213)'
                        : 'Alertes client WhatsApp & SMS (+213)'}
                    </h4>
                    <p className="text-[11px] text-[#5A657D]">
                      {selectedRequest
                        ? `${selectedRequest.reference} · ${selectedRequest.vehicleName}${selectedRequest.customerPhone ? ` · ${selectedRequest.customerPhone}` : ''}`
                        : isAr
                          ? 'إرسال تنبيه فوري عند إرسال السطحة أو الوصول'
                          : 'Alertez le client au départ ou à l’arrivée du plateau'}
                    </p>
                  </div>
                </div>
                <span className="text-[10px] font-semibold text-[#5A657D]">
                  {notifyConfig?.twilioSmsConfigured || notifyConfig?.twilioWhatsappConfigured
                    ? isAr
                      ? 'بوابة Twilio مفعّلة'
                      : 'Passerelle Twilio active'
                    : isAr
                      ? 'إرسال مباشر +213'
                      : 'Envoi direct +213'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                <input
                  type="tel"
                  value={alertPhone}
                  onChange={(e) => setAlertPhone(e.target.value)}
                  placeholder="+213 554 12 89 04"
                  dir="ltr"
                  aria-label={isAr ? 'رقم هاتف الزبون الجزائري' : 'Téléphone client +213'}
                  className="sm:col-span-5 h-10 px-3 rounded-xl bg-[#F7F8FA] border border-[#E2E7F0] text-xs font-mono text-[#14182B]"
                />
                <select
                  value={alertEvent}
                  onChange={(e) => setAlertEvent(e.target.value as NotificationEvent)}
                  aria-label={isAr ? 'نوع الإشعار' : 'Type de notification'}
                  className="sm:col-span-7 h-10 px-3 rounded-xl bg-[#F7F8FA] border border-[#E2E7F0] text-xs text-[#14182B]"
                >
                  <option value="dispatched">
                    {isAr ? 'تأكيد إرسال السطحة (في الطريق)' : 'Plateau en route (ETA)'}
                  </option>
                  <option value="arrived">
                    {isAr ? 'وصول السائق إلى الموقع' : 'Chauffeur arrivé sur place'}
                  </option>
                  <option value="quote_ready">
                    {isAr ? 'تقرير الفحص الرقمي جاهز' : 'Devis d’inspection prêt'}
                  </option>
                  <option value="completed">
                    {isAr ? 'اكتمال الصيانة والخدمة' : 'Intervention terminée'}
                  </option>
                </select>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={sendingChannel !== null}
                  onClick={() => void handleSendCustomerAlert('whatsapp')}
                  className="flex-1 min-h-[40px] px-3.5 rounded-xl bg-[#0F8A5F] hover:bg-[#0C714E] disabled:opacity-60 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  {sendingChannel === 'whatsapp' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  <span>{isAr ? 'إرسال عبر واتساب' : 'Alerter via WhatsApp'}</span>
                </button>
                <button
                  type="button"
                  disabled={sendingChannel !== null}
                  onClick={() => void handleSendCustomerAlert('sms')}
                  className="flex-1 min-h-[40px] px-3.5 rounded-xl bg-[#192A57] hover:bg-[#1E223D] disabled:opacity-60 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  {sendingChannel === 'sms' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Send className="w-3.5 h-3.5 text-[#E85A50]" aria-hidden="true" />
                  )}
                  <span>{isAr ? 'إرسال رسالة SMS' : 'Envoyer un SMS'}</span>
                </button>
              </div>

              {lastAlert && (
                <div className="rounded-xl bg-[#F7F8FA] border border-[#E2E7F0] p-3 space-y-2">
                  <p className="text-[11px] text-[#14182B] leading-relaxed">{lastAlert.message}</p>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-[#E2E7F0]">
                    <span className="text-[10px] font-mono text-[#5A657D]" dir="ltr">
                      {lastAlert.phone} ·{' '}
                      {lastAlert.deliveryMode === 'twilio'
                        ? `Twilio (${lastAlert.providerSid || 'OK'})`
                        : isAr
                          ? 'جاهز للإطلاق الفوري'
                          : 'Lien direct prêt'}
                    </span>
                    <div className="flex items-center gap-2">
                      <a
                        href={lastAlert.whatsappUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0F8A5F] text-white text-[10px] font-bold"
                      >
                        <span>WhatsApp</span>
                        <ExternalLink className="w-3 h-3" aria-hidden="true" />
                      </a>
                      <a
                        href={lastAlert.smsUrl}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#192A57] text-white text-[10px] font-bold"
                      >
                        <span>SMS</span>
                      </a>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Selected Request Pre-Tow Customer Photos Gallery (Cloudinary / Firestore) */}
            {selectedRequest && selectedRequest.conditionPhotos.length > 0 && (
              <div className="rounded-2xl bg-white border border-[#E2E7F0] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Camera className="w-4 h-4 text-[#E85A50]" aria-hidden="true" />
                    <h4 className="text-xs font-bold text-[#14182B]">
                      {isAr
                        ? `صور حالة المركبة قبل النقل (${selectedRequest.reference})`
                        : `Photos d’état avant remorquage (${selectedRequest.reference})`}
                    </h4>
                  </div>
                  <span className="font-mono text-[10px] font-semibold text-[#0F8A5F]">
                    {selectedRequest.conditionPhotos.length} / 4
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {selectedRequest.conditionPhotos.map((photoUrl, idx) => (
                    <button
                      key={`${selectedRequest.id}-photo-${idx}`}
                      type="button"
                      onClick={() => setZoomedPhotoUrl(photoUrl)}
                      className="group relative aspect-[4/3] rounded-xl overflow-hidden border border-[#E2E7F0] hover:border-[#E85A50] transition-colors cursor-pointer"
                    >
                      <ResilientImage
                        src={photoUrl}
                        alt={`${selectedRequest.vehicleName} #${idx + 1}`}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                      />
                      <span className="absolute bottom-1 start-1 px-1.5 py-0.5 rounded bg-[#1E223D]/80 text-white text-[9px] font-mono">
                        #{idx + 1}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right 5 Columns: Dispatch Queue / Driver Console / Fleet Roster */}
          <div className="lg:col-span-5 rounded-2xl bg-white border border-[#E2E7F0] overflow-hidden shadow-xs">
            {/* Dark Navy Console Header */}
            <div className="bg-[#1E223D] text-white p-4">
              <div className="flex items-center justify-between gap-2 mb-3">
                <div className="flex items-center gap-2">
                  <Radio className="w-4 h-4 text-[#E85A50]" aria-hidden="true" />
                  <h3 className="text-sm font-bold">
                    {isDriverPortal
                      ? isAr
                        ? 'وحدة السائق المباشرة'
                        : 'Console Chauffeur Live'
                      : isAr
                        ? 'مركز الإدارة والورشات'
                        : 'Centre Admin & Ateliers'}
                  </h3>
                </div>
                {user && !isDriverPortal && (
                  <button
                    type="button"
                    disabled={busyActionId === 'seed-request'}
                    onClick={handleQuickDemoRequest}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#E85A50] hover:bg-[#D1473D] disabled:opacity-60 text-white text-[11px] font-bold transition-colors cursor-pointer"
                  >
                    {busyActionId === 'seed-request' ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    <span>{isAr ? 'إضافة طلب توجيه' : 'Nouvelle demande'}</span>
                  </button>
                )}
              </div>

              {/* Role-Scoped Console Tabs */}
              <div
                className={`grid gap-1 p-1 bg-white/10 rounded-xl ${
                  isDriverPortal ? 'grid-cols-2' : 'grid-cols-4'
                }`}
              >
                {(isDriverPortal
                  ? ([
                      { id: 'driver', label: isAr ? 'المهام وبث GPS' : 'Missions & GPS' },
                      { id: 'fleet', label: isAr ? 'حالة شاحنتي' : 'Mon véhicule' },
                    ] as const)
                  : ([
                      { id: 'requests', label: isAr ? 'التوجيه' : 'Dispatch' },
                      { id: 'inspections', label: isAr ? 'الورشات' : 'Devis' },
                      { id: 'logs', label: isAr ? 'المدفوعات' : 'Paiements' },
                      { id: 'fleet', label: isAr ? 'الأسطول' : 'Flotte' },
                    ] as const)
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setActiveConsoleTab(t.id)}
                    className={`py-1.5 text-[11px] font-semibold rounded-lg transition-colors cursor-pointer truncate px-1 ${
                      activeConsoleTab === t.id
                        ? 'bg-[#E85A50] text-white'
                        : 'text-white/75 hover:text-white'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Console Body */}
            <div className="p-4">
              {!user ? (
                <div className="py-10 px-4 text-center space-y-4">
                  <div className="w-12 h-12 rounded-2xl bg-[#192A57]/10 text-[#192A57] mx-auto flex items-center justify-center">
                    <ShieldCheck className="w-6 h-6" aria-hidden="true" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-[#14182B]">
                      {isAr
                        ? 'فعّل التزامن السحابي ولوحة التوجيه'
                        : 'Activez la synchronisation Cloud & le Dispatch'}
                    </h4>
                    <p className="text-xs text-[#5A657D] mt-1.5 leading-relaxed">
                      {isAr
                        ? 'بعد تسجيل الدخول بحساب Google، ستُحفظ جميع طلبات السطحة وسياراتك في Firebase Firestore بشكل آمن وفوري.'
                        : 'Connectez-vous avec Google pour créer des demandes, assigner un plateau et déplacer le camion GPS en temps réel dans Firestore.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={signingIn}
                    onClick={signInWithGoogle}
                    className="w-full h-11 rounded-xl bg-[#E85A50] hover:bg-[#D1473D] text-white text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <LogIn className="w-4 h-4" aria-hidden="true" />
                    <span>
                      {isAr ? 'المتابعة بحساب Google' : 'Continuer avec Google'}
                    </span>
                  </button>
                </div>
              ) : activeConsoleTab === 'inspections' ? (
                /* PARTNER GARAGE FIRESTORE-SYNCED INSPECTION REPORTS TAB */
                <div className="space-y-3">
                  <input
                    ref={garagePhotoInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    capture="environment"
                    onChange={handleUploadGaragePhoto}
                    className="hidden"
                  />

                  <div className="rounded-xl bg-[#F7F8FA] border border-[#E2E7F0] p-3 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#14182B]">
                        <FileCheck2 className="w-4 h-4 text-[#E85A50]" aria-hidden="true" />
                        {isAr ? 'إنشاء تقرير فحص رقمي حي' : 'Créer un devis d’inspection live'}
                      </span>
                      <span className="text-[10px] font-semibold text-[#0F8A5F]">Firestore Live</span>
                    </div>

                    <input
                      type="text"
                      value={newInspVehicle}
                      onChange={(e) => setNewInspVehicle(e.target.value)}
                      placeholder={isAr ? 'اسم السيارة (مثال: Renault Symbol 2019)' : 'Véhicule (ex: Renault Symbol)'}
                      className="w-full h-9 px-3 rounded-lg bg-white border border-[#E2E7F0] text-xs text-[#14182B]"
                    />
                    <input
                      type="text"
                      value={newInspGarage}
                      onChange={(e) => setNewInspGarage(e.target.value)}
                      placeholder={isAr ? 'اسم الورشة المعتمدة' : 'Nom de l’atelier partenaire'}
                      className="w-full h-9 px-3 rounded-lg bg-white border border-[#E2E7F0] text-xs text-[#14182B]"
                    />

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={uploadingGaragePhoto}
                        onClick={() => garagePhotoInputRef.current?.click()}
                        className="h-9 px-3 rounded-lg bg-white border border-[#D8DFE9] hover:border-[#192A57] text-[#14182B] text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                      >
                        {uploadingGaragePhoto ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                        ) : (
                          <Camera className="w-3.5 h-3.5 text-[#E85A50]" aria-hidden="true" />
                        )}
                        <span>
                          {newInspPhotoUrl
                            ? isAr
                              ? 'تغيير صورة الفحص'
                              : 'Changer photo'
                            : isAr
                              ? 'رفع صورة من الورشة'
                              : 'Photo atelier'}
                        </span>
                      </button>

                      <button
                        type="button"
                        disabled={busyActionId === 'create-inspection'}
                        onClick={() => void handleCreateLiveInspection()}
                        className="flex-1 h-9 px-3 rounded-lg bg-[#E85A50] hover:bg-[#D1473D] disabled:opacity-60 text-white text-[11px] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        {busyActionId === 'create-inspection' ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                        ) : (
                          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                        <span>{isAr ? 'إرسال للزبون فوراً' : 'Envoyer au client'}</span>
                      </button>
                    </div>

                    {newInspPhotoUrl && (
                      <div className="flex items-center gap-2 text-[10px] text-[#0F8A5F] font-semibold">
                        <div className="w-9 h-9 rounded-md overflow-hidden border border-[#0F8A5F]/40 shrink-0">
                          <ResilientImage
                            src={newInspPhotoUrl}
                            alt="Workshop photo"
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <span>
                          {isAr
                            ? 'تم رفع صورة الفحص الحقيقية بنجاح'
                            : 'Photo d’inspection réelle téléversée'}
                        </span>
                      </div>
                    )}
                  </div>

                  {inspections.length === 0 ? (
                    <p className="py-5 text-center text-xs text-[#5A657D]">
                      {isAr
                        ? 'لا توجد تقارير فحص متزامنة بعد — أنشئ تقريراً أعلاه ليظهر فوراً في تطبيق الزبون.'
                        : 'Aucun rapport synchronisé — créez un devis ci-dessus pour l’envoyer au client.'}
                    </p>
                  ) : (
                    <div className="space-y-2 max-h-[260px] overflow-y-auto pe-1">
                      {inspections.map((rep) => (
                        <div
                          key={rep.id}
                          className="rounded-xl border border-[#E2E7F0] p-3 flex items-center gap-3 bg-white"
                        >
                          <div className="w-11 h-11 rounded-lg overflow-hidden border border-[#E2E7F0] shrink-0">
                            <ResilientImage
                              src={rep.photoUrl || IMAGES.garageInspection}
                              alt={rep.vehicleName}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-xs font-bold text-[#14182B]" dir="ltr">
                                {rep.reference}
                              </span>
                              <span
                                className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                  rep.status === 'paid'
                                    ? 'bg-[#0F8A5F]/15 text-[#0F8A5F]'
                                    : rep.status === 'approved'
                                      ? 'bg-[#192A57]/12 text-[#192A57]'
                                      : 'bg-[#D97706]/12 text-[#D97706]'
                                }`}
                              >
                                {rep.status === 'paid'
                                  ? isAr
                                    ? 'مدفوع Chargily'
                                    : 'Payé'
                                  : rep.status === 'approved'
                                    ? isAr
                                      ? 'معتمد'
                                      : 'Approuvé'
                                    : isAr
                                      ? 'بانتظار الزبون'
                                      : 'En attente'}
                              </span>
                            </div>
                            <p className="text-xs font-semibold text-[#14182B] truncate mt-0.5">
                              {rep.vehicleName}
                            </p>
                            <p className="text-[10px] text-[#5A657D] truncate">{rep.garageName}</p>
                          </div>
                          <span className="font-mono text-xs font-bold text-[#E85A50] tabular-num shrink-0">
                            {formatDzd(rep.grandTotalDzd, lang)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ) : activeConsoleTab === 'logs' ? (
                /* FIRESTORE PERMANENT PAYMENTS & +213 ALERT AUDIT LOGS */
                <div className="space-y-3.5">
                  {/* Photo Object Storage Info */}
                  <div className="rounded-xl border border-[#E2E7F0] bg-[#F7F8FA] p-3 flex items-center justify-between gap-2 text-[11px]">
                    <div className="flex items-center gap-2 min-w-0">
                      <Cloud className="w-4 h-4 text-[#192A57] shrink-0" aria-hidden="true" />
                      <span className="font-semibold text-[#14182B] truncate">
                        {uploadStorage?.persistent
                          ? isAr
                            ? 'تخزين الصور: Cloudinary سحابي دائم'
                            : 'Stockage photos : Cloudinary permanent'
                          : isAr
                            ? 'الصور على القرص المؤقت — أضف مفاتيح Cloudinary للديمومة'
                            : 'Photos sur disque local — ajoutez Cloudinary pour le cloud'}
                      </span>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold shrink-0 ${
                        uploadStorage?.persistent
                          ? 'bg-[#0F8A5F]/15 text-[#0F8A5F]'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {uploadStorage?.persistent ? 'Cloud' : 'Local'}
                    </span>
                  </div>

                  {/* Permanent Firestore Chargily Receipts */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#14182B]">
                        <CreditCard className="w-3.5 h-3.5 text-[#E85A50]" aria-hidden="true" />
                        {isAr ? 'سجل مدفوعات Chargily (Firestore)' : 'Paiements Chargily (Firestore)'}
                      </span>
                      <span className="font-mono text-[10px] text-[#5A657D]">
                        {paymentLogs.length}
                      </span>
                    </div>

                    {paymentLogs.length === 0 ? (
                      <p className="rounded-xl border border-dashed border-[#CBD5E1] py-4 px-3 text-center text-[11px] text-[#5A657D]">
                        {isAr
                          ? 'لا توجد عمليات Chargily مسجلة بعد — كل دفعة بالذهبية أو CIB تُحفظ هنا تلقائياً.'
                          : 'Aucun paiement Chargily enregistré — chaque transaction Edahabia/CIB est sauvegardée ici.'}
                      </p>
                    ) : (
                      <div className="space-y-2 max-h-[165px] overflow-y-auto pe-1">
                        {paymentLogs.map((pay) => (
                          <div
                            key={pay.id}
                            className="rounded-xl border border-[#E2E7F0] bg-white p-2.5 flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="font-mono text-[11px] font-bold text-[#14182B]" dir="ltr">
                                  {pay.orderReference}
                                </span>
                                <span
                                  className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                                    pay.status === 'paid'
                                      ? 'bg-[#0F8A5F]/15 text-[#0F8A5F]'
                                      : pay.status === 'pending'
                                        ? 'bg-amber-100 text-amber-800'
                                        : 'bg-red-100 text-red-700'
                                  }`}
                                >
                                  {pay.status.toUpperCase()}
                                </span>
                              </div>
                              <p className="text-[10px] text-[#5A657D] font-mono truncate mt-0.5" dir="ltr">
                                {pay.paymentMethod.toUpperCase()} · {pay.mode} · {pay.checkoutId.slice(0, 14)}
                              </p>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <span className="font-mono text-xs font-bold text-[#192A57] tabular-num">
                                {formatDzd(pay.amountDzd, lang)}
                              </span>
                              {pay.status !== 'paid' && (
                                <button
                                  type="button"
                                  disabled={busyActionId === `pay-${pay.checkoutId}`}
                                  onClick={async () => {
                                    setBusyActionId(`pay-${pay.checkoutId}`);
                                    try {
                                      const latest = await getChargilyCheckoutStatus(pay.checkoutId);
                                      await saveFirestorePaymentLog(pay.ownerId || user.uid, latest);
                                    } finally {
                                      setBusyActionId(null);
                                    }
                                  }}
                                  aria-label={isAr ? 'تحديث الحالة' : 'Vérifier'}
                                  className="p-1.5 rounded-lg border border-[#E2E7F0] hover:border-[#192A57] text-[#192A57] cursor-pointer"
                                >
                                  <RefreshCw
                                    className={`w-3 h-3 ${busyActionId === `pay-${pay.checkoutId}` ? 'animate-spin' : ''}`}
                                    aria-hidden="true"
                                  />
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Permanent Firestore +213 Alert Logs */}
                  <div className="space-y-2 pt-2 border-t border-[#EEF1F6]">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#14182B]">
                        <MessageCircle className="w-3.5 h-3.5 text-[#0F8A5F]" aria-hidden="true" />
                        {isAr ? 'سجل إشعارات +213 (Firestore)' : 'Journal alertes +213 (Firestore)'}
                      </span>
                      <span className="font-mono text-[10px] text-[#5A657D]">
                        {notificationLogs.length}
                      </span>
                    </div>

                    {notificationLogs.length === 0 ? (
                      <p className="rounded-xl border border-dashed border-[#CBD5E1] py-4 px-3 text-center text-[11px] text-[#5A657D]">
                        {isAr
                          ? 'لا توجد إشعارات مرسلة بعد.'
                          : 'Aucune alerte +213 envoyée pour le moment.'}
                      </p>
                    ) : (
                      <div className="space-y-1.5 max-h-[155px] overflow-y-auto pe-1">
                        {notificationLogs.map((item) => (
                          <div
                            key={item.id}
                            className="rounded-xl border border-[#E2E7F0] bg-white p-2.5 text-[11px]"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono font-bold text-[#14182B]" dir="ltr">
                                {item.phoneMasked}
                              </span>
                              <span className="text-[10px] font-semibold text-[#5A657D]">
                                {item.channel.toUpperCase()} · {item.deliveryMode === 'twilio' ? 'Twilio' : 'Lien'}
                              </span>
                            </div>
                            <p className="text-[10px] text-[#5A657D] mt-1 line-clamp-2">
                              {item.message}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ) : activeConsoleTab === 'fleet' ? (
                /* FLEET ROSTER TAB */
                <div className="space-y-3">
                  {isAdmin && (
                    <button
                      type="button"
                      disabled={busyActionId === 'seed-fleet'}
                      onClick={handleSeedFleet}
                      className="w-full h-10 rounded-xl bg-[#192A57] hover:bg-[#1E223D] text-white text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                    >
                      {busyActionId === 'seed-fleet' ? (
                        <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      ) : (
                        <Truck className="w-4 h-4 text-[#E85A50]" aria-hidden="true" />
                      )}
                      <span>
                        {isAr
                          ? 'تجهيز أسطول السطحات الافتراضي (3 ولايات)'
                          : 'Initialiser la flotte par défaut (3 wilayas)'}
                      </span>
                    </button>
                  )}

                  {drivers.length === 0 ? (
                    <p className="py-6 text-center text-xs text-[#5A657D]">
                      {isAr
                        ? 'لا توجد وحدات مسجلة في الأسطول بعد.'
                        : 'Aucune unité enregistrée dans la flotte.'}
                    </p>
                  ) : (
                    <div className="space-y-2.5 max-h-[340px] overflow-y-auto pe-1">
                      {drivers.map((drv) => (
                        <div
                          key={drv.id}
                          className="rounded-xl border border-[#E2E7F0] p-3 flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-[#14182B] truncate">
                              {drv.name}
                            </p>
                            <p className="text-[11px] text-[#5A657D] font-mono mt-0.5" dir="ltr">
                              {drv.plate} · W{drv.wilaya} · {drv.truckType}
                            </p>
                          </div>
                          {isAdmin || drv.uid === user.uid ? (
                            <button
                              type="button"
                              onClick={() =>
                                toggleDriverAvailability(drv.driverId, !drv.available)
                              }
                              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer shrink-0 transition-colors ${
                                drv.available
                                  ? 'bg-[#0F8A5F]/12 text-[#0F8A5F]'
                                  : 'bg-[#64748B]/15 text-[#475569]'
                              }`}
                            >
                              {drv.available
                                ? isAr
                                  ? 'متاح'
                                  : 'Dispo'
                                : isAr
                                  ? 'مشغول'
                                  : 'Occupé'}
                            </button>
                          ) : (
                            <span
                              className={`text-[11px] font-bold shrink-0 ${
                                drv.available ? 'text-[#0F8A5F]' : 'text-[#64748B]'
                              }`}
                            >
                              {drv.available
                                ? isAr
                                  ? 'متاح'
                                  : 'Dispo'
                                : isAr
                                  ? 'مشغول'
                                  : 'Occupé'}
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                /* REQUESTS & DRIVER DISPATCH LIST */
                <div className="space-y-3">
                  {/* Live Phone GPS Broadcaster Panel (visible in Driver Console tab) */}
                  {activeConsoleTab === 'driver' && (
                    <div className="rounded-xl border border-[#192A57]/20 bg-[#F7F8FA] p-3.5 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <div
                            className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                              gps.isTracking
                                ? 'bg-[#0F8A5F] text-white'
                                : 'bg-[#192A57] text-white'
                            }`}
                          >
                            <Smartphone className="w-4 h-4" aria-hidden="true" />
                          </div>
                          <div>
                            <p className="text-xs font-bold text-[#14182B]">
                              {isAr ? 'بث موقع هاتف السائق (GPS حي)' : 'GPS téléphone chauffeur en direct'}
                            </p>
                            <p className="text-[11px] text-[#5A657D]">
                              {selectedRequest
                                ? `${selectedRequest.reference} · ${selectedRequest.vehicleName}`
                                : isAr
                                  ? 'اختر مهمة نشطة أدناه لبدء البث'
                                  : 'Sélectionnez une mission active ci-dessous'}
                            </p>
                          </div>
                        </div>

                        {gps.isTracking && (
                          <span className="text-[10px] font-bold text-[#0F8A5F] shrink-0">
                            {gps.isSyncing
                              ? isAr
                                ? 'جاري المزامنة...'
                                : 'Sync...'
                              : isAr
                                ? 'البث نشط'
                                : 'En direct'}
                          </span>
                        )}
                      </div>

                      {selectedRequest && canOperateSelected ? (
                        <>
                          {/* Live Telemetry Summary Grid */}
                          <div className="grid grid-cols-3 gap-2">
                            <div className="rounded-lg bg-white border border-[#E2E7F0] px-2.5 py-2">
                              <p className="text-[10px] text-[#5A657D]">
                                {isAr ? 'المسافة للزبون' : 'Distance'}
                              </p>
                              <p className="text-xs font-bold font-mono text-[#14182B] tabular-num mt-0.5" dir="ltr">
                                {liveDistanceToTargetKm !== null
                                  ? `${liveDistanceToTargetKm.toFixed(1)} km`
                                  : '--'}
                              </p>
                            </div>
                            <div className="rounded-lg bg-white border border-[#E2E7F0] px-2.5 py-2">
                              <p className="text-[10px] text-[#5A657D]">
                                {isAr ? 'الوصول المتوقع' : 'ETA estimé'}
                              </p>
                              <p className="text-xs font-bold font-mono text-[#E85A50] tabular-num mt-0.5" dir="ltr">
                                {liveEtaMin !== null ? `${liveEtaMin} min` : '--'}
                              </p>
                            </div>
                            <div className="rounded-lg bg-white border border-[#E2E7F0] px-2.5 py-2">
                              <p className="text-[10px] text-[#5A657D]">
                                {isAr ? 'دقة GPS' : 'Précision'}
                              </p>
                              <p className="text-xs font-bold font-mono text-[#192A57] tabular-num mt-0.5" dir="ltr">
                                {gps.lastFix?.accuracyMeters != null
                                  ? `±${gps.lastFix.accuracyMeters} m`
                                  : '--'}
                              </p>
                            </div>
                          </div>

                          {/* Primary Start/Stop Live Phone GPS Controls */}
                          <div className="flex flex-wrap items-center gap-2">
                            {!gps.isTracking ? (
                              <button
                                type="button"
                                onClick={gps.startTracking}
                                className="flex-1 min-h-[42px] px-3.5 rounded-xl bg-[#E85A50] hover:bg-[#D1473D] text-white text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                              >
                                <LocateFixed className="w-4 h-4" aria-hidden="true" />
                                <span>
                                  {isAr
                                    ? 'بدء بث GPS من هاتفي'
                                    : 'Démarrer le GPS téléphone'}
                                </span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={gps.stopTracking}
                                className="flex-1 min-h-[42px] px-3.5 rounded-xl bg-[#1E223D] hover:bg-[#192A57] text-white text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                              >
                                <Square className="w-3.5 h-3.5 text-[#E85A50]" aria-hidden="true" />
                                <span>
                                  {isAr ? 'إيقاف بث GPS' : 'Arrêter le GPS'}
                                </span>
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={gps.syncFixNow}
                              className="min-h-[42px] px-3 rounded-xl bg-white border border-[#D8DFE9] hover:border-[#192A57] text-[#14182B] text-[11px] font-semibold cursor-pointer"
                            >
                              {isAr ? 'إرسال موقعي الآن' : 'Envoyer 1 point'}
                            </button>
                          </div>

                          {/* Sync Confirmation Line */}
                          {gps.lastFix && (
                            <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-[#5A657D] font-mono tabular-num" dir="ltr">
                              <span>
                                {gps.lastFix.lat.toFixed(5)}, {gps.lastFix.lng.toFixed(5)}
                                {gps.lastFix.speedKmh !== null ? ` · ${gps.lastFix.speedKmh} km/h` : ''}
                              </span>
                              <span>
                                {gps.lastSyncedAt
                                  ? `${isAr ? 'تحديث' : 'Sync'} ${new Date(gps.lastSyncedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })} (${gps.syncCount})`
                                  : isAr
                                    ? 'بانتظار الإرسال...'
                                    : 'En attente...'}
                              </span>
                            </div>
                          )}

                          {/* Auto Arrival Cue within 150m of Pickup */}
                          {arrivedAtPickup && (
                            <div className="rounded-lg bg-[#0F8A5F]/12 border border-[#0F8A5F]/25 p-2.5 flex items-center justify-between gap-2">
                              <span className="text-[11px] font-bold text-[#0F8A5F]">
                                {isAr
                                  ? 'وصلت إلى موقع الزبون (أقل من 150م)'
                                  : 'Arrivé chez le client (< 150 m)'}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  void handleAdvanceStatus(selectedRequest, 'awaiting_approval')
                                }
                                className="px-2.5 py-1 rounded-lg bg-[#0F8A5F] text-white text-[10px] font-bold cursor-pointer shrink-0"
                              >
                                {isAr ? 'تأكيد الوصول للورشة' : 'Confirmer prise en charge'}
                              </button>
                            </div>
                          )}

                          {gpsErrorText && (
                            <div
                              role="alert"
                              className="rounded-lg bg-[#E85A50]/10 border border-[#E85A50]/30 p-2.5 flex items-start gap-2 text-[11px] text-[#B91C1C]"
                            >
                              <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                              <span>{gpsErrorText}</span>
                            </div>
                          )}
                        </>
                      ) : (
                        <p className="text-[11px] text-[#5A657D] leading-relaxed">
                          {isAr
                            ? 'قم بتعيين سطحة لطلب نشط أولاً (أو اختر مهمة مخصصة لك) لتفعيل البث المباشر لموقع الهاتف.'
                            : 'Assignez d’abord un plateau à une demande active (ou sélectionnez une mission assignée) pour activer le GPS téléphone.'}
                        </p>
                      )}
                    </div>
                  )}

                  {/* Status Filter Row */}
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        { id: 'all', label: isAr ? 'الكل' : 'Tous' },
                        { id: 'searching', label: isAr ? 'قيد البحث' : 'Recherche' },
                        { id: 'en_route', label: isAr ? 'في الطريق' : 'En route' },
                        { id: 'completed', label: isAr ? 'مكتمل' : 'Terminés' },
                      ] as const
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setStatusFilter(f.id)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                          statusFilter === f.id
                            ? 'bg-[#192A57] text-white border-[#192A57]'
                            : 'bg-white text-[#5A657D] border-[#E2E7F0] hover:border-[#192A57]'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>

                  {visibleRequests.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-[#CBD5E1] p-6 text-center space-y-2">
                      <MapPin className="w-5 h-5 text-[#5A657D] mx-auto" aria-hidden="true" />
                      <p className="text-xs font-semibold text-[#14182B]">
                        {activeConsoleTab === 'driver' && !isAdmin
                          ? isAr
                            ? 'لا توجد مهام موجّهة لحسابك كسائق حالياً.'
                            : 'Aucune mission assignée à votre compte chauffeur.'
                          : isAr
                            ? 'لا توجد طلبات مسجلة بعد — اضغط "إضافة طلب توجيه" أو أرسل طلباً من تطبيق الزبون.'
                            : 'Aucune demande enregistrée — créez une demande ou attendez un client.'}
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2.5 max-h-[340px] overflow-y-auto pe-1">
                      {visibleRequests.map((req) => {
                        const isSelected = selectedRequest?.id === req.id;
                        const nextSt = nextStatusFor(req.status);
                        const canDriverOperate =
                          isAdmin || (req.assignedDriverUid !== '' && req.assignedDriverUid === user.uid);
                        const canOwnerCancel =
                          req.ownerId === user.uid && req.status === 'searching';

                        return (
                          <div
                            key={req.id}
                            onClick={() => setSelectedRequestId(req.id)}
                            role="button"
                            tabIndex={0}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                setSelectedRequestId(req.id);
                              }
                            }}
                            className={`rounded-xl border p-3.5 transition-all cursor-pointer space-y-2.5 ${
                              isSelected
                                ? 'border-[#E85A50] bg-[#FAFBFD] shadow-xs'
                                : 'border-[#E2E7F0] bg-white hover:border-[#192A57]/40'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                  <span className="font-mono text-xs font-bold text-[#14182B]" dir="ltr">
                                    {req.reference}
                                  </span>
                                  <span
                                    className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${statusMeta[req.status].colorClass}`}
                                  >
                                    {statusMeta[req.status].label}
                                  </span>
                                </div>
                                <p className="text-xs font-semibold text-[#14182B] mt-1 truncate">
                                  {req.vehicleName} · {req.locationLabel}
                                </p>
                                <p className="text-[11px] text-[#5A657D] mt-0.5">
                                  {req.assignedDriverName
                                    ? `${isAr ? 'السائق:' : 'Chauffeur :'} ${req.assignedDriverName}`
                                    : isAr
                                      ? 'لم يتم تعيين سطحة بعد'
                                      : 'En attente d’affectation'}
                                </p>
                                {(req.customerPhone || req.conditionPhotos.length > 0) && (
                                  <div className="flex flex-wrap items-center gap-2.5 mt-1 text-[10px] text-[#5A657D]">
                                    {req.customerPhone && (
                                      <span className="inline-flex items-center gap-1 font-mono font-semibold text-[#192A57]" dir="ltr">
                                        <Phone className="w-3 h-3 text-[#0F8A5F]" aria-hidden="true" />
                                        {req.customerPhone}
                                      </span>
                                    )}
                                    {req.conditionPhotos.length > 0 && (
                                      <span className="inline-flex items-center gap-1 font-semibold text-[#0F8A5F]">
                                        <Camera className="w-3 h-3" aria-hidden="true" />
                                        {isAr
                                          ? `${req.conditionPhotos.length} صور مرفقة`
                                          : `${req.conditionPhotos.length} photo(s)`}
                                      </span>
                                    )}
                                  </div>
                                )}
                              </div>
                              <span className="font-mono text-xs font-bold text-[#192A57] tabular-num shrink-0">
                                {formatDzd(req.totalDzd, lang)}
                              </span>
                            </div>

                            {req.conditionPhotos.length > 0 && (
                              <div
                                className="flex items-center gap-1.5 pt-1"
                                onClick={(e) => e.stopPropagation()}
                              >
                                {req.conditionPhotos.map((photoUrl, idx) => (
                                  <button
                                    key={`${req.id}-thumb-${idx}`}
                                    type="button"
                                    onClick={() => setZoomedPhotoUrl(photoUrl)}
                                    className="w-11 h-9 rounded-lg overflow-hidden border border-[#E2E7F0] hover:border-[#E85A50] cursor-pointer shrink-0"
                                  >
                                    <ResilientImage
                                      src={photoUrl}
                                      alt={`${req.vehicleName} ${idx + 1}`}
                                      className="w-full h-full object-cover"
                                    />
                                  </button>
                                ))}
                              </div>
                            )}

                            {/* Action Row: Admin Assign / 1-Tap Alert / Driver GPS & Stage / Owner Cancel */}
                            <div
                              className="pt-2 border-t border-[#EEF1F6] flex flex-wrap items-center gap-2"
                              onClick={(e) => e.stopPropagation()}
                            >
                              {isAdmin && req.status === 'searching' && (
                                <button
                                  type="button"
                                  disabled={busyActionId === req.id}
                                  onClick={() => {
                                    const fallbackDriver: FleetDriver = drivers[0] || {
                                      id: 'drv-ahmed-31',
                                      driverId: 'drv-ahmed-31',
                                      uid: user.uid,
                                      name: 'Ahmed Benali · سطحة وهران 01',
                                      truckType: 'hydraulic',
                                      plate: '04192-319-31',
                                      wilaya: req.wilayaCode,
                                      available: true,
                                      lat: Number((req.pickupLat - 0.015).toFixed(5)),
                                      lng: Number((req.pickupLng - 0.018).toFixed(5)),
                                    };
                                    void handleAssignDriver(req, fallbackDriver);
                                  }}
                                  className="px-2.5 py-1.5 rounded-lg bg-[#192A57] hover:bg-[#1E223D] text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>{isAr ? 'توجيه سطحة الآن' : 'Assigner plateau'}</span>
                                </button>
                              )}

                              {req.customerPhone && (
                                <button
                                  type="button"
                                  disabled={sendingChannel !== null}
                                  onClick={() => void handleSendCustomerAlert('whatsapp', req)}
                                  className="px-2.5 py-1.5 rounded-lg bg-[#0F8A5F] hover:bg-[#0C714E] disabled:opacity-60 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>{isAr ? 'تنبيه واتساب' : 'Alerter client'}</span>
                                </button>
                              )}

                              {canDriverOperate &&
                                req.status !== 'completed' &&
                                req.status !== 'cancelled' && (
                                  <button
                                    type="button"
                                    disabled={busyActionId === `gps-${req.id}`}
                                    onClick={() => void handleMoveDriverCloser(req)}
                                    className="px-2.5 py-1.5 rounded-lg bg-[#E85A50]/12 hover:bg-[#E85A50]/20 text-[#E85A50] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                                  >
                                    <Navigation className="w-3.5 h-3.5" aria-hidden="true" />
                                    <span>{isAr ? 'تحريك السطحة GPS' : 'Avancer GPS'}</span>
                                  </button>
                                )}

                              {canDriverOperate && nextSt && (
                                <button
                                  type="button"
                                  disabled={busyActionId === `st-${req.id}`}
                                  onClick={() => void handleAdvanceStatus(req, nextSt)}
                                  className="px-2.5 py-1.5 rounded-lg bg-[#0F8A5F]/12 hover:bg-[#0F8A5F]/20 text-[#0F8A5F] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>
                                    {nextSt === 'en_route'
                                      ? isAr
                                        ? 'بدء الانطلاق'
                                        : 'En route'
                                      : nextSt === 'awaiting_approval'
                                        ? isAr
                                          ? 'وصول للورشة'
                                          : 'Arrivé atelier'
                                        : isAr
                                          ? 'إنهاء المهمة'
                                          : 'Terminer'}
                                  </span>
                                </button>
                              )}

                              {canOwnerCancel && (
                                <button
                                  type="button"
                                  disabled={busyActionId === `cancel-${req.id}`}
                                  onClick={() => void handleCancelOrder(req)}
                                  className="px-2.5 py-1.5 rounded-lg bg-[#F1F5F9] hover:bg-[#E2E8F0] text-[#475569] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>{isAr ? 'إلغاء' : 'Annuler'}</span>
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Full-Resolution Condition Photo Lightbox */}
        {zoomedPhotoUrl && (
          <div
            role="dialog"
            aria-modal="true"
            onClick={() => setZoomedPhotoUrl(null)}
            className="fixed inset-0 z-50 bg-[#14182B]/85 backdrop-blur-xs flex items-center justify-center p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="relative max-w-2xl w-full bg-white rounded-2xl overflow-hidden border border-white/20 shadow-xl"
            >
              <button
                type="button"
                aria-label={isAr ? 'إغلاق الصورة' : 'Fermer'}
                onClick={() => setZoomedPhotoUrl(null)}
                className="absolute top-3 end-3 z-10 w-9 h-9 rounded-full bg-[#1E223D]/85 text-white hover:bg-[#E85A50] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
              <ResilientImage
                src={zoomedPhotoUrl}
                alt={isAr ? 'صورة حالة المركبة' : 'Photo d’état du véhicule'}
                className="w-full max-h-[80vh] object-contain bg-[#14182B]"
              />
            </div>
          </div>
        )}

        {/* Quiet Owner-Only Link to Design System / Showcase Archive (hidden from customers) */}
        {!isDriverPortal && onOpenShowcase && (
          <div className="mt-8 pt-6 border-t border-[#E2E7F0] flex flex-wrap items-center justify-between gap-3 text-xs text-[#5A657D]">
            <span>
              {isAr
                ? 'معرض نظام التصميم ودراسة الحالة معزول عن واجهة الزبائن.'
                : 'Le dossier vitrine et Design System est isolé de l’application client.'}
            </span>
            <button
              type="button"
              onClick={onOpenShowcase}
              className="font-semibold text-[#192A57] hover:text-[#E85A50] underline cursor-pointer"
            >
              {isAr ? 'فتح معرض التصميم الداخلي (/showcase)' : 'Ouvrir l’archive Design System (/showcase)'}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
