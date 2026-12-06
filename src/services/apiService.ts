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

const API_BASE = import.meta.env.VITE_API_URL || '/api';

async function requestJson<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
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
