import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Timestamp,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type { Vehicle } from '../data/abbasAutoData';
import type {
  ChargilyCheckoutRecord,
  ChargilyMethod,
  ChargilyStatus,
  NotificationChannel,
  NotificationEvent,
  NotificationRecord,
} from './apiService';

export type DispatchStatus =
  | 'searching'
  | 'en_route'
  | 'awaiting_approval'
  | 'completed'
  | 'cancelled';

export interface FirestoreServiceRequest {
  id: string;
  ownerId: string;
  ownerName: string;
  reference: string;
  serviceType: 'towing' | 'mobile' | 'garage' | 'parts';
  vehicleId: string;
  vehicleName: string;
  flatbedType: 'hydraulic' | 'standard';
  wilayaCode: string;
  locationLabel: string;
  pickupLat: number;
  pickupLng: number;
  dropoffLat: number;
  dropoffLng: number;
  paymentMethod: 'cod' | 'edahabia' | 'cib';
  totalDzd: number;
  status: DispatchStatus;
  assignedDriverId: string;
  assignedDriverUid: string;
  assignedDriverName: string;
  driverLat: number;
  driverLng: number;
  customerPhone: string;
  conditionPhotos: string[];
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface FleetDriver {
  id: string;
  driverId: string;
  uid: string;
  name: string;
  truckType: 'hydraulic' | 'standard' | 'mobile_van';
  plate: string;
  wilaya: string;
  available: boolean;
  lat: number;
  lng: number;
}

function mapDocToVehicle(id: string, data: Record<string, unknown>): Vehicle {
  const fuel = data.fuel === 'essence' || data.fuel === 'diesel' ? data.fuel : 'gpl';
  const engineMap = {
    gpl: { ar: '1.6 MPI + سيرغاز (GPL)', fr: '1.6 MPI + GPL (Sirghaz)' },
    essence: { ar: '1.2 TCe بنزين', fr: '1.2 TCe Essence' },
    diesel: { ar: '2.0 TDI ديزل', fr: '2.0 TDI Diesel' },
  };
  const fuelTagMap = {
    gpl: { ar: 'بنزين / GPL', fr: 'Essence / GPL' },
    essence: { ar: 'بنزين', fr: 'Essence' },
    diesel: { ar: 'مازوت / ديزل', fr: 'Diesel' },
  };

  return {
    id,
    name: String(data.name || 'Vehicle'),
    year: Number(data.year || 2022),
    engine: engineMap[fuel],
    fuelTag: fuelTagMap[fuel],
    plate: String(data.plate || '00000-122-31'),
    vin: String(data.vin || ''),
    mileageKm: Number(data.mileageKm || 0),
    nextServiceKm: Number(data.nextServiceKm || 10000),
    controlTechniqueDate: { ar: 'جوان 2027', fr: 'Juin 2027' },
    bodyType:
      data.bodyType === 'hatchback' || data.bodyType === 'compact'
        ? data.bodyType
        : 'sedan',
  };
}

// ================= VEHICLES (MY GARAGE) =================

export function subscribeUserVehicles(
  ownerId: string,
  onData: (vehicles: Vehicle[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const q = query(
    collection(db, 'vehicles'),
    where('ownerId', '==', ownerId),
    limit(50)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((d) =>
        mapDocToVehicle(d.id, d.data() as Record<string, unknown>)
      );
      onData(list);
    },
    (error) => {
      if (onError) onError(error);
      handleFirestoreError(error, OperationType.LIST, 'vehicles');
    }
  );
}

export async function addFirestoreVehicle(
  ownerId: string,
  payload: {
    name: string;
    plate?: string;
    fuel: 'gpl' | 'essence' | 'diesel';
    year?: number;
  }
): Promise<string> {
  const cleanName = payload.name.trim().slice(0, 80);
  const cleanPlate = (payload.plate?.trim() || '09142-122-31').slice(0, 32);
  const year = Math.min(2035, Math.max(1970, Math.round(payload.year || 2022)));
  try {
    const ref = await addDoc(collection(db, 'vehicles'), {
      ownerId,
      name: cleanName,
      year,
      fuel: payload.fuel,
      plate: cleanPlate,
      vin: `VF1AA${Date.now().toString().slice(-10)}`.slice(0, 32),
      mileageKm: 42000,
      nextServiceKm: 50000,
      bodyType: 'sedan',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'vehicles');
  }
}

export async function updateFirestoreVehicleMileage(
  vehicleId: string,
  nextMileageKm: number
): Promise<void> {
  const bounded = Math.min(2000000, Math.max(0, Math.round(nextMileageKm)));
  try {
    await updateDoc(doc(db, 'vehicles', vehicleId), {
      mileageKm: bounded,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `vehicles/${vehicleId}`);
  }
}

export async function deleteFirestoreVehicle(vehicleId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'vehicles', vehicleId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `vehicles/${vehicleId}`);
  }
}

// ================= SERVICE REQUESTS (DISPATCH) =================

function mapDocToRequest(id: string, data: Record<string, unknown>): FirestoreServiceRequest {
  return {
    id,
    ownerId: String(data.ownerId || ''),
    ownerName: String(data.ownerName || 'Client'),
    reference: String(data.reference || '#AA-00000'),
    serviceType:
      data.serviceType === 'mobile' ||
      data.serviceType === 'garage' ||
      data.serviceType === 'parts'
        ? data.serviceType
        : 'towing',
    vehicleId: String(data.vehicleId || ''),
    vehicleName: String(data.vehicleName || 'Renault Symbol'),
    flatbedType: data.flatbedType === 'standard' ? 'standard' : 'hydraulic',
    wilayaCode: String(data.wilayaCode || '31'),
    locationLabel: String(data.locationLabel || 'Oran - Bir El Djir'),
    pickupLat: Number(data.pickupLat ?? 35.7225),
    pickupLng: Number(data.pickupLng ?? -0.5624),
    dropoffLat: Number(data.dropoffLat ?? 35.7365),
    dropoffLng: Number(data.dropoffLng ?? -0.542),
    paymentMethod:
      data.paymentMethod === 'cod' || data.paymentMethod === 'cib'
        ? data.paymentMethod
        : 'edahabia',
    totalDzd: Number(data.totalDzd ?? 3200),
    status:
      data.status === 'en_route' ||
      data.status === 'awaiting_approval' ||
      data.status === 'completed' ||
      data.status === 'cancelled'
        ? data.status
        : 'searching',
    assignedDriverId: String(data.assignedDriverId || ''),
    assignedDriverUid: String(data.assignedDriverUid || ''),
    assignedDriverName: String(data.assignedDriverName || ''),
    driverLat: Number(data.driverLat ?? 35.7065),
    driverLng: Number(data.driverLng ?? -0.592),
    customerPhone: String(data.customerPhone || ''),
    conditionPhotos: Array.isArray(data.conditionPhotos)
      ? data.conditionPhotos
          .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
          .slice(0, 4)
      : [],
    createdAt: (data.createdAt as Timestamp | null) ?? null,
    updatedAt: (data.updatedAt as Timestamp | null) ?? null,
  };
}

function sortRequestsNewestFirst(items: FirestoreServiceRequest[]): FirestoreServiceRequest[] {
  return [...items].sort((a, b) => {
    const aMs = a.createdAt?.toMillis?.() ?? 0;
    const bMs = b.createdAt?.toMillis?.() ?? 0;
    return bMs - aMs;
  });
}

export function subscribeOwnerRequests(
  ownerId: string,
  onData: (requests: FirestoreServiceRequest[]) => void
): Unsubscribe {
  const q = query(
    collection(db, 'requests'),
    where('ownerId', '==', ownerId),
    limit(50)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) =>
        mapDocToRequest(d.id, d.data() as Record<string, unknown>)
      );
      onData(sortRequestsNewestFirst(items));
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'requests(owner)');
    }
  );
}

export function subscribeDriverRequests(
  driverUid: string,
  onData: (requests: FirestoreServiceRequest[]) => void
): Unsubscribe {
  const q = query(
    collection(db, 'requests'),
    where('assignedDriverUid', '==', driverUid),
    limit(50)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) =>
        mapDocToRequest(d.id, d.data() as Record<string, unknown>)
      );
      onData(sortRequestsNewestFirst(items));
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'requests(driver)');
    }
  );
}

export function subscribeAllRequests(
  onData: (requests: FirestoreServiceRequest[]) => void
): Unsubscribe {
  const q = query(collection(db, 'requests'), limit(50));
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) =>
        mapDocToRequest(d.id, d.data() as Record<string, unknown>)
      );
      onData(sortRequestsNewestFirst(items));
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'requests(all)');
    }
  );
}

export async function createFirestoreRequest(payload: {
  ownerId: string;
  ownerName: string;
  serviceType: 'towing' | 'mobile' | 'garage' | 'parts';
  vehicleId: string;
  vehicleName: string;
  flatbedType: 'hydraulic' | 'standard';
  wilayaCode: string;
  locationLabel: string;
  pickupLat: number;
  pickupLng: number;
  dropoffLat: number;
  dropoffLng: number;
  paymentMethod: 'cod' | 'edahabia' | 'cib';
  totalDzd: number;
  customerPhone?: string;
  conditionPhotos?: string[];
}): Promise<{ id: string; reference: string }> {
  const reference = `#AA-${Math.floor(10000 + Math.random() * 89999)}`;
  const startDriverLat = Number((payload.pickupLat - 0.016).toFixed(5));
  const startDriverLng = Number((payload.pickupLng - 0.022).toFixed(5));
  const safePhone = (payload.customerPhone || '').trim().slice(0, 32);
  const safePhotos = (payload.conditionPhotos || [])
    .filter(
      (url): url is string =>
        typeof url === 'string' &&
        (url.startsWith('https://') || url.startsWith('/api/uploads/'))
    )
    .map((url) => url.trim().slice(0, 300))
    .slice(0, 4);

  try {
    const docRef = await addDoc(collection(db, 'requests'), {
      ownerId: payload.ownerId,
      ownerName: (payload.ownerName || 'ABBAS AUTO Client').trim().slice(0, 80),
      reference,
      serviceType: payload.serviceType,
      vehicleId: payload.vehicleId.slice(0, 64),
      vehicleName: payload.vehicleName.trim().slice(0, 80),
      flatbedType: payload.flatbedType,
      wilayaCode: payload.wilayaCode.slice(0, 10),
      locationLabel: payload.locationLabel.trim().slice(0, 140),
      pickupLat: payload.pickupLat,
      pickupLng: payload.pickupLng,
      dropoffLat: payload.dropoffLat,
      dropoffLng: payload.dropoffLng,
      paymentMethod: payload.paymentMethod,
      totalDzd: Math.min(5000000, Math.max(0, Math.round(payload.totalDzd))),
      status: 'searching',
      assignedDriverId: '',
      assignedDriverUid: '',
      assignedDriverName: '',
      driverLat: startDriverLat,
      driverLng: startDriverLng,
      customerPhone: safePhone,
      conditionPhotos: safePhotos,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { id: docRef.id, reference };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'requests');
  }
}

export async function assignDriverToRequest(
  requestId: string,
  driver: {
    driverId: string;
    uid: string;
    name: string;
    lat: number;
    lng: number;
  }
): Promise<void> {
  try {
    await updateDoc(doc(db, 'requests', requestId), {
      assignedDriverId: driver.driverId.slice(0, 64),
      assignedDriverUid: driver.uid.slice(0, 128),
      assignedDriverName: driver.name.slice(0, 80),
      driverLat: driver.lat,
      driverLng: driver.lng,
      status: 'en_route',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `requests/${requestId}`);
  }
}

export async function updateRequestProgress(
  requestId: string,
  patch: {
    status?: DispatchStatus;
    driverLat?: number;
    driverLng?: number;
  }
): Promise<void> {
  try {
    const updatePayload: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (patch.status !== undefined) updatePayload.status = patch.status;
    if (patch.driverLat !== undefined) updatePayload.driverLat = patch.driverLat;
    if (patch.driverLng !== undefined) updatePayload.driverLng = patch.driverLng;

    await updateDoc(doc(db, 'requests', requestId), updatePayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `requests/${requestId}`);
  }
}

export async function cancelOwnerRequest(requestId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'requests', requestId), {
      status: 'cancelled',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `requests/${requestId}`);
  }
}

// ================= FLEET DRIVERS =================

export function subscribeFleetDrivers(
  onData: (drivers: FleetDriver[]) => void
): Unsubscribe {
  const q = query(collection(db, 'drivers'), limit(30));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: FleetDriver[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          driverId: String(data.driverId || d.id),
          uid: String(data.uid || ''),
          name: String(data.name || 'Driver'),
          truckType:
            data.truckType === 'standard' || data.truckType === 'mobile_van'
              ? data.truckType
              : 'hydraulic',
          plate: String(data.plate || '04192-319-31'),
          wilaya: String(data.wilaya || '31'),
          available: Boolean(data.available),
          lat: Number(data.lat ?? 35.7065),
          lng: Number(data.lng ?? -0.592),
        };
      });
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'drivers');
    }
  );
}

export async function seedDefaultFleetDrivers(adminUid: string): Promise<void> {
  const defaults: Array<Omit<FleetDriver, 'id'>> = [
    {
      driverId: 'drv-ahmed-31',
      uid: adminUid,
      name: 'Ahmed Benali · سطحة وهران 01',
      truckType: 'hydraulic',
      plate: '04192-319-31',
      wilaya: '31',
      available: true,
      lat: 35.7065,
      lng: -0.592,
    },
    {
      driverId: 'drv-karim-16',
      uid: '',
      name: 'Karim Mansouri · سطحة الجزائر 04',
      truckType: 'hydraulic',
      plate: '08831-121-16',
      wilaya: '16',
      available: true,
      lat: 36.7425,
      lng: 3.0432,
    },
    {
      driverId: 'drv-youssef-25',
      uid: '',
      name: 'Youssef Boudiaf · ميكانيكي قسنطينة',
      truckType: 'mobile_van',
      plate: '02940-123-25',
      wilaya: '25',
      available: true,
      lat: 36.265,
      lng: 6.578,
    },
  ];

  try {
    await Promise.all(
      defaults.map((drv) =>
        setDoc(doc(db, 'drivers', drv.driverId), {
          ...drv,
          updatedAt: serverTimestamp(),
        })
      )
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'drivers');
  }
}

export async function toggleDriverAvailability(
  driverId: string,
  available: boolean
): Promise<void> {
  try {
    await updateDoc(doc(db, 'drivers', driverId), {
      available,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `drivers/${driverId}`);
  }
}

export async function updateDriverUnitLocation(
  driverId: string,
  lat: number,
  lng: number
): Promise<void> {
  try {
    await updateDoc(doc(db, 'drivers', driverId), {
      lat: Number(lat.toFixed(6)),
      lng: Number(lng.toFixed(6)),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `drivers/${driverId}`);
  }
}

// ================= DIGITAL INSPECTION REPORTS (LIVE SYNC) =================

export type InspectionReportStatus = 'pending_approval' | 'approved' | 'paid';

export interface FirestoreInspectionReport {
  id: string;
  ownerId: string;
  ownerName: string;
  reference: string;
  vehicleName: string;
  garageName: string;
  status: InspectionReportStatus;
  photoUrl: string;
  selectedTiersJson: string;
  optionalIncludedJson: string;
  partsTotalDzd: number;
  laborTotalDzd: number;
  grandTotalDzd: number;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

function mapDocToInspection(
  id: string,
  data: Record<string, unknown>
): FirestoreInspectionReport {
  const rawStatus = data.status;
  const status: InspectionReportStatus =
    rawStatus === 'approved' || rawStatus === 'paid' ? rawStatus : 'pending_approval';
  return {
    id,
    ownerId: String(data.ownerId || ''),
    ownerName: String(data.ownerName || 'Client'),
    reference: String(data.reference || '#INSP-0000'),
    vehicleName: String(data.vehicleName || 'Renault Symbol'),
    garageName: String(data.garageName || 'ورشة عباس أوطو المعتمدة — بئر الجير'),
    status,
    photoUrl: String(data.photoUrl || ''),
    selectedTiersJson: String(data.selectedTiersJson || '{}'),
    optionalIncludedJson: String(data.optionalIncludedJson || '{}'),
    partsTotalDzd: Number(data.partsTotalDzd ?? 0),
    laborTotalDzd: Number(data.laborTotalDzd ?? 0),
    grandTotalDzd: Number(data.grandTotalDzd ?? 0),
    createdAt: (data.createdAt as Timestamp | null) ?? null,
    updatedAt: (data.updatedAt as Timestamp | null) ?? null,
  };
}

function sortInspectionsNewestFirst(
  items: FirestoreInspectionReport[]
): FirestoreInspectionReport[] {
  return [...items].sort((a, b) => {
    const aMs = a.createdAt?.toMillis?.() ?? 0;
    const bMs = b.createdAt?.toMillis?.() ?? 0;
    return bMs - aMs;
  });
}

export function subscribeUserInspections(
  ownerId: string,
  onData: (reports: FirestoreInspectionReport[]) => void
): Unsubscribe {
  const q = query(
    collection(db, 'inspections'),
    where('ownerId', '==', ownerId),
    limit(25)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((d) =>
        mapDocToInspection(d.id, d.data() as Record<string, unknown>)
      );
      onData(sortInspectionsNewestFirst(list));
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'inspections(owner)');
    }
  );
}

export function subscribeAllInspections(
  onData: (reports: FirestoreInspectionReport[]) => void
): Unsubscribe {
  const q = query(collection(db, 'inspections'), limit(40));
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((d) =>
        mapDocToInspection(d.id, d.data() as Record<string, unknown>)
      );
      onData(sortInspectionsNewestFirst(list));
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'inspections(all)');
    }
  );
}

export async function createFirestoreInspection(payload: {
  ownerId: string;
  ownerName: string;
  vehicleName: string;
  garageName: string;
  photoUrl?: string;
  selectedTiersJson: string;
  optionalIncludedJson: string;
  partsTotalDzd: number;
  laborTotalDzd: number;
  grandTotalDzd: number;
}): Promise<{ id: string; reference: string }> {
  const reference = `#INSP-${Math.floor(1000 + Math.random() * 8999)}`;
  try {
    const docRef = await addDoc(collection(db, 'inspections'), {
      ownerId: payload.ownerId.slice(0, 128),
      ownerName: (payload.ownerName || 'ABBAS AUTO Client').trim().slice(0, 80),
      reference,
      vehicleName: payload.vehicleName.trim().slice(0, 80),
      garageName: payload.garageName.trim().slice(0, 120),
      status: 'pending_approval',
      photoUrl: (payload.photoUrl || '').trim().slice(0, 300),
      selectedTiersJson: payload.selectedTiersJson.slice(0, 1000),
      optionalIncludedJson: payload.optionalIncludedJson.slice(0, 1000),
      partsTotalDzd: Math.min(5000000, Math.max(0, Math.round(payload.partsTotalDzd))),
      laborTotalDzd: Math.min(5000000, Math.max(0, Math.round(payload.laborTotalDzd))),
      grandTotalDzd: Math.min(5000000, Math.max(0, Math.round(payload.grandTotalDzd))),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { id: docRef.id, reference };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'inspections');
  }
}

export async function updateFirestoreInspection(
  inspectionId: string,
  patch: {
    photoUrl?: string;
    selectedTiersJson?: string;
    optionalIncludedJson?: string;
    partsTotalDzd?: number;
    laborTotalDzd?: number;
    grandTotalDzd?: number;
    status?: InspectionReportStatus;
  }
): Promise<void> {
  try {
    const updatePayload: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (patch.photoUrl !== undefined) updatePayload.photoUrl = patch.photoUrl.trim().slice(0, 300);
    if (patch.selectedTiersJson !== undefined) {
      updatePayload.selectedTiersJson = patch.selectedTiersJson.slice(0, 1000);
    }
    if (patch.optionalIncludedJson !== undefined) {
      updatePayload.optionalIncludedJson = patch.optionalIncludedJson.slice(0, 1000);
    }
    if (patch.partsTotalDzd !== undefined) {
      updatePayload.partsTotalDzd = Math.min(5000000, Math.max(0, Math.round(patch.partsTotalDzd)));
    }
    if (patch.laborTotalDzd !== undefined) {
      updatePayload.laborTotalDzd = Math.min(5000000, Math.max(0, Math.round(patch.laborTotalDzd)));
    }
    if (patch.grandTotalDzd !== undefined) {
      updatePayload.grandTotalDzd = Math.min(5000000, Math.max(0, Math.round(patch.grandTotalDzd)));
    }
    if (patch.status !== undefined) updatePayload.status = patch.status;

    await updateDoc(doc(db, 'inspections', inspectionId), updatePayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `inspections/${inspectionId}`);
  }
}

// ================= CHARGILY PAYMENT RECEIPTS (FIRESTORE) =================

export interface FirestorePaymentLog {
  id: string;
  checkoutId: string;
  ownerId: string;
  orderId: string;
  orderReference: string;
  amountDzd: number;
  paymentMethod: ChargilyMethod;
  mode: 'test' | 'live';
  status: ChargilyStatus;
  description: string;
  paidAtIso: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

const VALID_CHECKOUT_ID_RE = /^[a-zA-Z0-9_-]{4,80}$/;

function mapDocToPaymentLog(id: string, data: Record<string, unknown>): FirestorePaymentLog {
  const rawStatus = data.status;
  const status: ChargilyStatus =
    rawStatus === 'paid' ||
    rawStatus === 'failed' ||
    rawStatus === 'canceled' ||
    rawStatus === 'expired'
      ? rawStatus
      : 'pending';
  return {
    id,
    checkoutId: String(data.checkoutId || id),
    ownerId: String(data.ownerId || ''),
    orderId: String(data.orderId || ''),
    orderReference: String(data.orderReference || '#AA-PAY'),
    amountDzd: Number(data.amountDzd ?? 0),
    paymentMethod: data.paymentMethod === 'cib' ? 'cib' : 'edahabia',
    mode: data.mode === 'live' ? 'live' : 'test',
    status,
    description: String(data.description || ''),
    paidAtIso: String(data.paidAtIso || ''),
    createdAt: (data.createdAt as Timestamp | null) ?? null,
    updatedAt: (data.updatedAt as Timestamp | null) ?? null,
  };
}

function sortByCreatedDesc<T extends { createdAt?: Timestamp | null }>(items: T[]): T[] {
  return [...items].sort((a, b) => {
    const aMs = a.createdAt?.toMillis?.() ?? 0;
    const bMs = b.createdAt?.toMillis?.() ?? 0;
    return bMs - aMs;
  });
}

export async function saveFirestorePaymentLog(
  ownerId: string,
  record: ChargilyCheckoutRecord
): Promise<void> {
  const checkoutId = record.checkoutId.trim();
  if (!VALID_CHECKOUT_ID_RE.test(checkoutId)) return;

  const ref = doc(db, 'payments', checkoutId);
  const amountDzd = Math.min(5000000, Math.max(50, Math.round(record.amountDzd || 50)));
  const paidAtIso = (record.paidAt || '').slice(0, 40);

  try {
    const existingSnap = await getDoc(ref);
    if (existingSnap.exists()) {
      const prevStatus = existingSnap.data()?.status;
      if (prevStatus === 'paid') return;
      await updateDoc(ref, {
        status: record.status,
        paidAtIso,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        checkoutId,
        ownerId: ownerId.slice(0, 128),
        orderId: (record.orderId || checkoutId).slice(0, 80),
        orderReference: (record.orderReference || '#AA-PAY').slice(0, 40),
        amountDzd,
        paymentMethod: record.paymentMethod === 'cib' ? 'cib' : 'edahabia',
        mode: record.mode === 'live' ? 'live' : 'test',
        status: record.status,
        description: (record.description || '').slice(0, 160),
        paidAtIso,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `payments/${checkoutId}`);
  }
}

export function subscribeUserPayments(
  ownerId: string,
  onData: (payments: FirestorePaymentLog[]) => void
): Unsubscribe {
  const q = query(
    collection(db, 'payments'),
    where('ownerId', '==', ownerId),
    limit(30)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) =>
        mapDocToPaymentLog(d.id, d.data() as Record<string, unknown>)
      );
      onData(sortByCreatedDesc(items));
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'payments(owner)');
    }
  );
}

export function subscribeAllPayments(
  onData: (payments: FirestorePaymentLog[]) => void
): Unsubscribe {
  const q = query(collection(db, 'payments'), limit(40));
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) =>
        mapDocToPaymentLog(d.id, d.data() as Record<string, unknown>)
      );
      onData(sortByCreatedDesc(items));
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'payments(all)');
    }
  );
}

// ================= +213 NOTIFICATION AUDIT LOGS (FIRESTORE) =================

export interface FirestoreNotificationLog {
  id: string;
  senderId: string;
  phoneMasked: string;
  channel: NotificationChannel;
  event: NotificationEvent;
  reference: string;
  message: string;
  deliveryMode: 'twilio' | 'direct_link';
  providerSid: string;
  createdAt?: Timestamp | null;
}

export function maskAlgerianPhone(phone: string): string {
  const clean = phone.replace(/\s+/g, '');
  if (clean.length < 7) return '+213 ••••••';
  return `${clean.slice(0, 6)} ••• ${clean.slice(-3)}`.slice(0, 32);
}

function mapDocToNotificationLog(
  id: string,
  data: Record<string, unknown>
): FirestoreNotificationLog {
  const rawEvent = data.event;
  const event: NotificationEvent =
    rawEvent === 'arrived' || rawEvent === 'quote_ready' || rawEvent === 'completed'
      ? rawEvent
      : 'dispatched';
  return {
    id,
    senderId: String(data.senderId || ''),
    phoneMasked: String(data.phoneMasked || '+213 •••'),
    channel: data.channel === 'sms' ? 'sms' : 'whatsapp',
    event,
    reference: String(data.reference || '#AA-DISPATCH'),
    message: String(data.message || ''),
    deliveryMode: data.deliveryMode === 'twilio' ? 'twilio' : 'direct_link',
    providerSid: String(data.providerSid || ''),
    createdAt: (data.createdAt as Timestamp | null) ?? null,
  };
}

export async function addFirestoreNotificationLog(
  senderId: string,
  record: NotificationRecord
): Promise<string> {
  try {
    const docRef = await addDoc(collection(db, 'notifications'), {
      senderId: senderId.slice(0, 128),
      phoneMasked: maskAlgerianPhone(record.phone),
      channel: record.channel === 'sms' ? 'sms' : 'whatsapp',
      event: record.event,
      reference: (record.reference || '#AA-DISPATCH').slice(0, 32),
      message: (record.message || 'ABBAS AUTO').trim().slice(0, 400),
      deliveryMode: record.deliveryMode === 'twilio' ? 'twilio' : 'direct_link',
      providerSid: (record.providerSid || '').slice(0, 64),
      createdAt: serverTimestamp(),
    });
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'notifications');
  }
}

export function subscribeUserNotifications(
  senderId: string,
  onData: (items: FirestoreNotificationLog[]) => void
): Unsubscribe {
  const q = query(
    collection(db, 'notifications'),
    where('senderId', '==', senderId),
    limit(25)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((d) =>
        mapDocToNotificationLog(d.id, d.data() as Record<string, unknown>)
      );
      onData(sortByCreatedDesc(list));
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'notifications(sender)');
    }
  );
}

export function subscribeAllNotifications(
  onData: (items: FirestoreNotificationLog[]) => void
): Unsubscribe {
  const q = query(collection(db, 'notifications'), limit(30));
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((d) =>
        mapDocToNotificationLog(d.id, d.data() as Record<string, unknown>)
      );
      onData(sortByCreatedDesc(list));
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'notifications(all)');
    }
  );
}

// ================= OBD2 SCANNER REPORTS (FIRESTORE) =================

export type ScannerScanType = 'quick_scan' | 'pre_purchase' | 'mobile_emergency';
export type SystemHealthState = 'healthy' | 'warning' | 'critical' | 'pending';
export type ScannerReportStatus = 'booked' | 'in_progress' | 'completed' | 'paid' | 'cancelled';

export interface ScannerSystemsStatus {
  engine: SystemHealthState;
  abs: SystemHealthState;
  electrical: SystemHealthState;
  airbag: SystemHealthState;
}

export interface FirestoreScannerReport {
  id: string;
  ownerId: string;
  ownerName: string;
  vehicleId: string;
  vehicleName: string;
  scanType: ScannerScanType;
  wilayaCode: string;
  locationLabel: string;
  preferredSlot: string;
  customerPhone: string;
  paymentMethod: 'cod' | 'edahabia' | 'cib';
  healthScore: number;
  systemsStatus: ScannerSystemsStatus;
  dtcCodes: string[];
  totalDzd: number;
  reference: string;
  status: ScannerReportStatus;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

function normalizeSystemState(raw: unknown): SystemHealthState {
  if (raw === 'healthy' || raw === 'warning' || raw === 'critical') return raw;
  return 'pending';
}

function mapDocToScannerReport(
  id: string,
  data: Record<string, unknown>
): FirestoreScannerReport {
  const sys = (data.systemsStatus as Record<string, unknown> | undefined) || {};
  const scanType: ScannerScanType =
    data.scanType === 'pre_purchase' || data.scanType === 'mobile_emergency'
      ? data.scanType
      : 'quick_scan';
  const status: ScannerReportStatus =
    data.status === 'in_progress' ||
    data.status === 'completed' ||
    data.status === 'paid' ||
    data.status === 'cancelled'
      ? data.status
      : 'booked';

  return {
    id,
    ownerId: String(data.ownerId || ''),
    ownerName: String(data.ownerName || 'Client'),
    vehicleId: String(data.vehicleId || ''),
    vehicleName: String(data.vehicleName || 'Renault Symbol'),
    scanType,
    wilayaCode: String(data.wilayaCode || '31'),
    locationLabel: String(data.locationLabel || 'Oran - Bir El Djir'),
    preferredSlot: String(data.preferredSlot || ''),
    customerPhone: String(data.customerPhone || ''),
    paymentMethod:
      data.paymentMethod === 'edahabia' || data.paymentMethod === 'cib'
        ? data.paymentMethod
        : 'cod',
    healthScore: Math.min(100, Math.max(0, Math.round(Number(data.healthScore ?? 0)))),
    systemsStatus: {
      engine: normalizeSystemState(sys.engine),
      abs: normalizeSystemState(sys.abs),
      electrical: normalizeSystemState(sys.electrical),
      airbag: normalizeSystemState(sys.airbag),
    },
    dtcCodes: Array.isArray(data.dtcCodes)
      ? data.dtcCodes
          .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
          .slice(0, 12)
      : [],
    totalDzd: Math.min(5000000, Math.max(0, Math.round(Number(data.totalDzd ?? 0)))),
    reference: String(data.reference || '#SCN-0000'),
    status,
    createdAt: (data.createdAt as Timestamp | null) ?? null,
    updatedAt: (data.updatedAt as Timestamp | null) ?? null,
  };
}

export function subscribeUserScannerReports(
  ownerId: string,
  onData: (reports: FirestoreScannerReport[]) => void
): Unsubscribe {
  const q = query(
    collection(db, 'scannerReports'),
    where('ownerId', '==', ownerId),
    limit(25)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((d) =>
        mapDocToScannerReport(d.id, d.data() as Record<string, unknown>)
      );
      onData(sortByCreatedDesc(list));
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'scannerReports(owner)');
    }
  );
}

export async function createFirestoreScannerBooking(payload: {
  ownerId: string;
  ownerName: string;
  vehicleId: string;
  vehicleName: string;
  scanType: ScannerScanType;
  wilayaCode: string;
  locationLabel: string;
  preferredSlot: string;
  customerPhone: string;
  paymentMethod: 'cod' | 'edahabia' | 'cib';
}): Promise<{ id: string; reference: string }> {
  const reference = `#SCN-${Math.floor(1000 + Math.random() * 8999)}`;
  try {
    const docRef = await addDoc(collection(db, 'scannerReports'), {
      ownerId: payload.ownerId.slice(0, 128),
      ownerName: (payload.ownerName || 'ABBAS AUTO Client').trim().slice(0, 80),
      vehicleId: payload.vehicleId.slice(0, 64),
      vehicleName: payload.vehicleName.trim().slice(0, 80),
      scanType: payload.scanType,
      wilayaCode: payload.wilayaCode.slice(0, 10),
      locationLabel: payload.locationLabel.trim().slice(0, 140),
      preferredSlot: payload.preferredSlot.trim().slice(0, 64),
      customerPhone: payload.customerPhone.trim().slice(0, 32),
      paymentMethod: payload.paymentMethod,
      healthScore: 0,
      systemsStatus: {
        engine: 'pending',
        abs: 'pending',
        electrical: 'pending',
        airbag: 'pending',
      },
      dtcCodes: [],
      totalDzd: 0,
      reference,
      status: 'booked',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { id: docRef.id, reference };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'scannerReports');
  }
}

export async function cancelOwnerScannerBooking(reportId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'scannerReports', reportId), {
      status: 'cancelled',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `scannerReports/${reportId}`);
  }
}



