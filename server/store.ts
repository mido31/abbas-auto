import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';

export interface BilingualText {
  ar: string;
  fr: string;
}

export interface VehicleRecord {
  id: string;
  name: string;
  year: number;
  engine: BilingualText;
  fuelTag: BilingualText;
  plate: string;
  vin: string;
  mileageKm: number;
  nextServiceKm: number;
  controlTechniqueDate: BilingualText;
  bodyType: 'sedan' | 'hatchback' | 'compact';
}

export type ServiceType = 'towing' | 'mobile' | 'garage' | 'parts';
export type FlatbedType = 'hydraulic' | 'standard';
export type PaymentMethod = 'cod' | 'edahabia' | 'cib';
export type RequestStatus = 'searching' | 'en_route' | 'awaiting_approval' | 'completed';

export interface ServiceRequestRecord {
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

export type ChargilyPaymentMethod = 'edahabia' | 'cib';
export type ChargilyPaymentStatus = 'pending' | 'paid' | 'failed' | 'canceled' | 'expired';

export interface ChargilyPaymentRecord {
  checkoutId: string;
  orderId: string;
  orderReference: string;
  amountDzd: number;
  paymentMethod: ChargilyPaymentMethod;
  mode: 'test' | 'live';
  status: ChargilyPaymentStatus;
  checkoutUrl: string;
  description: string;
  createdAt: string;
  updatedAt: string;
  paidAt?: string;
}

export type NotificationChannel = 'whatsapp' | 'sms';
export type NotificationEvent = 'dispatched' | 'arrived' | 'quote_ready' | 'completed';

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

interface DatabaseSchema {
  vehicles: VehicleRecord[];
  requests: ServiceRequestRecord[];
  payments: ChargilyPaymentRecord[];
  notifications: NotificationRecord[];
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_PATH = path.resolve(DATA_DIR, 'db.json');

const SEED_DATA: DatabaseSchema = {
  vehicles: [
    {
      id: 'symbol-2019',
      name: 'Renault Symbol',
      year: 2019,
      engine: { ar: '1.6 MPI + سيرغاز (GPL)', fr: '1.6 MPI + GPL (Sirghaz)' },
      fuelTag: { ar: 'بنزين / GPL', fr: 'Essence / GPL' },
      plate: '08412-119-31',
      vin: 'VF1L8SR0H62849103',
      mileageKm: 114200,
      nextServiceKm: 120000,
      controlTechniqueDate: { ar: 'أكتوبر 2026', fr: 'Octobre 2026' },
      bodyType: 'sedan',
    },
    {
      id: 'clio5-2021',
      name: 'Renault Clio 5',
      year: 2021,
      engine: { ar: '1.0 TCe بنزين', fr: '1.0 TCe Essence' },
      fuelTag: { ar: 'بنزين', fr: 'Essence' },
      plate: '00123-121-16',
      vin: 'VF1RJA00567120488',
      mileageKm: 58400,
      nextServiceKm: 60000,
      controlTechniqueDate: { ar: 'جوان 2027', fr: 'Juin 2027' },
      bodyType: 'hatchback',
    },
    {
      id: 'golf7-2018',
      name: 'Volkswagen Golf 7',
      year: 2018,
      engine: { ar: '2.0 TDI ديزل', fr: '2.0 TDI Diesel' },
      fuelTag: { ar: 'مازوت / ديزل', fr: 'Diesel' },
      plate: '14905-118-31',
      vin: 'WVWZZZAUZJP519244',
      mileageKm: 142800,
      nextServiceKm: 150000,
      controlTechniqueDate: { ar: 'جانفي 2027', fr: 'Janvier 2027' },
      bodyType: 'hatchback',
    },
    {
      id: 'i10-2021',
      name: 'Hyundai Grand i10',
      year: 2021,
      engine: { ar: '1.2 MPI + سيرغاز (GPL)', fr: '1.2 MPI + GPL' },
      fuelTag: { ar: 'بنزين / GPL', fr: 'Essence / GPL' },
      plate: '03219-121-31',
      vin: 'MALB251CLMM184029',
      mileageKm: 49300,
      nextServiceKm: 50000,
      controlTechniqueDate: { ar: 'مارس 2027', fr: 'Mars 2027' },
      bodyType: 'compact',
    },
  ],
  requests: [
    {
      id: 'req-seed-1',
      reference: '#AA-90481',
      serviceType: 'towing',
      vehicleId: 'symbol-2019',
      vehicleName: 'Renault Symbol',
      flatbedType: 'hydraulic',
      wilayaId: 'oran-bir-djir',
      locationLabel: 'وهران - بئر الجير (طريق الألفية)',
      paymentMethod: 'edahabia',
      totalDzd: 4100,
      status: 'en_route',
      createdAt: '2026-12-06T09:15:00.000Z',
    },
  ],
  payments: [],
  notifications: [],
};

// Simple write queue to keep concurrent JSON writes safe
let writeChain = Promise.resolve();

async function ensureDbFile(): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  try {
    await fs.access(DB_PATH);
  } catch {
    await fs.writeFile(DB_PATH, JSON.stringify(SEED_DATA, null, 2), 'utf-8');
  }
}

export async function readDb(): Promise<DatabaseSchema> {
  await ensureDbFile();
  const raw = await fs.readFile(DB_PATH, 'utf-8');
  const parsed = JSON.parse(raw) as Partial<DatabaseSchema>;
  return {
    vehicles: Array.isArray(parsed.vehicles) ? parsed.vehicles : SEED_DATA.vehicles,
    requests: Array.isArray(parsed.requests) ? parsed.requests : SEED_DATA.requests,
    payments: Array.isArray(parsed.payments) ? parsed.payments : [],
    notifications: Array.isArray(parsed.notifications) ? parsed.notifications : [],
  };
}

export async function writeDb(next: DatabaseSchema): Promise<void> {
  const run = async () => {
    await fs.mkdir(DATA_DIR, { recursive: true });
    const tmpPath = `${DB_PATH}.${crypto.randomBytes(4).toString('hex')}.tmp`;
    await fs.writeFile(tmpPath, JSON.stringify(next, null, 2), 'utf-8');
    await fs.rename(tmpPath, DB_PATH);
  };
  writeChain = writeChain.then(run, run);
  await writeChain;
}

export function generateId(prefix: string): string {
  return `${prefix}-${crypto.randomBytes(4).toString('hex')}`;
}
