import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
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
} from './server/store.ts';

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const ALLOWED_SERVICE_TYPES = new Set<ServiceType>(['towing', 'mobile', 'garage', 'parts']);
const ALLOWED_FLATBEDS = new Set<FlatbedType>(['hydraulic', 'standard']);
const ALLOWED_PAYMENTS = new Set<PaymentMethod>(['cod', 'edahabia', 'cib']);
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

async function startServer() {
  const app = express();
  const allowedOrigins = getAllowedOrigins();

  app.use(express.json({ limit: '100kb' }));

  // Clean CORS middleware for /api/* routes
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

  // ================= FRONTEND SERVING (VITE DEV OR DIST PROD) =================
  if (!IS_PROD) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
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

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ABBAS AUTO server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
