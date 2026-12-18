import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import http from 'node:http';
import express, { type Request, type Response, type NextFunction } from 'express';
import path from 'node:path';
import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import {
  requireFirebaseAuth,
  scannerAnalyzeRateLimiter,
  type AuthenticatedRequest,
} from './server/auth.ts';
import {
  readDb,
  writeDb,
  generateId,
  type VehicleRecord,
  type ServiceRequestRecord,
  type ServiceType,
  type FlatbedType,
  type PaymentMethod,
  type RequestStatus,
  type ChargilyPaymentMethod,
  type ChargilyPaymentStatus,
  type ChargilyPaymentRecord,
  type NotificationChannel,
  type NotificationEvent,
  type NotificationRecord,
} from './server/store.ts';

interface RawBodyRequest extends Request {
  rawBody?: Buffer;
}

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const ALLOWED_SERVICE_TYPES = new Set<ServiceType>(['towing', 'mobile', 'garage', 'parts']);
const ALLOWED_FLATBEDS = new Set<FlatbedType>(['hydraulic', 'standard']);
const ALLOWED_PAYMENTS = new Set<PaymentMethod>(['cod', 'edahabia', 'cib']);
const ALLOWED_CHARGILY_METHODS = new Set<ChargilyPaymentMethod>(['edahabia', 'cib']);
const CHECKOUT_ID_REGEX = /^[a-zA-Z0-9_-]{4,80}$/;
const ALLOWED_STATUSES = new Set<RequestStatus>([
  'searching',
  'en_route',
  'awaiting_approval',
  'completed',
]);
const FUEL_MAP = {
  gpl: { ar: 'بنزين / GPL', fr: 'Essence / GPL' },
  essence: { ar: 'بنزين', fr: 'Essence' },
  diesel: { ar: 'مازوت / ديزل', fr: 'Diesel' },
} as const;

const UPLOADS_DIR = path.resolve(process.cwd(), 'data', 'uploads');
const UPLOAD_FILENAME_REGEX = /^[a-f0-9]{24}\.(jpg|png|webp)$/;
const DATA_URL_IMAGE_REGEX = /^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=]+)$/;
const CLOUDINARY_CLOUD_NAME_REGEX = /^[a-zA-Z0-9_-]{2,64}$/;
const MAX_UPLOAD_BYTES = 3 * 1024 * 1024; // 3 MB

const recentPaymentsCache = new Map<string, ChargilyPaymentRecord>();
const recentNotificationsCache: NotificationRecord[] = [];

function cachePaymentRecord(record: ChargilyPaymentRecord) {
  recentPaymentsCache.delete(record.checkoutId);
  recentPaymentsCache.set(record.checkoutId, record);
  if (recentPaymentsCache.size > 200) {
    const oldestKey = recentPaymentsCache.keys().next().value;
    if (oldestKey) recentPaymentsCache.delete(oldestKey);
  }
}

function getCloudinaryConfig() {
  const cloudName = (process.env.CLOUDINARY_CLOUD_NAME || '').trim();
  const apiKey = (process.env.CLOUDINARY_API_KEY || '').trim();
  const apiSecret = (process.env.CLOUDINARY_API_SECRET || '').trim();
  const configured =
    CLOUDINARY_CLOUD_NAME_REGEX.test(cloudName) && Boolean(apiKey) && Boolean(apiSecret);
  return { cloudName, apiKey, apiSecret, configured };
}

function isSafeCloudinaryUrl(urlStr: unknown): urlStr is string {
  if (typeof urlStr !== 'string') return false;
  try {
    const parsed = new URL(urlStr);
    return parsed.protocol === 'https:' && parsed.hostname === 'res.cloudinary.com';
  } catch {
    return false;
  }
}

const ALLOWED_NOTIFICATION_CHANNELS = new Set<NotificationChannel>(['whatsapp', 'sms']);
const ALLOWED_NOTIFICATION_EVENTS = new Set<NotificationEvent>([
  'dispatched',
  'arrived',
  'quote_ready',
  'completed',
]);

function detectImageTypeFromMagicBytes(
  buf: Buffer
): { ext: '.jpg' | '.png' | '.webp'; mimeType: string } | null {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { ext: '.jpg', mimeType: 'image/jpeg' };
  }
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return { ext: '.png', mimeType: 'image/png' };
  }
  if (
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { ext: '.webp', mimeType: 'image/webp' };
  }
  return null;
}

function normalizeAlgerianPhone(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.replace(/[\s\-().]/g, '');
  let normalized = cleaned;
  if (normalized.startsWith('00213')) {
    normalized = `+213${normalized.slice(5)}`;
  } else if (/^213[567]\d{8}$/.test(normalized)) {
    normalized = `+${normalized}`;
  } else if (/^0[567]\d{8}$/.test(normalized)) {
    normalized = `+213${normalized.slice(1)}`;
  }
  return /^\+213[567]\d{8}$/.test(normalized) ? normalized : null;
}

function getTwilioConfig() {
  const accountSid = (process.env.TWILIO_ACCOUNT_SID || '').trim();
  const authToken = (process.env.TWILIO_AUTH_TOKEN || '').trim();
  const smsFrom = (process.env.TWILIO_FROM_NUMBER || '').trim();
  const whatsappFrom = (process.env.TWILIO_WHATSAPP_FROM || '').trim();
  const hasCore = Boolean(accountSid && authToken);
  return {
    accountSid,
    authToken,
    smsFrom,
    whatsappFrom,
    twilioSmsConfigured: hasCore && Boolean(smsFrom),
    twilioWhatsappConfigured: hasCore && Boolean(whatsappFrom),
  };
}

function buildNotificationMessage(params: {
  lang: 'ar' | 'fr';
  event: NotificationEvent;
  reference: string;
  vehicleName: string;
  driverName: string;
  etaMinutes?: number;
  totalDzd?: number;
  customMessage?: string;
}): string {
  if (params.customMessage) return params.customMessage;
  const { lang, event, reference, vehicleName, driverName, etaMinutes, totalDzd } = params;
  const eta = etaMinutes && etaMinutes > 0 ? etaMinutes : 8;
  const amount = totalDzd && totalDzd > 0 ? totalDzd.toLocaleString('fr-DZ') : '';

  if (lang === 'fr') {
    switch (event) {
      case 'dispatched':
        return `ABBAS AUTO (${reference}) : Dépanneuse confirmée pour votre ${vehicleName}. Chauffeur ${driverName} en route (arrivée estimée ${eta} min).`;
      case 'arrived':
        return `ABBAS AUTO (${reference}) : Le chauffeur ${driverName} est arrivé sur place pour votre ${vehicleName}.`;
      case 'quote_ready':
        return `ABBAS AUTO (${reference}) : Votre rapport d'inspection numérique pour ${vehicleName} est prêt${amount ? ` (${amount} DA)` : ''}. Validez-le en 1 clic dans l'application.`;
      case 'completed':
        return `ABBAS AUTO (${reference}) : Intervention terminée pour votre ${vehicleName}. Merci de votre confiance !`;
    }
  }

  switch (event) {
    case 'dispatched':
      return `عباس أوطو (${reference}): تم تأكيد إرسال السطحة لسيارتك ${vehicleName}. السائق ${driverName} في الطريق إليك (الوصول خلال ${eta} د).`;
    case 'arrived':
      return `عباس أوطو (${reference}): وصل السائق ${driverName} إلى موقعك الآن لاستلام سيارتك ${vehicleName}.`;
    case 'quote_ready':
      return `عباس أوطو (${reference}): تقرير الفحص الرقمي لسيارتك ${vehicleName} جاهز للمراجعة${amount ? ` (${amount} د.ج)` : ''}. يمكنك الموافقة والدفع بضغطة زر داخل التطبيق.`;
    case 'completed':
      return `عباس أوطو (${reference}): اكتملت الخدمة بنجاح لسيارتك ${vehicleName}. شكراً لثقتك في عباس أوطو!`;
  }
}

function sanitizeText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function getAllowedOrigins(): Set<string> {
  const origins = new Set<string>([
    'http://localhost:3000',
    'http://127.0.0.1:3000',
    'http://localhost:5173',
  ]);
  if (process.env.APP_URL) {
    try {
      origins.add(new URL(process.env.APP_URL).origin);
    } catch {
      // Ignore malformed env URL
    }
  }
  return origins;
}

function getChargilyConfig(): {
  secretKey: string;
  mode: 'test' | 'live';
  baseUrl: string;
} {
  const secretKey = (process.env.CHARGILY_SECRET_KEY || '').trim();
  const mode: 'test' | 'live' =
    process.env.CHARGILY_MODE === 'live' || secretKey.startsWith('live_sk_')
      ? 'live'
      : 'test';
  const baseUrl =
    mode === 'live'
      ? 'https://pay.chargily.net/api/v2'
      : 'https://pay.chargily.net/test/api/v2';
  return { secretKey, mode, baseUrl };
}

function resolvePublicAppBaseUrl(req: Request): string {
  const envUrl = (process.env.APP_URL || '').trim();
  if (envUrl && envUrl !== 'MY_APP_URL') {
    try {
      const parsed = new URL(envUrl);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return parsed.origin;
      }
    } catch {
      // Fall back to request host
    }
  }
  const host = req.get('host') || `localhost:${PORT}`;
  const proto = req.protocol === 'https' ? 'https' : 'http';
  return `${proto}://${host}`;
}

function isSafeChargilyCheckoutUrl(urlStr: unknown): urlStr is string {
  if (typeof urlStr !== 'string') return false;
  try {
    const parsed = new URL(urlStr);
    return (
      parsed.protocol === 'https:' &&
      (parsed.hostname === 'pay.chargily.net' ||
        parsed.hostname === 'pay.chargily.live' ||
        parsed.hostname.endsWith('.chargily.net') ||
        parsed.hostname.endsWith('.chargily.com'))
    );
  } catch {
    return false;
  }
}

function normalizeChargilyStatus(raw: unknown): ChargilyPaymentStatus {
  if (raw === 'paid') return 'paid';
  if (raw === 'failed') return 'failed';
  if (raw === 'canceled' || raw === 'cancelled') return 'canceled';
  if (raw === 'expired') return 'expired';
  return 'pending';
}

async function startServer() {
  const app = express();
  const allowedOrigins = getAllowedOrigins();

  app.set('trust proxy', 1);

  // Clean CORS middleware for /api/* routes (before body parsers so preflight works cleanly)
  app.use('/api', (req: Request, res: Response, next: NextFunction) => {
    const origin = req.headers.origin;
    const hostOrigin = req.headers.host ? `${req.protocol}://${req.headers.host}` : '';
    const isAllowed =
      !origin ||
      allowedOrigins.has(origin) ||
      origin === hostOrigin ||
      origin.endsWith('.run.app');

    if (origin && isAllowed) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
    }
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  // ================= REAL PHOTO UPLOADS (/api/uploads) =================
  app.get('/api/uploads/config', (_req, res) => {
    const cloud = getCloudinaryConfig();
    res.json({
      provider: cloud.configured ? 'cloudinary' : 'local_ephemeral',
      persistent: cloud.configured,
    });
  });

  // Route-scoped 4MB JSON parser mounted BEFORE the global 100kb JSON parser
  app.post(
    '/api/uploads/photo',
    express.json({ limit: '4mb' }),
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const body = (req.body || {}) as Record<string, unknown>;
        const dataUrl = typeof body.dataUrl === 'string' ? body.dataUrl.trim() : '';
        const match = DATA_URL_IMAGE_REGEX.exec(dataUrl);
        if (!match) {
          res.status(400).json({
            error: 'صيغة الصورة غير صالحة — يُقبل JPG أو PNG أو WebP فقط.',
          });
          return;
        }

        const buf = Buffer.from(match[2], 'base64');
        if (buf.length < 64 || buf.length > MAX_UPLOAD_BYTES) {
          res.status(400).json({
            error: 'حجم الصورة يجب أن يكون أقل من 3 ميغابايت.',
          });
          return;
        }

        const detected = detectImageTypeFromMagicBytes(buf);
        if (!detected) {
          res.status(400).json({
            error: 'محتوى الملف ليس صورة حقيقية صالحة.',
          });
          return;
        }

        const cloud = getCloudinaryConfig();
        if (cloud.configured) {
          const timestamp = Math.floor(Date.now() / 1000).toString();
          const folder = 'abbas-auto';
          const signaturePayload = `folder=${folder}&timestamp=${timestamp}${cloud.apiSecret}`;
          const signature = crypto.createHash('sha1').update(signaturePayload).digest('hex');

          const params = new URLSearchParams();
          params.set('file', `data:${detected.mimeType};base64,${buf.toString('base64')}`);
          params.set('api_key', cloud.apiKey);
          params.set('timestamp', timestamp);
          params.set('folder', folder);
          params.set('signature', signature);

          const cloudRes = await fetch(
            `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloud.cloudName)}/image/upload`,
            {
              method: 'POST',
              headers: {
                'Content-Type': 'application/x-www-form-urlencoded',
                Accept: 'application/json',
              },
              body: params.toString(),
            }
          );

          const cloudData = (await cloudRes.json().catch(() => ({}))) as Record<string, unknown>;
          if (!cloudRes.ok || !isSafeCloudinaryUrl(cloudData.secure_url)) {
            res.status(502).json({
              error: 'تعذر حفظ الصورة في التخزين السحابي (Cloudinary)، حاول مجدداً.',
            });
            return;
          }

          res.status(201).json({
            data: {
              url: cloudData.secure_url,
              filename: sanitizeText(cloudData.public_id, 120) || `cloud${detected.ext}`,
              sizeBytes: buf.length,
              mimeType: detected.mimeType,
              storage: 'cloudinary',
              uploadedAt: new Date().toISOString(),
            },
          });
          return;
        }

        await fs.mkdir(UPLOADS_DIR, { recursive: true });
        const filename = `${crypto.randomBytes(12).toString('hex')}${detected.ext}`;
        const destPath = path.resolve(UPLOADS_DIR, filename);
        if (!destPath.startsWith(UPLOADS_DIR + path.sep)) {
          res.status(400).json({ error: 'مسار حفظ الصورة غير صالح.' });
          return;
        }

        await fs.writeFile(destPath, buf);

        res.status(201).json({
          data: {
            url: `/api/uploads/${filename}`,
            filename,
            sizeBytes: buf.length,
            mimeType: detected.mimeType,
            storage: 'local_ephemeral',
            uploadedAt: new Date().toISOString(),
          },
        });
      } catch (err) {
        next(err);
      }
    }
  );

  app.get('/api/uploads/:filename', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const filename = typeof req.params.filename === 'string' ? req.params.filename : '';
      if (!UPLOAD_FILENAME_REGEX.test(filename)) {
        res.status(400).json({ error: 'اسم الملف غير صالح.' });
        return;
      }

      const filePath = path.resolve(UPLOADS_DIR, filename);
      if (!filePath.startsWith(UPLOADS_DIR + path.sep)) {
        res.status(403).json({ error: 'الوصول مرفوض.' });
        return;
      }

      try {
        await fs.access(filePath);
      } catch {
        res.status(404).json({ error: 'الصورة غير موجودة.' });
        return;
      }

      const contentType = filename.endsWith('.png')
        ? 'image/png'
        : filename.endsWith('.webp')
          ? 'image/webp'
          : 'image/jpeg';

      res.setHeader('Content-Type', contentType);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      res.sendFile(filePath);
    } catch (err) {
      next(err);
    }
  });

  // Global 100kb JSON parser for all remaining API routes (with rawBody capture for webhooks)
  app.use(
    express.json({
      limit: '100kb',
      verify: (req, _res, buf) => {
        (req as RawBodyRequest).rawBody = buf;
      },
    })
  );

  // ================= HEALTH CHECK =================
  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'ABBAS AUTO API',
      timestamp: new Date().toISOString(),
    });
  });

  // ================= VEHICLES CRUD (/api/vehicles) =================
  app.get('/api/vehicles', async (_req, res, next) => {
    try {
      const db = await readDb();
      res.json({ data: db.vehicles, count: db.vehicles.length });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/vehicles', async (req, res, next) => {
    try {
      const body = req.body as Record<string, unknown>;
      const name = sanitizeText(body.name, 80);
      if (!name) {
        res.status(400).json({ error: 'اسم السيارة مطلوب (Vehicle name is required).' });
        return;
      }

      const rawYear = Number(body.year ?? 2022);
      const year = Number.isInteger(rawYear) && rawYear >= 1980 && rawYear <= 2030 ? rawYear : 2022;
      const plate = sanitizeText(body.plate, 24) || '09142-122-31';
      const vin = sanitizeText(body.vin, 24) || `VF1AA${Date.now().toString().slice(-8)}`;
      const fuelKey =
        body.fuel === 'essence' || body.fuel === 'diesel' || body.fuel === 'gpl'
          ? body.fuel
          : 'gpl';
      const rawMileage = Number(body.mileageKm ?? 42000);
      const mileageKm =
        Number.isFinite(rawMileage) && rawMileage >= 0 && rawMileage <= 2000000
          ? Math.round(rawMileage)
          : 42000;
      const bodyType =
        body.bodyType === 'sedan' || body.bodyType === 'compact' ? body.bodyType : 'hatchback';

      const newVehicle: VehicleRecord = {
        id: generateId('veh'),
        name,
        year,
        engine: FUEL_MAP[fuelKey],
        fuelTag: FUEL_MAP[fuelKey],
        plate,
        vin,
        mileageKm,
        nextServiceKm: mileageKm + 10000,
        controlTechniqueDate: { ar: 'ديسمبر 2027', fr: 'Décembre 2027' },
        bodyType,
      };

      const db = await readDb();
      db.vehicles = [newVehicle, ...db.vehicles];
      await writeDb(db);

      res.status(201).json({ data: newVehicle });
    } catch (err) {
      next(err);
    }
  });

  const updateVehicleHandler = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = sanitizeText(req.params.id, 64);
      const body = req.body as Record<string, unknown>;
      const db = await readDb();
      const idx = db.vehicles.findIndex((v) => v.id === id);

      if (idx === -1) {
        res.status(404).json({ error: 'السيارة غير موجودة (Vehicle not found).' });
        return;
      }

      const existing = db.vehicles[idx];
      const updated: VehicleRecord = { ...existing };

      if (body.name !== undefined) {
        const cleanName = sanitizeText(body.name, 80);
        if (!cleanName) {
          res.status(400).json({ error: 'اسم السيارة غير صالح.' });
          return;
        }
        updated.name = cleanName;
      }

      if (body.plate !== undefined) {
        const cleanPlate = sanitizeText(body.plate, 24);
        if (cleanPlate) updated.plate = cleanPlate;
      }

      if (body.mileageKm !== undefined) {
        const km = Number(body.mileageKm);
        if (!Number.isFinite(km) || km < 0 || km > 2000000) {
          res.status(400).json({ error: 'قيمة العداد غير صالحة (Invalid mileage).' });
          return;
        }
        updated.mileageKm = Math.round(km);
        if (updated.nextServiceKm <= updated.mileageKm) {
          updated.nextServiceKm = updated.mileageKm + 10000;
        }
      }

      db.vehicles[idx] = updated;
      await writeDb(db);

      res.json({ data: updated });
    } catch (err) {
      next(err);
    }
  };

  app.patch('/api/vehicles/:id', updateVehicleHandler);
  app.put('/api/vehicles/:id', updateVehicleHandler);

  app.delete('/api/vehicles/:id', async (req, res, next) => {
    try {
      const id = sanitizeText(req.params.id, 64);
      const db = await readDb();
      const exists = db.vehicles.some((v) => v.id === id);

      if (!exists) {
        res.status(404).json({ error: 'السيارة غير موجودة (Vehicle not found).' });
        return;
      }

      db.vehicles = db.vehicles.filter((v) => v.id !== id);
      await writeDb(db);

      res.json({ deleted: true, id });
    } catch (err) {
      next(err);
    }
  });

  // ================= SERVICE REQUESTS CRUD (/api/requests) =================
  app.get('/api/requests', async (_req, res, next) => {
    try {
      const db = await readDb();
      res.json({ data: db.requests, count: db.requests.length });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/requests', async (req, res, next) => {
    try {
      const body = req.body as Record<string, unknown>;
      const serviceType = body.serviceType as ServiceType;
      const flatbedType = (body.flatbedType ?? 'hydraulic') as FlatbedType;
      const paymentMethod = (body.paymentMethod ?? 'cod') as PaymentMethod;

      if (!ALLOWED_SERVICE_TYPES.has(serviceType)) {
        res.status(400).json({ error: 'نوع الخدمة غير صالح (Invalid serviceType).' });
        return;
      }
      if (!ALLOWED_FLATBEDS.has(flatbedType)) {
        res.status(400).json({ error: 'نوع السطحة غير صالح (Invalid flatbedType).' });
        return;
      }
      if (!ALLOWED_PAYMENTS.has(paymentMethod)) {
        res.status(400).json({ error: 'وسيلة الدفع غير صالحة (Invalid paymentMethod).' });
        return;
      }

      const vehicleId = sanitizeText(body.vehicleId, 64);
      const vehicleName = sanitizeText(body.vehicleName, 80);
      const wilayaId = sanitizeText(body.wilayaId, 64) || 'oran-bir-djir';
      const locationLabel = sanitizeText(body.locationLabel, 120) || 'وهران - بئر الجير';
      const totalDzd = Number(body.totalDzd);

      if (!vehicleName || !Number.isFinite(totalDzd) || totalDzd <= 0 || totalDzd > 1000000) {
        res.status(400).json({ error: 'بيانات المركبة أو التسعيرة غير مكتملة.' });
        return;
      }

      const db = await readDb();
      const seq = 90482 + db.requests.length;
      const newRequest: ServiceRequestRecord = {
        id: generateId('req'),
        reference: `#AA-${seq}`,
        serviceType,
        vehicleId: vehicleId || 'custom',
        vehicleName,
        flatbedType,
        wilayaId,
        locationLabel,
        paymentMethod,
        totalDzd: Math.round(totalDzd),
        status: 'searching',
        createdAt: new Date().toISOString(),
      };

      db.requests = [newRequest, ...db.requests];
      await writeDb(db);

      res.status(201).json({ data: newRequest });
    } catch (err) {
      next(err);
    }
  });

  app.patch('/api/requests/:id', async (req, res, next) => {
    try {
      const id = sanitizeText(req.params.id, 64);
      const body = req.body as Record<string, unknown>;
      const status = body.status as RequestStatus;

      if (!ALLOWED_STATUSES.has(status)) {
        res.status(400).json({ error: 'حالة الطلب غير صالحة (Invalid status).' });
        return;
      }

      const db = await readDb();
      const idx = db.requests.findIndex((r) => r.id === id);
      if (idx === -1) {
        res.status(404).json({ error: 'الطلب غير موجود (Request not found).' });
        return;
      }

      db.requests[idx] = { ...db.requests[idx], status };
      await writeDb(db);

      res.json({ data: db.requests[idx] });
    } catch (err) {
      next(err);
    }
  });

  app.delete('/api/requests/:id', async (req, res, next) => {
    try {
      const id = sanitizeText(req.params.id, 64);
      const db = await readDb();
      const exists = db.requests.some((r) => r.id === id);
      if (!exists) {
        res.status(404).json({ error: 'الطلب غير موجود (Request not found).' });
        return;
      }

      db.requests = db.requests.filter((r) => r.id !== id);
      await writeDb(db);

      res.json({ deleted: true, id });
    } catch (err) {
      next(err);
    }
  });

  // ================= CHARGILY PAY V2 (EDAHABIA / CIB) =================
  app.get('/api/payments/chargily/config', (_req, res) => {
    const { secretKey, mode } = getChargilyConfig();
    res.json({
      configured: Boolean(secretKey),
      mode,
    });
  });

  app.post('/api/payments/chargily/checkout', async (req, res, next) => {
    try {
      const { secretKey, mode, baseUrl } = getChargilyConfig();
      if (!secretKey) {
        res.status(503).json({
          configured: false,
          error:
            'بوابة Chargily Pay غير مفعّلة بعد — أضف CHARGILY_SECRET_KEY في إعدادات الخادم (Secrets).',
        });
        return;
      }

      const body = req.body as Record<string, unknown>;
      const paymentMethod = body.paymentMethod as ChargilyPaymentMethod;
      const amountDzd = Number(body.amountDzd);
      const orderId = sanitizeText(body.orderId, 80) || generateId('ord');
      const orderReference = sanitizeText(body.orderReference, 40) || '#AA-PAY';
      const description =
        sanitizeText(body.description, 160) ||
        `ABBAS AUTO · ${orderReference}`;
      const locale =
        body.locale === 'fr' || body.locale === 'en' ? body.locale : 'ar';

      if (!ALLOWED_CHARGILY_METHODS.has(paymentMethod)) {
        res.status(400).json({
          error: 'وسيلة الدفع يجب أن تكون Edahabia أو CIB.',
        });
        return;
      }

      if (
        !Number.isFinite(amountDzd) ||
        !Number.isInteger(Math.round(amountDzd)) ||
        Math.round(amountDzd) < 50 ||
        Math.round(amountDzd) > 5000000
      ) {
        res.status(400).json({
          error: 'المبلغ يجب أن يكون بين 50 و 5,000,000 د.ج.',
        });
        return;
      }

      const roundedAmount = Math.round(amountDzd);
      const appBaseUrl = resolvePublicAppBaseUrl(req);
      const successUrl = `${appBaseUrl}/?payment=success&order_ref=${encodeURIComponent(orderReference)}`;
      const failureUrl = `${appBaseUrl}/?payment=failure&order_ref=${encodeURIComponent(orderReference)}`;
      const webhookEndpoint = `${appBaseUrl}/api/payments/chargily/webhook`;

      const upstreamRes = await fetch(`${baseUrl}/checkouts`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${secretKey}`,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          amount: roundedAmount,
          currency: 'dzd',
          payment_method: paymentMethod,
          success_url: successUrl,
          failure_url: failureUrl,
          webhook_endpoint: webhookEndpoint,
          description,
          locale,
          metadata: {
            order_id: orderId,
            order_reference: orderReference,
            platform: 'ABBAS_AUTO',
          },
        }),
      });

      const upstreamData = (await upstreamRes.json().catch(() => ({}))) as Record<string, unknown>;
      if (!upstreamRes.ok) {
        const upstreamMsg =
          typeof upstreamData.message === 'string'
            ? upstreamData.message
            : `Chargily API error (HTTP ${upstreamRes.status})`;
        res.status(502).json({ error: upstreamMsg });
        return;
      }

      const checkoutId = sanitizeText(upstreamData.id, 80);
      const checkoutUrl = upstreamData.checkout_url;
      if (!checkoutId || !isSafeChargilyCheckoutUrl(checkoutUrl)) {
        res.status(502).json({
          error: 'استجابة غير صالحة من بوابة Chargily Pay.',
        });
        return;
      }

      const nowIso = new Date().toISOString();
      const record: ChargilyPaymentRecord = {
        checkoutId,
        orderId,
        orderReference,
        amountDzd: roundedAmount,
        paymentMethod,
        mode,
        status: normalizeChargilyStatus(upstreamData.status),
        checkoutUrl,
        description,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      cachePaymentRecord(record);

      res.status(201).json({ data: record });
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/payments/chargily/status/:checkoutId', async (req, res, next) => {
    try {
      const checkoutId = sanitizeText(req.params.checkoutId, 80);
      if (!CHECKOUT_ID_REGEX.test(checkoutId)) {
        res.status(400).json({ error: 'معرّف الدفع غير صالح (Invalid checkoutId).' });
        return;
      }

      let existing = recentPaymentsCache.get(checkoutId) || null;
      const { secretKey, mode, baseUrl } = getChargilyConfig();

      if (secretKey) {
        const upstreamRes = await fetch(
          `${baseUrl}/checkouts/${encodeURIComponent(checkoutId)}`,
          {
            method: 'GET',
            headers: {
              Authorization: `Bearer ${secretKey}`,
              Accept: 'application/json',
            },
          }
        );

        if (upstreamRes.ok) {
          const upstreamData = (await upstreamRes.json().catch(() => ({}))) as Record<string, unknown>;
          const nextStatus = normalizeChargilyStatus(upstreamData.status);
          const nowIso = new Date().toISOString();
          const metadata = (upstreamData.metadata as Record<string, unknown> | undefined) || {};
          const updatedRecord: ChargilyPaymentRecord = existing
            ? {
                ...existing,
                status: nextStatus,
                updatedAt: nowIso,
                paidAt: nextStatus === 'paid' ? existing.paidAt || nowIso : existing.paidAt,
              }
            : {
                checkoutId,
                orderId: sanitizeText(metadata.order_id, 80) || checkoutId,
                orderReference: sanitizeText(metadata.order_reference, 40) || '#AA-PAY',
                amountDzd: Number(upstreamData.amount) || 0,
                paymentMethod: upstreamData.payment_method === 'cib' ? 'cib' : 'edahabia',
                mode,
                status: nextStatus,
                checkoutUrl: isSafeChargilyCheckoutUrl(upstreamData.checkout_url)
                  ? upstreamData.checkout_url
                  : '',
                description: sanitizeText(upstreamData.description, 160),
                createdAt: nowIso,
                updatedAt: nowIso,
                paidAt: nextStatus === 'paid' ? nowIso : undefined,
              };

          cachePaymentRecord(updatedRecord);
          existing = updatedRecord;
        }
      }

      if (!existing) {
        res.status(404).json({ error: 'عملية الدفع غير موجودة (Payment not found).' });
        return;
      }

      res.json({ data: existing });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/payments/chargily/webhook', async (req: RawBodyRequest, res, next) => {
    try {
      const { secretKey, mode } = getChargilyConfig();
      if (!secretKey) {
        res.status(503).json({ error: 'Webhook secret not configured.' });
        return;
      }

      const rawBody = req.rawBody;
      if (!rawBody || rawBody.length === 0) {
        res.status(400).json({ error: 'Empty webhook payload.' });
        return;
      }

      const signatureHeader = (req.get('signature') || '').trim();
      if (!signatureHeader) {
        res.status(401).json({ error: 'Missing Chargily signature header.' });
        return;
      }

      const computedHex = crypto
        .createHmac('sha256', secretKey)
        .update(rawBody)
        .digest('hex');

      const sigBuf = Buffer.from(signatureHeader, 'utf-8');
      const computedBuf = Buffer.from(computedHex, 'utf-8');

      if (
        sigBuf.length !== computedBuf.length ||
        !crypto.timingSafeEqual(sigBuf, computedBuf)
      ) {
        res.status(403).json({ error: 'Invalid Chargily webhook signature.' });
        return;
      }

      const event = req.body as {
        type?: string;
        data?: Record<string, unknown>;
      };
      const checkoutData = event.data || {};
      const checkoutId = sanitizeText(checkoutData.id, 80);

      if (!checkoutId || !CHECKOUT_ID_REGEX.test(checkoutId)) {
        res.status(400).json({ error: 'Invalid checkout ID in webhook payload.' });
        return;
      }

      let mappedStatus: ChargilyPaymentStatus = normalizeChargilyStatus(checkoutData.status);
      if (event.type === 'checkout.paid') mappedStatus = 'paid';
      else if (event.type === 'checkout.failed') mappedStatus = 'failed';
      else if (event.type === 'checkout.canceled') mappedStatus = 'canceled';
      else if (event.type === 'checkout.expired') mappedStatus = 'expired';

      const prev = recentPaymentsCache.get(checkoutId);
      const nowIso = new Date().toISOString();

      if (prev) {
        cachePaymentRecord({
          ...prev,
          status: prev.status === 'paid' ? 'paid' : mappedStatus,
          updatedAt: nowIso,
          paidAt: mappedStatus === 'paid' ? prev.paidAt || nowIso : prev.paidAt,
        });
      } else {
        const metadata = (checkoutData.metadata as Record<string, unknown> | undefined) || {};
        cachePaymentRecord({
          checkoutId,
          orderId: sanitizeText(metadata.order_id, 80) || checkoutId,
          orderReference: sanitizeText(metadata.order_reference, 40) || '#AA-PAY',
          amountDzd: Number(checkoutData.amount) || 0,
          paymentMethod: (checkoutData.payment_method === 'cib'
            ? 'cib'
            : 'edahabia') as ChargilyPaymentMethod,
          mode,
          status: mappedStatus,
          checkoutUrl: isSafeChargilyCheckoutUrl(checkoutData.checkout_url)
            ? checkoutData.checkout_url
            : '',
          description: sanitizeText(checkoutData.description, 160),
          createdAt: nowIso,
          updatedAt: nowIso,
          paidAt: mappedStatus === 'paid' ? nowIso : undefined,
        });
      }

      res.status(200).json({ received: true, checkoutId, status: mappedStatus });
    } catch (err) {
      next(err);
    }
  });

  // ================= WHATSAPP / SMS ALERTS (+213 ALGERIA) =================
  app.get('/api/notifications/config', (_req, res) => {
    const cfg = getTwilioConfig();
    res.json({
      twilioSmsConfigured: cfg.twilioSmsConfigured,
      twilioWhatsappConfigured: cfg.twilioWhatsappConfigured,
    });
  });

  app.get('/api/notifications', (_req, res) => {
    res.json({ data: recentNotificationsCache.slice(0, 30) });
  });

  app.post('/api/notifications/send', async (req, res, next) => {
    try {
      const body = (req.body || {}) as Record<string, unknown>;
      const normalizedPhone = normalizeAlgerianPhone(body.phone);
      if (!normalizedPhone) {
        res.status(400).json({
          error: 'رقم الهاتف الجزائري غير صالح — استعمل صيغة +2135/6/7XXXXXXXX أو 05/06/07XXXXXXXX.',
        });
        return;
      }

      const channel = body.channel as NotificationChannel;
      const event = body.event as NotificationEvent;
      if (!ALLOWED_NOTIFICATION_CHANNELS.has(channel)) {
        res.status(400).json({ error: 'قناة الإشعار يجب أن تكون whatsapp أو sms.' });
        return;
      }
      if (!ALLOWED_NOTIFICATION_EVENTS.has(event)) {
        res.status(400).json({ error: 'نوع الإشعار غير صالح.' });
        return;
      }

      const lang: 'ar' | 'fr' = body.lang === 'fr' ? 'fr' : 'ar';
      const reference = sanitizeText(body.reference, 32) || '#AA-DISPATCH';
      const vehicleName = sanitizeText(body.vehicleName, 80) || 'Renault Symbol';
      const driverName = sanitizeText(body.driverName, 80) || 'Ahmed Benali';
      const etaRaw = Number(body.etaMinutes);
      const etaMinutes = Number.isFinite(etaRaw) && etaRaw > 0 && etaRaw <= 240 ? Math.round(etaRaw) : undefined;
      const totalRaw = Number(body.totalDzd);
      const totalDzd = Number.isFinite(totalRaw) && totalRaw > 0 && totalRaw <= 5000000 ? Math.round(totalRaw) : undefined;
      const customMessage = sanitizeText(body.customMessage, 360) || undefined;

      const message = buildNotificationMessage({
        lang,
        event,
        reference,
        vehicleName,
        driverName,
        etaMinutes,
        totalDzd,
        customMessage,
      });

      const waDigits = normalizedPhone.replace(/^\+/, '');
      const whatsappUrl = `https://wa.me/${waDigits}?text=${encodeURIComponent(message)}`;
      const smsUrl = `sms:${normalizedPhone}?body=${encodeURIComponent(message)}`;

      let deliveryMode: 'twilio' | 'direct_link' = 'direct_link';
      let providerSid: string | undefined;

      const twilio = getTwilioConfig();
      const canUseTwilio =
        (channel === 'sms' && twilio.twilioSmsConfigured) ||
        (channel === 'whatsapp' && twilio.twilioWhatsappConfigured);

      if (canUseTwilio) {
        const params = new URLSearchParams();
        params.set('To', channel === 'whatsapp' ? `whatsapp:${normalizedPhone}` : normalizedPhone);
        params.set('From', channel === 'whatsapp' ? twilio.whatsappFrom : twilio.smsFrom);
        params.set('Body', message);

        const basicAuth = Buffer.from(`${twilio.accountSid}:${twilio.authToken}`).toString('base64');
        const twilioRes = await fetch(
          `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(twilio.accountSid)}/Messages.json`,
          {
            method: 'POST',
            headers: {
              Authorization: `Basic ${basicAuth}`,
              'Content-Type': 'application/x-www-form-urlencoded',
              Accept: 'application/json',
            },
            body: params.toString(),
          }
        );

        const twilioJson = (await twilioRes.json().catch(() => ({}))) as Record<string, unknown>;
        if (!twilioRes.ok) {
          const msg =
            typeof twilioJson.message === 'string'
              ? twilioJson.message
              : `Twilio error (HTTP ${twilioRes.status})`;
          res.status(502).json({ error: msg });
          return;
        }

        deliveryMode = 'twilio';
        providerSid = sanitizeText(twilioJson.sid, 64) || undefined;
      }

      const record: NotificationRecord = {
        id: generateId('ntf'),
        phone: normalizedPhone,
        channel,
        event,
        reference,
        message,
        deliveryMode,
        providerSid,
        whatsappUrl,
        smsUrl,
        createdAt: new Date().toISOString(),
      };

      recentNotificationsCache.unshift(record);
      if (recentNotificationsCache.length > 50) recentNotificationsCache.length = 50;

      res.status(201).json({ data: record });
    } catch (err) {
      next(err);
    }
  });

  // ================= OBD2 SCANNER & GEMINI DTC ANALYZER =================
  const AnalyzeDtcBodySchema = z
    .object({
      code: z.string().trim().max(40).optional(),
      imageUrl: z.string().trim().max(400).optional(),
      vehicleInfo: z.string().trim().min(2).max(120),
      lang: z.enum(['ar', 'fr']),
    })
    .refine((val) => Boolean(val.code || val.imageUrl), {
      message: 'يرجى إدخال كود العطل (DTC) أو إرفاق صورة شاشة السكانير.',
    });

  const DtcAnalysisOutputSchema = z.object({
    code: z.string().trim().min(1).max(24),
    title: z.string().trim().min(1).max(160),
    severity: z.enum(['healthy', 'warning', 'critical']),
    explanation: z.string().trim().min(1).max(1200),
    likelyCauses: z.array(z.string().trim().min(1).max(200)).max(6),
    recommendedParts: z
      .array(
        z.object({
          name: z.string().trim().min(1).max(120),
          category: z.string().trim().min(1).max(80),
          urgency: z.enum(['immediate', 'soon', 'routine']),
        })
      )
      .max(6),
    canDriveSafely: z.object({
      safe: z.boolean(),
      note: z.string().trim().min(1).max(300),
    }),
  });

  async function resolveScannerImage(
    imageUrl: string
  ): Promise<{ mimeType: string; base64: string } | null> {
    if (imageUrl.startsWith('/api/uploads/')) {
      const filename = imageUrl.slice('/api/uploads/'.length);
      if (!UPLOAD_FILENAME_REGEX.test(filename)) {
        return null;
      }
      const filePath = path.resolve(UPLOADS_DIR, filename);
      if (!filePath.startsWith(UPLOADS_DIR + path.sep)) {
        return null;
      }
      const buf = await fs.readFile(filePath);
      if (buf.length < 64 || buf.length > MAX_UPLOAD_BYTES) return null;
      const detected = detectImageTypeFromMagicBytes(buf);
      if (!detected) return null;
      return { mimeType: detected.mimeType, base64: buf.toString('base64') };
    }

    if (isSafeCloudinaryUrl(imageUrl)) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 8000);
      try {
        const res = await fetch(imageUrl, { signal: controller.signal });
        if (!res.ok) return null;
        const arrBuf = await res.arrayBuffer();
        const buf = Buffer.from(arrBuf);
        if (buf.length < 64 || buf.length > MAX_UPLOAD_BYTES) return null;
        const detected = detectImageTypeFromMagicBytes(buf);
        if (!detected) return null;
        return { mimeType: detected.mimeType, base64: buf.toString('base64') };
      } finally {
        clearTimeout(timeout);
      }
    }

    return null;
  }

  app.post(
    '/api/scanner/analyze-dtc',
    requireFirebaseAuth,
    scannerAnalyzeRateLimiter,
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        const parsedBody = AnalyzeDtcBodySchema.safeParse(req.body);
        if (!parsedBody.success) {
          res.status(400).json({
            error:
              parsedBody.error.issues[0]?.message ||
              'بيانات تحليل كود العطل (DTC) غير صالحة.',
          });
          return;
        }

        const { code, imageUrl, vehicleInfo, lang } = parsedBody.data;
        const normalizedCode = code ? code.toUpperCase().replace(/[^A-Z0-9\-\s]/g, '').trim() : '';

        const geminiApiKey = (process.env.GEMINI_API_KEY || '').trim();
        if (!geminiApiKey) {
          res.status(503).json({
            error:
              lang === 'fr'
                ? 'Le service d’analyse IA n’est pas encore configuré (GEMINI_API_KEY manquante).'
                : 'خدمة تحليل الذكاء الاصطناعي غير مفعلة حالياً (مفتاح GEMINI_API_KEY غير مضبوط).',
          });
          return;
        }

        let resolvedImage: { mimeType: string; base64: string } | null = null;
        if (imageUrl) {
          resolvedImage = await resolveScannerImage(imageUrl).catch(() => null);
          if (!resolvedImage) {
            res.status(400).json({
              error:
                lang === 'fr'
                  ? 'URL d’image scanner invalide ou inaccessible.'
                  : 'رابط صورة شاشة السكانير غير صالح أو تعذر قراءته.',
            });
            return;
          }
        }

        const ai = new GoogleGenAI({
          apiKey: geminiApiKey,
          httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
        });

        const langName = lang === 'fr' ? 'French (français clair pour conducteur en Algérie)' : 'Arabic (العربية المبسطة والواضحة للسائق في الجزائر)';
        const systemInstruction =
          `You are a senior Algerian automotive OBD2 diagnostic technician at ABBAS AUTO. ` +
          `Respond strictly in JSON matching the schema. Write all human-readable text fields in ${langName}. ` +
          `Keep technical codes (e.g. P0300, OBD2, ABS, GPL) in clean uppercase Latin characters. ` +
          `Be accurate, practical for cars common in Algeria (Renault, Dacia, Peugeot, VW, Hyundai, Essence/Diesel/GPL Sirghaz), and beginner-friendly.`;

        const promptText = [
          `Vehicle: ${vehicleInfo}`,
          normalizedCode
            ? `OBD2 DTC Code entered: ${normalizedCode}`
            : 'No manual code typed; read the OBD2 DTC code(s) directly from the attached scanner screen image.',
          'Provide: primary DTC code, clear title, severity (healthy | warning | critical), plain-language explanation, 2-4 likelyCauses, 1-3 recommendedParts with category and urgency (immediate | soon | routine), and canDriveSafely { safe, note }.',
        ].join('\n');

        const inputPayload = resolvedImage
          ? [
              {
                type: 'image' as const,
                mime_type: resolvedImage.mimeType,
                data: resolvedImage.base64,
              },
              {
                type: 'text' as const,
                text: promptText,
              },
            ]
          : promptText;

        const interaction = await ai.interactions.create({
          model: 'gemini-4-hydrogen',
          input: inputPayload,
          system_instruction: systemInstruction,
          generation_config: { thinking_level: 'low' },
          store: false,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                code: {
                  type: 'string',
                  description: 'Primary OBD2 DTC fault code in uppercase (e.g. P0300).',
                },
                title: {
                  type: 'string',
                  description: 'Short fault title in requested language.',
                },
                severity: {
                  type: 'string',
                  enum: ['healthy', 'warning', 'critical'],
                },
                explanation: {
                  type: 'string',
                  description: 'Beginner-friendly explanation in requested language.',
                },
                likelyCauses: {
                  type: 'array',
                  items: { type: 'string' },
                },
                recommendedParts: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      name: { type: 'string' },
                      category: { type: 'string' },
                      urgency: {
                        type: 'string',
                        enum: ['immediate', 'soon', 'routine'],
                      },
                    },
                    required: ['name', 'category', 'urgency'],
                  },
                },
                canDriveSafely: {
                  type: 'object',
                  properties: {
                    safe: { type: 'boolean' },
                    note: { type: 'string' },
                  },
                  required: ['safe', 'note'],
                },
              },
              required: [
                'code',
                'title',
                'severity',
                'explanation',
                'likelyCauses',
                'recommendedParts',
                'canDriveSafely',
              ],
            },
          },
        });

        const rawOutput = interaction.output_text?.trim();
        if (!rawOutput) {
          res.status(502).json({
            error:
              lang === 'fr'
                ? 'Réponse vide du moteur de diagnostic IA, réessayez.'
                : 'لم يصل رد من محرك التشخيص الذكي، حاول مجدداً.',
          });
          return;
        }

        const parsedJson = JSON.parse(rawOutput) as unknown;
        const validated = DtcAnalysisOutputSchema.safeParse(parsedJson);
        if (!validated.success) {
          res.status(502).json({
            error:
              lang === 'fr'
                ? 'Format de diagnostic IA invalide, réessayez.'
                : 'تنسيق استجابة التشخيص غير متوقع، حاول مجدداً.',
          });
          return;
        }

        res.json({ data: validated.data });
      } catch (err) {
        next(err);
      }
    }
  );

  // Unknown API route 404 handler
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'نقطة النهاية غير موجودة (API endpoint not found).' });
  });

  // Global JSON error handler for API routes
  app.use((err: unknown, req: Request, res: Response, next: NextFunction) => {
    if (!req.path.startsWith('/api')) {
      next(err);
      return;
    }
    const isSyntaxErr =
      err instanceof SyntaxError && 'status' in err && (err as { status?: number }).status === 400;
    if (isSyntaxErr) {
      res.status(400).json({ error: 'صيغة JSON غير صالحة في الطلب.' });
      return;
    }
    console.error('[ABBAS AUTO API Error]', err);
    res.status(500).json({ error: 'حدث خطأ داخلي في الخادم، حاول مجدداً.' });
  });

  const httpServer = http.createServer(app);

  // ================= FRONTEND SERVING (VITE DEV OR DIST PROD) =================
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: { server: httpServer },
        hmr: process.env.DISABLE_HMR === 'true' ? false : { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`ABBAS AUTO server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('[ABBAS AUTO] Failed to start server:', err);
  process.exit(1);
});
