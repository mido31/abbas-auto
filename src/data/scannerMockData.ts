import type { BilingualText } from './abbasAutoData';
import type { ScannerScanType, ScannerSystemsStatus } from '../services/firestoreService';

export interface ScannerServicePackage {
  id: ScannerScanType;
  title: BilingualText;
  subtitle: BilingualText;
  duration: BilingualText;
  priceDzd: number;
  badge?: BilingualText;
}

export interface DiagnosticFaultEntry {
  code: string;
  system: keyof ScannerSystemsStatus;
  severity: 'healthy' | 'warning' | 'critical';
  title: BilingualText;
  explanation: BilingualText;
  likelyCauses: { ar: string[]; fr: string[] };
  urgency: BilingualText;
  canDriveSafely: { safe: boolean; note: BilingualText };
  matchingPartLabel: BilingualText;
  estimatedPartDzd: number;
}

export interface DiagnosticReportSample {
  id: string;
  reference: string;
  vehicleName: string;
  vehicleDetails: BilingualText;
  scanType: ScannerScanType;
  scanDate: BilingualText;
  garageName: BilingualText;
  healthScore: number;
  systemsStatus: ScannerSystemsStatus;
  faults: DiagnosticFaultEntry[];
}

export const SCANNER_PACKAGES: ScannerServicePackage[] = [
  {
    id: 'quick_scan',
    title: {
      ar: 'فحص سريع للأعطال',
      fr: 'Diagnostic rapide défauts',
    },
    subtitle: {
      ar: 'قراءة كاملة لذاكرة الأعطال OBD2 ومحو التنبيهات الوهمية.',
      fr: 'Lecture complète des codes défauts OBD2 et réinitialisation ciblée.',
    },
    duration: { ar: '20 دقيقة · الورشة', fr: '20 min · Atelier' },
    priceDzd: 2000,
  },
  {
    id: 'pre_purchase',
    title: {
      ar: 'فحص ما قبل الشراء',
      fr: 'Inspection avant achat',
    },
    subtitle: {
      ar: 'تقرير رقمي شامل: الكيلومتراج الحقيقي، المحرك، ABS، والوسائد قبل الدفع.',
      fr: 'Rapport complet avant achat : kilométrage réel, moteur, ABS et airbags.',
    },
    duration: { ar: '45 دقيقة · تقرير موثّق', fr: '45 min · Rapport certifié' },
    priceDzd: 4500,
    badge: { ar: 'الأكثر طلباً', fr: 'Le plus demandé' },
  },
  {
    id: 'mobile_emergency',
    title: {
      ar: 'فحص متنقل لحالة طارئة',
      fr: 'Diagnostic mobile d’urgence',
    },
    subtitle: {
      ar: 'تقني متنقل يصلك أينما كنت مع جهاز تشخيص احترافي وقياس البطارية.',
      fr: 'Technicien mobile sur place avec valise OBD2 pro et testeur batterie.',
    },
    duration: { ar: 'وصول خلال 25 د', fr: 'Arrivée en 25 min' },
    priceDzd: 3800,
  },
];

export const SCAN_TIME_SLOTS: Array<{ id: string; label: BilingualText }> = [
  {
    id: 'express-now',
    label: { ar: 'اليوم · أقرب موعد متاح', fr: 'Aujourd’hui · Créneau express' },
  },
  {
    id: 'today-afternoon',
    label: { ar: 'اليوم مساءً · 14:00 - 17:00', fr: 'Aujourd’hui · 14h00 - 17h00' },
  },
  {
    id: 'tomorrow-morning',
    label: { ar: 'غداً صباحاً · 09:00 - 12:00', fr: 'Demain matin · 09h00 - 12h00' },
  },
];

export const QUICK_DTC_EXAMPLES = [
  {
    code: 'P0300',
    label: { ar: 'تقطّع الإشعال', fr: 'Ratés d’allumage' },
  },
  {
    code: 'P0420',
    label: { ar: 'كفاءة المحفّز', fr: 'Catalyseur' },
  },
  {
    code: 'P0171',
    label: { ar: 'خليط فقير (سيرغاز)', fr: 'Mélange pauvre GPL' },
  },
  {
    code: 'C0035',
    label: { ar: 'حساس ABS أمامي', fr: 'Capteur ABS avant' },
  },
] as const;

export const SAMPLE_DIAGNOSTIC_REPORTS: DiagnosticReportSample[] = [
  {
    id: 'sample-scn-4082',
    reference: '#SCN-4082',
    vehicleName: 'Renault Symbol 2019',
    vehicleDetails: {
      ar: '1.6 MPI + سيرغاز (GPL) · 114,200 كم · لوحة 08412-119-16',
      fr: '1.6 MPI + GPL (Sirghaz) · 114 200 km · Plaque 08412-119-16',
    },
    scanType: 'pre_purchase',
    scanDate: {
      ar: 'اليوم · 10:45 · ورشة عباس أوطو — بئر الجير (31)',
      fr: 'Aujourd’hui · 10h45 · Atelier ABBAS AUTO — Bir El Djir (31)',
    },
    garageName: {
      ar: 'مركز عباس أوطو للتشخيص الرقمي — وهران',
      fr: 'Centre Diagnostic ABBAS AUTO — Oran',
    },
    healthScore: 78,
    systemsStatus: {
      engine: 'warning',
      abs: 'healthy',
      electrical: 'critical',
      airbag: 'healthy',
    },
    faults: [
      {
        code: 'P0300',
        system: 'engine',
        severity: 'warning',
        title: {
          ar: 'تقطّع عشوائي في الإشعال (Misfire متعدد الأسطوانات)',
          fr: 'Ratés d’allumage aléatoires / multi-cylindres détectés',
        },
        explanation: {
          ar: 'كمبيوتر السيارة رصد عدم احتراق منتظم للوقود في الأسطوانات، وغالباً ما يظهر على سيارات 1.6 MPI المزودة بالسيرغاز عند تلف الشمعات (البوجيهات) أو بوبينة الإشعال.',
          fr: 'Le calculateur moteur a détecté une combustion irrégulière, fréquente sur les moteurs 1.6 MPI équipés GPL lorsque les bougies ou bobines faiblissent.',
        },
        likelyCauses: {
          ar: [
            'تآكل شمعات الإشعال (Bougies) أو اتساع الفجوة بسبب السيرغاز',
            'ضعف إحدى بوبينات الإشعال أو انسداد فلتر الغاز GPL',
            'تذبذب ضغط حقن الوقود عند التشغيل البارد',
          ],
          fr: [
            'Bougies d’allumage usées ou écartement modifié par le GPL',
            'Bobine d’allumage défaillante ou filtre gaz Sirghaz encrassé',
            'Légère instabilité d’injection à froid',
          ],
        },
        urgency: {
          ar: 'يُنصح بالتبديل خلال أسبوع لتجنب تلف المحفّز',
          fr: 'Intervention conseillée sous 7 jours pour protéger le catalyseur',
        },
        canDriveSafely: {
          safe: true,
          note: {
            ar: 'يمكن القيادة لمسافات قصيرة بسرعة معتدلة مع تجنب التسارع القوي حتى فحص الشمعات.',
            fr: 'Conduite courte possible à régime modéré ; évitez les fortes accélérations avant remplacement.',
          },
        },
        matchingPartLabel: {
          ar: 'طقم شمعات الإشعال + فلتر GPL (أصلي / بديل)',
          fr: 'Jeu de bougies + filtre GPL (Origine / Adaptable)',
        },
        estimatedPartDzd: 4800,
      },
      {
        code: 'U0155',
        system: 'electrical',
        severity: 'critical',
        title: {
          ar: 'انخفاض حاد في جهد البطارية وفقدان اتصال لوحة العدادات',
          fr: 'Chute de tension batterie / perte de communication combiné',
        },
        explanation: {
          ar: 'سُجِّل هبوط في الجهد الكهربائي أقل من 11.2 فولت أثناء تشغيل المحرك، ما يسبب إعادة ضبط متكررة لوحدة التحكم وبطء التشغيل الصباحي.',
          fr: 'Une baisse de tension sous 11,2 V au démarrage a provoqué des micro-coupures réseau CAN et des démarrages difficiles.',
        },
        likelyCauses: {
          ar: [
            'بطارية 12V ضعيفة في نهاية عمرها الافتراضي',
            'تأكسد أقطاب البطارية أو ارتخاء كابل التأريض',
            'ضعف شحن الدينامو (Alternateur)',
          ],
          fr: [
            'Batterie 12 V en fin de vie utile',
            'Cosses oxydées ou câble de masse desserré',
            'Régulateur d’alternateur instable',
          ],
        },
        urgency: {
          ar: 'أولوية قصوى — خطر توقف التشغيل المفاجئ',
          fr: 'Urgence élevée — risque de panne de démarrage immédiate',
        },
        canDriveSafely: {
          safe: false,
          note: {
            ar: 'تجنب إطفاء المحرك بعيداً عن الورشة؛ افحص البطارية والشحن فوراً قبل السفر.',
            fr: 'Évitez tout trajet longue distance avant contrôle de la batterie et de l’alternateur.',
          },
        },
        matchingPartLabel: {
          ar: 'بطارية 12V 60Ah مضمونة + تنظيف الأقطاب',
          fr: 'Batterie 12 V 60 Ah garantie + contrôle alternateur',
        },
        estimatedPartDzd: 11500,
      },
      {
        code: 'P0420',
        system: 'engine',
        severity: 'warning',
        title: {
          ar: 'انخفاض كفاءة علبة البيئة / المحفّز (Catalyseur)',
          fr: 'Efficacité du catalyseur inférieure au seuil (Banque 1)',
        },
        explanation: {
          ar: 'مستشعر الأوكسجين الخلفي يسجل قراءة قريبة من المستشعر الأمامي، وغالباً ما يظهر كأثر جانبي لتقطّع الإشعال أو احتياج حساس الأوكسجين للتنظيف.',
          fr: 'La sonde lambda aval mesure une variation proche de la sonde amont, souvent liée aux ratés d’allumage ou à une sonde encrassée.',
        },
        likelyCauses: {
          ar: [
            'وقود غير احتراقي وصل إلى المحفز بسبب كود P0300',
            'ضعف حساس الأوكسجين الخلفي (Sonde Lambda)',
          ],
          fr: [
            'Carburant imbrûlé lié au code P0300',
            'Sonde lambda aval fatiguée',
          ],
        },
        urgency: {
          ar: 'مراجعة بعد معالجة الإشعال (متوسطة)',
          fr: 'Priorité moyenne — à recontrôler après réglage allumage',
        },
        canDriveSafely: {
          safe: true,
          note: {
            ar: 'القيادة آمنة مؤقتاً مع زيادة طفيفة في استهلاك الوقود حتى ضبط الإشعال.',
            fr: 'Conduite possible sans danger immédiat ; légère surconsommation probable.',
          },
        },
        matchingPartLabel: {
          ar: 'حساس أوكسجين خلفي (Sonde Lambda Bosch)',
          fr: 'Sonde lambda aval Bosch',
        },
        estimatedPartDzd: 7900,
      },
    ],
  },
  {
    id: 'sample-scn-4105',
    reference: '#SCN-4105',
    vehicleName: 'Renault Clio 5 2021',
    vehicleDetails: {
      ar: '1.0 TCe بنزين · 58,400 كم · لوحة 00123-121-16',
      fr: '1.0 TCe Essence · 58 400 km · Plaque 00123-121-16',
    },
    scanType: 'quick_scan',
    scanDate: {
      ar: 'أمس · 16:20 · مركز عباس أوطو — حيدرة، الجزائر (16)',
      fr: 'Hier · 16h20 · Centre ABBAS AUTO — Hydra, Alger (16)',
    },
    garageName: {
      ar: 'مركز عباس أوطو — الجزائر حيدرة',
      fr: 'Centre ABBAS AUTO — Alger Hydra',
    },
    healthScore: 98,
    systemsStatus: {
      engine: 'healthy',
      abs: 'healthy',
      electrical: 'healthy',
      airbag: 'healthy',
    },
    faults: [],
  },
];
