import heroFlatbedWebp from '../assets/images/abbas_hero_flatbed_1797444251452.webp';
import heroFlatbedJpg from '../assets/images/abbas_hero_flatbed_1797444251452.jpg';
import garageInspectionWebp from '../assets/images/abbas_garage_inspection_1797444277250.webp';
import garageInspectionJpg from '../assets/images/abbas_garage_inspection_1797444277250.jpg';
import carConditionFrontWebp from '../assets/images/abbas_condition_sedan_1797444253613.webp';
import carConditionFrontJpg from '../assets/images/abbas_condition_sedan_1797444253613.jpg';
import sparePartsKitWebp from '../assets/images/abbas_spare_parts_oem_1797444253271.webp';
import sparePartsKitJpg from '../assets/images/abbas_spare_parts_oem_1797444253271.jpg';
import driverAvatarWebp from '../assets/images/abbas_driver_portrait_1797444253445.webp';
import driverAvatarJpg from '../assets/images/abbas_driver_portrait_1797444253445.jpg';

export type Lang = 'ar' | 'fr';

export const IMAGES = {
  heroFlatbed: heroFlatbedWebp,
  garageInspection: garageInspectionWebp,
  carConditionFront: carConditionFrontWebp,
  sparePartsKit: sparePartsKitWebp,
  driverAvatar: driverAvatarWebp,
} as const;

export const IMAGES_JPG_FALLBACK: Record<string, string> = {
  [heroFlatbedWebp]: heroFlatbedJpg,
  [garageInspectionWebp]: garageInspectionJpg,
  [carConditionFrontWebp]: carConditionFrontJpg,
  [sparePartsKitWebp]: sparePartsKitJpg,
  [driverAvatarWebp]: driverAvatarJpg,
};

export interface BilingualText {
  ar: string;
  fr: string;
}

export interface Vehicle {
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

export interface SearchItem {
  id: string;
  type: 'part' | 'symptom' | 'vin';
  title: BilingualText;
  subtitle: BilingualText;
  priceDzd: number;
  availability: BilingualText;
  code: string;
}

export interface WilayaPoint {
  id: string;
  code: string;
  wilaya: BilingualText;
  commune: BilingualText;
  etaMin: number;
  distanceKm: number;
  baseTowingDzd: number;
  lat: number;
  lng: number;
  workshopLat: number;
  workshopLng: number;
  x: number; // percentage on map SVG
  y: number;
}

export type PartTier = 'origine' | 'adaptable' | 'occasion';

export interface InspectionItem {
  id: string;
  name: BilingualText;
  note: BilingualText;
  mandatory: boolean;
  laborDzd: number;
  tiers: Record<PartTier, { priceDzd: number; brand: string; warranty: BilingualText }>;
}

export interface HistoryRecord {
  id: string;
  date: BilingualText;
  garage: BilingualText;
  vehicleName: string;
  service: BilingualText;
  tierLabel: BilingualText;
  mileageKm: number;
  totalDzd: number;
  paymentMethod: BilingualText;
  status: 'completed';
}

export interface FlowNode {
  id: string;
  journey: 'breakdown' | 'maintenance';
  step: string;
  title: BilingualText;
  summary: BilingualText;
  painSolved: BilingualText;
  algeriaDetail: BilingualText;
}

export const VEHICLES: Vehicle[] = [
  {
    id: 'symbol-2019',
    name: 'Renault Symbol',
    year: 2019,
    engine: { ar: '1.6 MPI + سيرغاز (GPL)', fr: '1.6 MPI + GPL (Sirghaz)' },
    fuelTag: { ar: 'بنزين / GPL', fr: 'Essence / GPL' },
    plate: '08412-119-16',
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
    plate: '03219-121-16',
    vin: 'MALB251CLMM184029',
    mileageKm: 49300,
    nextServiceKm: 50000,
    controlTechniqueDate: { ar: 'مارس 2027', fr: 'Mars 2027' },
    bodyType: 'compact',
  },
];

export const SEARCH_CATALOG: SearchItem[] = [
  {
    id: 'pads-front',
    type: 'part',
    title: { ar: 'بلاكيت فران أمامية (Plaquettes)', fr: 'Plaquettes de frein avant' },
    subtitle: { ar: 'متوفرة: أصلي Renault / بديل Valeo', fr: 'Dispo : Origine Renault / Valeo' },
    priceDzd: 6800,
    availability: { ar: 'توصيل خلال ساعتين · وهران والجزائر', fr: 'Livraison 2h · Oran & Alger' },
    code: '41060-8481R',
  },
  {
    id: 'kit-distrib',
    type: 'part',
    title: { ar: 'طقم لاشان (Kit de distribution)', fr: 'Kit de distribution + pompe à eau' },
    subtitle: { ar: 'أصلي Gates / OEM مع ضمان 60,000 كم', fr: 'Origine Gates / OEM garanti 60 000 km' },
    priceDzd: 14900,
    availability: { ar: 'متوفر مع التركيب بالورشة', fr: 'Disponible avec montage atelier' },
    code: '130C1-7529R',
  },
  {
    id: 'symptom-heat',
    type: 'symptom',
    title: { ar: 'سخونة المحرك أو تسرب ماء التبريد', fr: 'Surchauffe moteur / fuite liquide' },
    subtitle: { ar: 'ننصح بسطحة هيدروليكية + فحص ترموستات', fr: 'Dépanneuse conseillée + diag thermostat' },
    priceDzd: 3500,
    availability: { ar: 'تدخل استعجالي خلال 18 د', fr: 'Intervention urgence en 18 min' },
    code: 'DIAG-THERM',
  },
  {
    id: 'symptom-battery',
    type: 'symptom',
    title: { ar: 'السيارة لا تشتغل (بطارية أو ديمارور)', fr: 'Refus de démarrage (Batterie / Démarreur)' },
    subtitle: { ar: 'ميكانيكي متنقل إلى موقعك لفحص الشحن', fr: 'Mécanicien mobile sur place + test alternateur' },
    priceDzd: 2500,
    availability: { ar: 'ميكانيكي قريب منك (2.4 كم)', fr: 'Mécanicien proche (2,4 km)' },
    code: 'MOB-START',
  },
  {
    id: 'vin-symbol',
    type: 'vin',
    title: { ar: 'VF1L8SR0H62849103 — Renault Symbol 2019', fr: 'VF1L8SR0H62849103 — Renault Symbol 2019' },
    subtitle: { ar: 'محرك 1.6 MPI · طقم فلاتر + بوجيهات متوافقة 100%', fr: 'Moteur 1.6 MPI · Filtres & bougies compatibles 100%' },
    priceDzd: 9400,
    availability: { ar: 'مطابقة مؤكدة برقم الشاصي', fr: 'Compatibilité certifiée par VIN' },
    code: 'VIN-MATCH',
  },
];

export const WILAYA_POINTS: WilayaPoint[] = [
  {
    id: 'oran-bir-djir',
    code: '31',
    wilaya: { ar: 'وهران', fr: 'Oran' },
    commune: { ar: 'وهران - بئر الجير (طريق الألفية)', fr: 'Oran - Bir El Djir (Millénium)' },
    etaMin: 11,
    distanceKm: 6.2,
    baseTowingDzd: 3200,
    lat: 35.7225,
    lng: -0.5624,
    workshopLat: 35.7365,
    workshopLng: -0.542,
    x: 26,
    y: 58,
  },
  {
    id: 'hydra',
    code: '16',
    wilaya: { ar: 'الجزائر', fr: 'Alger' },
    commune: { ar: 'الجزائر - حيدرة (طريق سيدي يحيى)', fr: 'Alger - Hydra (Rue Sidi Yahia)' },
    etaMin: 12,
    distanceKm: 6.8,
    baseTowingDzd: 3400,
    lat: 36.7469,
    lng: 3.0405,
    workshopLat: 36.758,
    workshopLng: 3.0588,
    x: 52,
    y: 42,
  },
  {
    id: 'bab-ezzouar',
    code: '16',
    wilaya: { ar: 'الجزائر', fr: 'Alger' },
    commune: { ar: 'الجزائر - باب الزوار (الطريق السريع)', fr: 'Alger - Bab Ezzouar (Rocade Est)' },
    etaMin: 16,
    distanceKm: 11.2,
    baseTowingDzd: 4100,
    lat: 36.7222,
    lng: 3.1829,
    workshopLat: 36.734,
    workshopLng: 3.162,
    x: 72,
    y: 50,
  },
  {
    id: 'oran-es-senia',
    code: '31',
    wilaya: { ar: 'وهران', fr: 'Oran' },
    commune: { ar: 'وهران - السانيا (محور المطار)', fr: 'Oran - Es Sénia (Axe Aéroport)' },
    etaMin: 14,
    distanceKm: 8.5,
    baseTowingDzd: 3600,
    lat: 35.6478,
    lng: -0.624,
    workshopLat: 35.7365,
    workshopLng: -0.542,
    x: 36,
    y: 72,
  },
  {
    id: 'constantine',
    code: '25',
    wilaya: { ar: 'قسنطينة', fr: 'Constantine' },
    commune: { ar: 'قسنطينة - علي منجلي (الوحدة 08)', fr: 'Constantine - Ali Mendjeli (UV 08)' },
    etaMin: 18,
    distanceKm: 10.1,
    baseTowingDzd: 3900,
    lat: 36.2564,
    lng: 6.5656,
    workshopLat: 36.279,
    workshopLng: 6.591,
    x: 78,
    y: 28,
  },
];

export const INSPECTION_ITEMS: InspectionItem[] = [
  {
    id: 'brake-pads',
    name: { ar: 'صفائح المكابح الأمامية (Plaquettes)', fr: 'Plaquettes de frein avant' },
    note: { ar: 'التآكل بلغ 88% — يُنصح بالتبديل الفوري للسلامة', fr: 'Usure à 88% — Remplacement sécurité requis' },
    mandatory: true,
    laborDzd: 1500,
    tiers: {
      origine: { priceDzd: 8400, brand: 'Renault OEM', warranty: { ar: 'ضمان 12 شهراً', fr: 'Garantie 12 mois' } },
      adaptable: { priceDzd: 5200, brand: 'Valeo 1er Choix', warranty: { ar: 'ضمان 6 أشهر', fr: 'Garantie 6 mois' } },
      occasion: { priceDzd: 2900, brand: 'La Casse Vérifié', warranty: { ar: 'فحص ميكانيكي 30 يوماً', fr: 'Contrôle 30 jours' } },
    },
  },
  {
    id: 'oil-filter',
    name: { ar: 'زيت المحرك 5W40 + فلتر الزيت والهواء', fr: 'Vidange 5W40 + Filtres huile & air' },
    note: { ar: 'تجاوز موعد التغيير بـ 1,200 كم — لزوجة منخفضة', fr: 'Dépassé de 1 200 km — Viscosité dégradée' },
    mandatory: true,
    laborDzd: 1200,
    tiers: {
      origine: { priceDzd: 7600, brand: 'Elf Evolution + Purflux', warranty: { ar: '10,000 كم', fr: '10 000 km' } },
      adaptable: { priceDzd: 5400, brand: 'Total Quartz + Bosch', warranty: { ar: '8,000 كم', fr: '8 000 km' } },
      occasion: { priceDzd: 4800, brand: 'Naftal Synth + Std', warranty: { ar: '7,000 كم', fr: '7 000 km' } },
    },
  },
  {
    id: 'gpl-filter',
    name: { ar: 'فلتر الغاز السائل (سيرغاز GPL) وضبط الحقن', fr: 'Filtre GPL (Sirghaz) + réglage injecteurs' },
    note: { ar: 'صيانة وقائية لتحسين استهلاك الغاز وثبات المحرك', fr: 'Entretien préventif pour stabilité & conso GPL' },
    mandatory: false,
    laborDzd: 1000,
    tiers: {
      origine: { priceDzd: 3800, brand: 'Landi Renzo OEM', warranty: { ar: 'ضمان 6 أشهر', fr: 'Garantie 6 mois' } },
      adaptable: { priceDzd: 2300, brand: 'Certools 1er Choix', warranty: { ar: 'ضمان 3 أشهر', fr: 'Garantie 3 mois' } },
      occasion: { priceDzd: 1800, brand: 'Kit Révisé', warranty: { ar: 'فحص 30 يوماً', fr: 'Contrôle 30 jours' } },
    },
  },
  {
    id: 'wipers-cabin',
    name: { ar: 'فلتر المكيف (Habitacle) + ماسحات الزجاج', fr: 'Filtre habitacle + balais essuie-glace' },
    note: { ar: 'تراكم غبار يضعف التبريد داخل المقصورة', fr: 'Encrassement réduisant le débit climatisation' },
    mandatory: false,
    laborDzd: 600,
    tiers: {
      origine: { priceDzd: 4200, brand: 'Bosch Aerotwin', warranty: { ar: 'ضمان 6 أشهر', fr: 'Garantie 6 mois' } },
      adaptable: { priceDzd: 2600, brand: 'Valeo First', warranty: { ar: 'ضمان 3 أشهر', fr: 'Garantie 3 mois' } },
      occasion: { priceDzd: 1400, brand: 'Standard DZ', warranty: { ar: 'فحص فوري', fr: 'Vérifié atelier' } },
    },
  },
];

export const HISTORY_RECORDS: HistoryRecord[] = [
  {
    id: 'INV-26-4912',
    date: { ar: '14 أكتوبر 2026', fr: '14 Octobre 2026' },
    garage: { ar: 'ورشة عباس أوطو المعتمدة — بئر الجير، وهران (31)', fr: 'Atelier Agréé ABBAS AUTO — Bir El Djir, Oran (31)' },
    vehicleName: 'Renault Symbol 2019',
    service: { ar: 'تغيير طقم لاشان + مضخة الماء', fr: 'Kit de distribution + pompe à eau' },
    tierLabel: { ar: 'أصلي (Origine / OEM)', fr: 'Origine / OEM' },
    mileageKm: 110450,
    totalDzd: 21400,
    paymentMethod: { ar: 'البطاقة الذهبية (Edahabia)', fr: 'Carte Edahabia' },
    status: 'completed',
  },
  {
    id: 'INV-26-3804',
    date: { ar: '02 أوت 2026', fr: '02 Août 2026' },
    garage: { ar: 'سطحة عباس أوطو السريعة — الجزائر حيدرة إلى القبة', fr: 'Dépannage Express ABBAS AUTO — Alger Hydra vers Kouba' },
    vehicleName: 'Renault Clio 5 2021',
    service: { ar: 'نقل بسطحة هيدروليكية (8.2 كم)', fr: 'Remorquage plateau hydraulique (8,2 km)' },
    tierLabel: { ar: 'سطحة هيدروليكية مؤمّنة', fr: 'Plateau hydraulique assuré' },
    mileageKm: 55100,
    totalDzd: 4200,
    paymentMethod: { ar: 'الدفع عند الاستلام (نقداً)', fr: 'Paiement à la livraison (Espèces)' },
    status: 'completed',
  },
  {
    id: 'INV-26-2190',
    date: { ar: '19 ماي 2026', fr: '19 Mai 2026' },
    garage: { ar: 'مركز أطلس للتشخيص — وهران السانيا (31)', fr: 'Centre Atlas Diag — Oran Es Sénia (31)' },
    vehicleName: 'Volkswagen Golf 7 2018',
    service: { ar: 'تغيير صفائح المكابح الخلفية + فحص سكانير', fr: 'Plaquettes arrière + diagnostic valise' },
    tierLabel: { ar: 'بديل درجة أولى (1er choix)', fr: 'Adaptable 1er choix' },
    mileageKm: 138900,
    totalDzd: 11800,
    paymentMethod: { ar: 'بطاقة CIB البنكية', fr: 'Carte bancaire CIB' },
    status: 'completed',
  },
];

export const FLOW_NODES: FlowNode[] = [
  {
    id: 'f-sos',
    journey: 'breakdown',
    step: '01',
    title: { ar: 'طلب استعجالي (سطحة)', fr: 'Alerte Dépannage' },
    summary: { ar: 'ضغطة واحدة من الشاشة الرئيسية لاختيار السطحة أو الميكانيكي المتنقل.', fr: 'Accès direct en un tap vers plateau ou mécanicien mobile.' },
    painSolved: { ar: 'يلغي البحث العشوائي عن أرقام السطحات على فيسبوك أثناء التوتر على الطريق السريع.', fr: 'Élimine la recherche aléatoire de numéros sur les réseaux sociaux en cas de panne.' },
    algeriaDetail: { ar: 'تمييز واضح بين السطحة العادية والسطحة الهيدروليكية للسيارات المنخفضة أو علبة السرعة الأوتوماتيكية.', fr: 'Distinction claire entre dépanneuse standard et plateau hydraulique pour véhicules bas ou boîte auto.' },
  },
  {
    id: 'f-pin',
    journey: 'breakdown',
    step: '02',
    title: { ar: 'تحديد الموقع والولاية', fr: 'Point GPS & Wilaya' },
    summary: { ar: 'تحديد دقيق بالخريطة مع اختيار البلدية والوجهة (ورشة معتمدة أو المنزل).', fr: 'Épingle carte précise par wilaya/commune et choix de destination.' },
    painSolved: { ar: 'يمنع سوء الفهم الهاتفي حول المعالم المحلية ويحسب تسعيرة الكيلومتراج مسبقاً.', fr: 'Supprime les longues explications téléphoniques et calcule le tarif kilométrique avant départ.' },
    algeriaDetail: { ar: 'دعم أسماء البلديات والمحاور المعروفة في 58 ولاية جزائرية مع تسعيرة ثابتة بالدينار.', fr: 'Couverture des communes et axes clés des 58 wilayas avec tarif affiché en DZD.' },
  },
  {
    id: 'f-photos',
    journey: 'breakdown',
    step: '03',
    title: { ar: 'توثيق حالة السيارة', fr: 'Photos Avant Chargement' },
    summary: { ar: 'التقاط 4 صور سريعة للهيكل قبل الصعود على السطحة مع طابع زمني.', fr: 'Capture guidée de 4 angles horodatés avant le chargement sur plateau.' },
    painSolved: { ar: 'يحمي مالك السيارة وسائق السطحة من أي خلاف حول خدوش سابقة أو جديدة.', fr: 'Protège le propriétaire et le dépanneur contre tout litige sur l’état carrosserie.' },
    algeriaDetail: { ar: 'تعمل الصور بضغط خفيف لتفادي بطء شبكة 4G في الأنفاق أو الطرق الوطنية.', fr: 'Compression légère adaptée aux zones à faible couverture 4G sur routes nationales.' },
  },
  {
    id: 'f-track',
    journey: 'breakdown',
    step: '04',
    title: { ar: 'تتبع مباشر ودفع مرن', fr: 'Suivi Live & Paiement' },
    summary: { ar: 'رؤية حركة السطحة لحظياً + دفع نقدي عند الوصول أو عبر الذهبية وCIB.', fr: 'Position temps réel du plateau + paiement Espèces, Edahabia ou CIB.' },
    painSolved: { ar: 'ينهي عبارة "راني قريب" الغامضة ويمنح حرية الدفع المتعود عليها السائق الجزائري.', fr: 'Met fin aux estimations floues et intègre les moyens de paiement locaux.' },
    algeriaDetail: { ar: 'إمكانية مشاركة رابط التتبع المباشر عبر واتساب مع أحد أفراد العائلة.', fr: 'Partage du lien de suivi temps réel en un clic avec un proche.' },
  },
  {
    id: 'm-search',
    journey: 'maintenance',
    step: '01',
    title: { ar: 'بحث بالقطعة أو الشاصي', fr: 'Recherche Pièce / VIN' },
    summary: { ar: 'البحث بالاسم الدارج للقطعة، بالعطل، أو برقم الهيكل (VIN) من كراجي.', fr: 'Recherche par nom usuel, symptôme ou numéro de châssis (VIN) depuis Mon Garage.' },
    painSolved: { ar: 'يمنع شراء قطع غير متوافقة وتكرار التنقل بين محلات قطع الغيار.', fr: 'Évite les erreurs de référence et les allers-retours inutiles chez les revendeurs.' },
    algeriaDetail: { ar: 'يدعم التسميات الشائعة في الجزائر مثل "بلاكيت فران"، "لاشان"، و"سيرغاز GPL".', fr: 'Reconnaît le vocabulaire mécanique courant en Algérie (plaquettes, chaîne, Sirghaz GPL).' },
  },
  {
    id: 'm-inspect',
    journey: 'maintenance',
    step: '02',
    title: { ar: 'تقرير فحص رقمي شفاف', fr: 'Rapport d’Inspection Digital' },
    summary: { ar: 'فصل الإلزامي عن الاختياري مع 3 مستويات للقطع (أصلي، درجة أولى، مستعمل).', fr: 'Séparation Obligatoire / Optionnel avec 3 gammes de pièces transparentes.' },
    painSolved: { ar: 'يقضي على المفاجآت في الفاتورة النهائية وعدم معرفة جودة القطعة المركّبة.', fr: 'Élimine les surprises de facturation et clarifie l’origine exacte de chaque pièce.' },
    algeriaDetail: { ar: 'خيارات مطابقة لواقع السوق الجزائري: Origine / Adaptable 1er choix / La casse vérifié.', fr: 'Niveaux calés sur le marché algérien : Origine, Adaptable 1er choix, Occasion vérifiée.' },
  },
  {
    id: 'm-approve',
    journey: 'maintenance',
    step: '03',
    title: { ar: 'موافقة بضغطة واحدة', fr: 'Validation en 1 Tap' },
    summary: { ar: 'يختار السائق القطع المناسبة لميزانيته ويعتمد التسعيرة قبل بدء أي عمل.', fr: 'Le conducteur ajuste son budget par gamme et approuve le devis avant intervention.' },
    painSolved: { ar: 'لا يتم تنفيذ أي إصلاح إضافي دون موافقة موثّقة وسعر محدد بالدينار الجزائري.', fr: 'Aucune réparation supplémentaire n’est lancée sans accord horodaté en DZD.' },
    algeriaDetail: { ar: 'تحديث فوري للإجمالي بالدينار مع عرض مدة الضمان لكل خيار.', fr: 'Recalcul instantané du total en DA avec affichage de la garantie par gamme.' },
  },
  {
    id: 'm-log',
    journey: 'maintenance',
    step: '04',
    title: { ar: 'السجل الرقمي وكراجي', fr: 'Carnet Digital & Garage' },
    summary: { ar: 'حفظ كل فاتورة وقطعة بالكيلومتراج داخل ملف السيارة لرفع قيمتها عند البيع.', fr: 'Archivage kilométrique des factures et pièces pour valoriser la revente.' },
    painSolved: { ar: 'يستبدل الأوراق المفقودة بسجل صيانة موثّق يمكن مشاركته عند بيع السيارة.', fr: 'Remplace les reçus papier perdus par un historique vérifié prêt pour la revente.' },
    algeriaDetail: { ar: 'تذكيرات تلقائية لموعد الفيدونج، صيانة السيرغاز، والمراقبة التقنية (Contrôle technique).', fr: 'Rappels automatiques vidange, entretien GPL et contrôle technique.' },
  },
];

export const FAQ_ITEMS: Array<{ q: BilingualText; a: BilingualText }> = [
  {
    q: {
      ar: 'كيف يتم حساب تسعيرة السطحة (Dépannage) وهل توجد مصاريف مخفية؟',
      fr: 'Comment est calculé le tarif du dépannage et y a-t-il des frais cachés ?',
    },
    a: {
      ar: 'تظهر لك التسعيرة النهائية بالدينار الجزائري قبل تأكيد الطلب بناءً على المسافة ونوع السطحة (عادية أو هيدروليكية). لا يدفع السائق أي مبلغ إضافي خارج الفاتورة الرقمية.',
      fr: 'Le tarif définitif en dinars algériens s’affiche avant confirmation selon la distance et le type de plateau (standard ou hydraulique). Aucun supplément hors devis.',
    },
  },
  {
    q: {
      ar: 'ما الفرق بين قطع الغيار "أصلي"، "بديل درجة أولى"، و"مستعمل مفحوص"؟',
      fr: 'Quelle différence entre pièces Origine, Adaptable 1er choix et Occasion vérifiée ?',
    },
    a: {
      ar: 'في تقرير الفحص الرقمي نعرض لك الخيارات الثلاثة بوضوح: الأصلي (OEM بختم المصنع وضمان حتى 12 شهراً)، البديل درجة أولى (علامات أوروبية موثوقة مثل Valeo وBosch)، والمستعمل المفحوص (La casse) لمن يبحث عن حل اقتصادي مضمون الفحص.',
      fr: 'Chaque devis propose trois niveaux clairs : Origine OEM (garantie jusqu’à 12 mois), Adaptable 1er choix (équipementiers reconnus Valeo/Bosch) et Occasion vérifiée (pièces contrôlées atelier).',
    },
  },
  {
    q: {
      ar: 'ما هي وسائل الدفع المتاحة في منصة عباس أوطو؟',
      fr: 'Quels modes de paiement sont acceptés sur ABBAS AUTO ?',
    },
    a: {
      ar: 'ندعم الدفع النقدي عند الاستلام أو بعد انتهاء الصيانة، إضافة إلى الدفع الإلكتروني الآمن عبر البطاقة الذهبية (بريد الجزائر) وبطاقة CIB البنكية.',
      fr: 'Nous acceptons le paiement en espèces à la livraison/fin d’intervention, ainsi que le paiement électronique sécurisé via carte Edahabia (Algérie Poste) et carte CIB.',
    },
  },
  {
    q: {
      ar: 'هل تغطي المنصة سيارات الغاز (سيرغاز GPL) والسيارات المنخفضة؟',
      fr: 'Prenez-vous en charge les véhicules GPL (Sirghaz) et les voitures basses ?',
    },
    a: {
      ar: 'نعم، يمكنك إضافة نوع الوقود (بنزين، ديزل، أو سيرغاز GPL) في "كراجي" لتخصيص فلاتر الصيانة، كما يمكنك طلب سطحة هيدروليكية بزاوية تحميل منخفضة لحماية الصدام الأمامي.',
      fr: 'Oui, Mon Garage gère les motorisations Essence, Diesel et GPL/Sirghaz avec rappels dédiés, et nos plateaux hydrauliques à angle bas protègent les pare-chocs des véhicules bas.',
    },
  },
];

export const COLOR_TOKENS = [
  {
    name: { ar: 'كحلي عميق (الخلفية والترويسة)', fr: 'Deep Navy (Canvas & Headers)' },
    token: 'AbbasAuto/Color/Navy-Primary',
    hex: '#1E223D',
    usage: { ar: 'الخلفية التحريرية الرئيسية، شريط التنقل، وتباين الهوية', fr: 'Primary dark editorial headers, navigation & brand anchor' },
    textLight: true,
  },
  {
    name: { ar: 'كحلي ملكي (البطاقات الداكنة)', fr: 'Midnight Navy (Elevated Dark)' },
    token: 'AbbasAuto/Color/Navy-Elevated',
    hex: '#192A57',
    usage: { ar: 'الأقسام المميزة، بطاقات التتبع المباشر، والتباين الثانوي', fr: 'Feature panels, live tracking cards & secondary dark depth' },
    textLight: true,
  },
  {
    name: { ar: 'مرجاني نابض (الأزرار والتنبيهات)', fr: 'Vibrant Coral (Primary CTA)' },
    token: 'AbbasAuto/Color/Coral-Action',
    hex: '#E85A50',
    usage: { ar: 'أزرار الطلب الرئيسية، الخطوة النشطة، وتنبيهات الطوارئ (10%)', fr: 'Primary CTAs, active stepper states & urgent breakdown alerts' },
    textLight: true,
  },
  {
    name: { ar: 'أبيض ناصع (البطاقات)', fr: 'Crisp White (Card Surface)' },
    token: 'AbbasAuto/Color/Surface-White',
    hex: '#FFFFFF',
    usage: { ar: 'بطاقات التسعيرة، نماذج الطلب، وأعلى وضوح تحت أشعة الشمس', fr: 'Quote cards, forms & high daylight outdoor legibility' },
    textLight: false,
  },
  {
    name: { ar: 'رمادي فاتح نظيف (الكانفاس)', fr: 'Clean Light Surface (Canvas)' },
    token: 'AbbasAuto/Color/Surface-Canvas',
    hex: '#F7F8FA',
    usage: { ar: 'خلفية الشاشات الداخلية وفصل المجموعات دون ضوضاء بصرية', fr: 'Clean app canvas separating cards with soft neutrality' },
    textLight: false,
  },
  {
    name: { ar: 'أخضر زمردي (اكتمال وتوثيق)', fr: 'Verified Emerald (Completed)' },
    token: 'AbbasAuto/Color/Semantic-Emerald',
    hex: '#0F8A5F',
    usage: { ar: 'حالة مكتمل، القطع الموثّقة، واعتماد الفاتورة (دائماً مع نص)', fr: 'Completed orders, verified parts & approved invoices (with label)' },
    textLight: true,
  },
  {
    name: { ar: 'كهرماني دافئ (بانتظار الموافقة)', fr: 'Signal Amber (Awaiting Action)' },
    token: 'AbbasAuto/Color/Semantic-Amber',
    hex: '#D97706',
    usage: { ar: 'تسعيرة بانتظار موافقة السائق أو فحص جارٍ (دائماً مع نص)', fr: 'Pending quote approval or active inspection (with text label)' },
    textLight: true,
  },
] as const;

export const FIGMA_TOKEN_MAPPING = [
  { legacy: 'Spare/Brand/Logo-Lockup', renamed: 'AbbasAuto/Brand/Logo-Lockup', scope: { ar: 'الشعار العربي/اللاتيني المزدوج', fr: 'Logo bilingue AR/FR' } },
  { legacy: 'Spare/Color/Navy-900', renamed: 'AbbasAuto/Color/Navy-Primary (#1E223D)', scope: { ar: 'متغير اللون الأساسي', fr: 'Variable couleur primaire' } },
  { legacy: 'Spare/Color/Navy-800', renamed: 'AbbasAuto/Color/Navy-Elevated (#192A57)', scope: { ar: 'متغير الخلفية الثانوية', fr: 'Variable surface sombre' } },
  { legacy: 'Spare/Color/Coral-500', renamed: 'AbbasAuto/Color/Coral-Action (#E85A50)', scope: { ar: 'أزرار الفعل والتنبيهات', fr: 'CTA primaires & alertes' } },
  { legacy: 'Spare/Color/Canvas-Light', renamed: 'AbbasAuto/Color/Surface-Canvas (#F7F8FA)', scope: { ar: 'خلفية الشاشات الفاتحة', fr: 'Fond clair des écrans' } },
  { legacy: 'Spare/Frame/01-Landing-RTL', renamed: 'AbbasAuto/Frame/01-Landing-RTL', scope: { ar: 'صفحة الهبوط المتجاوبة', fr: 'Landing page responsive' } },
  { legacy: 'Spare/Frame/02-Request-4Step', renamed: 'AbbasAuto/Frame/02-Request-4Step', scope: { ar: 'تدفق طلب السطحة والصيانة', fr: 'Tunnel demande 4 étapes' } },
  { legacy: 'Spare/Frame/03-Inspection-Quote', renamed: 'AbbasAuto/Frame/03-Inspection-Quote', scope: { ar: 'تقرير الفحص الرقمي و3 فئات قطع', fr: 'Rapport digital & 3 gammes' } },
  { legacy: 'Spare/Component/Garage-Card', renamed: 'AbbasAuto/Component/Garage-Card', scope: { ar: 'بطاقة السيارة في كراجي', fr: 'Carte véhicule Mon Garage' } },
  { legacy: 'Spare/Component/Status-Badge', renamed: 'AbbasAuto/Component/Status-Badge', scope: { ar: 'شارات حالة الطلب والسائق', fr: 'Badges de statut commande' } },
] as const;

export function formatDzd(amount: number, lang: Lang): string {
  const formatted = amount.toLocaleString('fr-DZ').replace(/\u202f/g, ' ');
  return lang === 'ar' ? `${formatted} د.ج` : `${formatted} DA`;
}
