import { auth } from '../firebase';
import type { Vehicle } from '../data/abbasAutoData';

export type ServiceType = 'towing' | 'mobile' | 'garage' | 'parts';
export type FlatbedType = 'hydraulic' | 'standard';
export type PaymentMethod = 'cod' | 'edahabia' | 'cib';
export type RequestStatus = 'searching' | 'en_route' | 'awaiting_approval' | 'completed';

export interface ServiceRequest {
  id: string;
  reference: string;
  serviceType: ServiceType;
  vehicleId: string;
  vehicleName: string;
  flatbedType: FlatbedType;
  wilayaId: string;
  locationLabel: string;
  paymentMethod: PaymentMethod;
  totalDzd: number;
  status: RequestStatus;
  createdAt: string;
}

export interface CreateVehiclePayload {
  name: string;
  plate?: string;
  fuel: 'gpl' | 'essence' | 'diesel';
  year?: number;
  mileageKm?: number;
}

export interface CreateRequestPayload {
  serviceType: ServiceType;
  vehicleId: string;
  vehicleName: string;
  flatbedType: FlatbedType;
  wilayaId: string;
  locationLabel: string;
  paymentMethod: PaymentMethod;
  totalDzd: number;
}

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

const rawApiBase =
  typeof import.meta.env.VITE_API_URL === 'string'
    ? import.meta.env.VITE_API_URL.trim().replace(/\/+$/, '')
    : '';
const API_BASE = /^(\/|https?:\/\/)/i.test(rawApiBase) ? rawApiBase : '/api';

async function requestJson<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const token = auth.currentUser ? await auth.currentUser.getIdToken().catch(() => null) : null;
  const authHeader: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {};

  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...authHeader,
      ...(options.headers || {}),
    },
  });

  const payload = await response.json().catch(() => ({}));

  if (!response.ok) {
    const message =
      typeof payload?.error === 'string'
        ? payload.error
        : `تعذر الاتصال بالخادم (HTTP ${response.status})`;
    throw new ApiError(message, response.status);
  }

  return payload as T;
}

// ================= VEHICLES API (كراجي) =================
export async function getVehicles(): Promise<Vehicle[]> {
  const res = await requestJson<{ data: Vehicle[] }>('/vehicles');
  return res.data;
}

export async function createVehicle(payload: CreateVehiclePayload): Promise<Vehicle> {
  const res = await requestJson<{ data: Vehicle }>('/vehicles', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function updateVehicle(
  id: string,
  patch: Partial<Pick<Vehicle, 'name' | 'plate' | 'mileageKm'>>
): Promise<Vehicle> {
  const res = await requestJson<{ data: Vehicle }>(`/vehicles/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(patch),
  });
  return res.data;
}

export async function deleteVehicle(id: string): Promise<{ deleted: boolean; id: string }> {
  return requestJson<{ deleted: boolean; id: string }>(`/vehicles/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

// ================= SERVICE REQUESTS API (طلبات السطحة والصيانة) =================
export async function getServiceRequests(): Promise<ServiceRequest[]> {
  const res = await requestJson<{ data: ServiceRequest[] }>('/requests');
  return res.data;
}

export async function createServiceRequest(
  payload: CreateRequestPayload
): Promise<ServiceRequest> {
  const res = await requestJson<{ data: ServiceRequest }>('/requests', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function updateServiceRequestStatus(
  id: string,
  status: RequestStatus
): Promise<ServiceRequest> {
  const res = await requestJson<{ data: ServiceRequest }>(`/requests/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
  return res.data;
}

export async function deleteServiceRequest(id: string): Promise<{ deleted: boolean; id: string }> {
  return requestJson<{ deleted: boolean; id: string }>(`/requests/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

// ================= CHARGILY PAY V2 (EDAHABIA / CIB) =================
export type ChargilyMethod = 'edahabia' | 'cib';
export type ChargilyStatus = 'pending' | 'paid' | 'failed' | 'canceled' | 'expired';

export interface ChargilyConfigInfo {
  configured: boolean;
  mode: 'test' | 'live';
}

export interface ChargilyCheckoutRecord {
  checkoutId: string;
  orderId: string;
  orderReference: string;
  amountDzd: number;
  paymentMethod: ChargilyMethod;
  mode: 'test' | 'live';
  status: ChargilyStatus;
  checkoutUrl: string;
  description: string;
  createdAt: string;
  updatedAt: string;
  paidAt?: string;
}

export interface CreateChargilyCheckoutPayload {
  orderId: string;
  orderReference: string;
  amountDzd: number;
  paymentMethod: ChargilyMethod;
  description?: string;
  locale?: 'ar' | 'fr' | 'en';
}

export async function getChargilyConfig(): Promise<ChargilyConfigInfo> {
  return requestJson<ChargilyConfigInfo>('/payments/chargily/config');
}

export async function createChargilyCheckout(
  payload: CreateChargilyCheckoutPayload
): Promise<ChargilyCheckoutRecord> {
  const res = await requestJson<{ data: ChargilyCheckoutRecord }>(
    '/payments/chargily/checkout',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    }
  );
  return res.data;
}

export async function getChargilyCheckoutStatus(
  checkoutId: string
): Promise<ChargilyCheckoutRecord> {
  const res = await requestJson<{ data: ChargilyCheckoutRecord }>(
    `/payments/chargily/status/${encodeURIComponent(checkoutId)}`
  );
  return res.data;
}

// ================= REAL PHOTO UPLOADS =================
export interface UploadStorageConfig {
  provider: 'cloudinary' | 'local_ephemeral';
  persistent: boolean;
}

export interface UploadedPhotoRecord {
  url: string;
  filename: string;
  sizeBytes: number;
  mimeType: string;
  storage?: 'cloudinary' | 'local_ephemeral';
  uploadedAt: string;
}

export async function getUploadStorageConfig(): Promise<UploadStorageConfig> {
  return requestJson<UploadStorageConfig>('/uploads/config');
}

export async function uploadPhoto(dataUrl: string): Promise<UploadedPhotoRecord> {
  const res = await requestJson<{ data: UploadedPhotoRecord }>('/uploads/photo', {
    method: 'POST',
    body: JSON.stringify({ dataUrl }),
  });
  return res.data;
}

// ================= WHATSAPP / SMS ALERTS (+213) =================
export type NotificationChannel = 'whatsapp' | 'sms';
export type NotificationEvent = 'dispatched' | 'arrived' | 'quote_ready' | 'completed';

export interface NotificationConfigInfo {
  twilioSmsConfigured: boolean;
  twilioWhatsappConfigured: boolean;
}

export interface NotificationRecord {
  id: string;
  phone: string;
  channel: NotificationChannel;
  event: NotificationEvent;
  reference: string;
  message: string;
  deliveryMode: 'twilio' | 'direct_link';
  providerSid?: string;
  whatsappUrl: string;
  smsUrl: string;
  createdAt: string;
}

export interface SendNotificationPayload {
  phone: string;
  channel: NotificationChannel;
  event: NotificationEvent;
  lang: 'ar' | 'fr';
  reference: string;
  vehicleName: string;
  driverName?: string;
  etaMinutes?: number;
  totalDzd?: number;
  customMessage?: string;
}

export async function getNotificationConfig(): Promise<NotificationConfigInfo> {
  return requestJson<NotificationConfigInfo>('/notifications/config');
}

export async function getNotificationHistory(): Promise<NotificationRecord[]> {
  const res = await requestJson<{ data: NotificationRecord[] }>('/notifications');
  return res.data;
}

export async function sendAlgerianNotification(
  payload: SendNotificationPayload
): Promise<NotificationRecord> {
  const res = await requestJson<{ data: NotificationRecord }>('/notifications/send', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return res.data;
}

// ================= OBD2 SCANNER & AI DTC ANALYSIS =================
export type ScannerSeverity = 'healthy' | 'warning' | 'critical';

export interface DtcRecommendedPart {
  name: string;
  category: string;
  urgency: 'immediate' | 'soon' | 'routine';
}

export interface DtcAnalysisResult {
  code: string;
  title: string;
  severity: ScannerSeverity;
  explanation: string;
  likelyCauses: string[];
  recommendedParts: DtcRecommendedPart[];
  canDriveSafely: {
    safe: boolean;
    note: string;
  };
}

export interface AnalyzeDtcPayload {
  code?: string;
  imageUrl?: string;
  vehicleInfo: string;
  lang: 'ar' | 'fr';
}

export async function analyzeObdDtc(payload: AnalyzeDtcPayload): Promise<DtcAnalysisResult> {
  const res = await requestJson<{ data: DtcAnalysisResult }>('/scanner/analyze-dtc', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return res.data;
}


