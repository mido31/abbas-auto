import { useState } from 'react';
import {
  Monitor,
  Smartphone,
  ChevronDown,
  Check,
  X,
  Truck,
  ClipboardCheck,
  ShieldCheck,
  Phone,
  Mail,
  ArrowUpLeft,
  ArrowUpRight,
} from 'lucide-react';
import { FAQ_ITEMS, IMAGES, type Lang } from '../data/abbasAutoData';
import { ResilientImage } from './ResilientImage';
import { AbbasAutoLogo } from './AbbasAutoLogo';

interface LandingShowcaseProps {
  lang: Lang;
  onJumpToPrototype: () => void;
}

export function LandingShowcase({ lang, onJumpToPrototype }: LandingShowcaseProps) {
  const [viewport, setViewport] = useState<'desktop' | 'mobile'>('desktop');
  const [openFaq, setOpenFaq] = useState<number>(0);
  const [storeNotice, setStoreNotice] = useState<string | null>(null);

  const isAr = lang === 'ar';
  const ArrowIcon = isAr ? ArrowUpLeft : ArrowUpRight;

  const handleStoreClick = (store: 'play' | 'apple') => {
    setStoreNotice(
      store === 'play'
        ? isAr
          ? 'معاينة رابط Google Play — تطبيق عباس أوطو (Android 10+)'
          : 'Aperçu Google Play — Application ABBAS AUTO (Android 10+)'
        : isAr
          ? 'معاينة رابط App Store — تطبيق عباس أوطو (iOS 15+)'
          : 'Aperçu App Store — Application ABBAS AUTO (iOS 15+)'
    );
  };

  const beforeItems = isAr
    ? [
        'الاتصال العشوائي بأرقام السطحات والتفاوض على السعر أثناء التوتر على الطريق',
        'عدم معرفة مدة وصول السطحة أو ما إذا كانت مناسبة للسيارات المنخفضة',
        'فواتير صيانة غير مفصّلة دون تمييز واضح بين القطعة الأصلية والبديلة',
        'غياب سجل صيانة رقمي موثّق يثبت عناية المالك عند إعادة بيع السيارة',
      ]
    : [
        'Appels aléatoires aux dépanneurs et négociation du prix sous stress au bord de la route',
        'Incertitude sur le délai d’arrivée et la compatibilité du plateau pour voitures basses',
        'Devis verbaux sans distinction claire entre pièces Origine, Adaptable ou Occasion',
        'Aucun carnet d’entretien vérifié pour valoriser le véhicule lors de la revente',
      ];

  const afterItems = isAr
    ? [
        'تسعيرة واضحة ومسبقة بالدينار الجزائري مع تتبع لحظي لمسار السطحة على الخريطة',
        'اختيار فوري بين سطحة عادية أو هيدروليكية وتوثيق حالة السيارة بالصور قبل التحميل',
        'تقرير فحص رقمي يفصل الإلزامي عن الاختياري مع 3 مستويات لقطع الغيار وضمان مكتوب',
        'سجل صيانة رقمي كامل في "كراجي" ودفع مرن: نقداً، البطاقة الذهبية، أو CIB',
      ]
    : [
        'Tarif affiché à l’avance en DA avec suivi GPS en direct du plateau jusqu’à votre position',
        'Choix immédiat entre plateau standard ou hydraulique et photos horodatées avant chargement',
        'Rapport d’inspection digital séparant l’obligatoire de l’optionnel sur 3 gammes de pièces',
        'Carnet digital complet dans Mon Garage et paiement flexible : Espèces, Edahabia ou CIB',
      ];

  const steps = [
    {
      num: '01',
      title: isAr ? 'حدّد سيارتك والخدمة المطلوبة' : 'Choisissez votre véhicule et service',
      desc: isAr
        ? 'اختر السيارة من "كراجي" أو ابحث برقم الشاصي، ثم حدّد: سطحة هيدروليكية، ميكانيكي متنقل، أو صيانة في ورشة معتمدة.'
        : 'Sélectionnez votre voiture dans Mon Garage ou par VIN : dépannage plateau, mécanicien mobile ou atelier agréé.',
      icon: Truck,
    },
    {
      num: '02',
      title: isAr ? 'تابع السطحة أو استلم التقرير الرقمي' : 'Suivez le plateau ou recevez le rapport',
      desc: isAr
        ? 'وثّق حالة السيارة بـ 4 صور، راقب السائق لحظياً، أو استعرض تقرير الفحص المفصّل بمقارنة أسعار القطع بالدينار.'
        : 'Documentez l’état en 4 photos, suivez le dépanneur en direct ou consultez le devis digital détaillé en DZD.',
      icon: ClipboardCheck,
    },
    {
      num: '03',
      title: isAr ? 'وافق بضغطة زر وادفع بالطريقة الأنسب' : 'Approuvez en 1 tap et payez librement',
      desc: isAr
        ? 'اعتمد القطع المناسبة لميزانيتك (أصلي، درجة أولى، أو مستعمل مفحوص) وادفع نقداً عند الاستلام أو عبر الذهبية وCIB.'
        : 'Validez les pièces selon votre budget et réglez en espèces à la livraison, par Edahabia ou carte CIB.',
      icon: ShieldCheck,
    },
  ];

  const stats = [
    {
      value: '+48,500',
      label: isAr ? 'عملية صيانة وإنقاذ منجزة خلال 18 شهراً' : 'Interventions réalisées en 18 mois',
    },
    {
      value: isAr ? '22 د' : '22 min',
      label: isAr ? 'متوسط وصول السطحة في المدن الكبرى' : 'Délai moyen du plateau en zone urbaine',
    },
    {
      value: '58',
      label: isAr ? 'ولاية جزائرية ضمن شبكة الشركاء' : 'Wilayas couvertes par nos partenaires',
    },
    {
      value: '98.4%',
      label: isAr ? 'نسبة رضا السائقين عن وضوح التسعيرة' : 'Satisfaction sur la transparence tarifaire',
    },
  ];

  return (
    <section id="landing-page" className="py-20 border-b border-[#E2E7F0]">
      <div className="max-w-[1200px] mx-auto px-6">
        {/* Section Editorial Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
          <div className="max-w-2xl">
            <p className="text-xs font-medium text-[#E85A50] mb-2">
              {isAr ? '01. صفحة الهبوط المتجاوبة · الويب والهاتف' : '01. Landing Page Responsive · Desktop & Mobile'}
            </p>
            <h2 className="text-2xl md:text-3xl font-bold text-[#14182B] tracking-tight">
              {isAr
                ? 'واجهة تعريفية واضحة تحوّل القلق أثناء العطل إلى ثقة فورية'
                : 'Une page vitrine éditoriale conçue pour rassurer dès la première seconde'}
            </h2>
            <p className="text-sm md:text-base text-[#5A657D] mt-2 leading-relaxed">
              {isAr
                ? 'تصميم متجاوب يضع القيمة المقترحة ("قبل عباس أوطو" مقابل "مع عباس أوطو")، خطوات الخدمة، وأزرار تحميل التطبيق في صدارة الانتباه مع تباين عالٍ بين الكحلي العميق والمرجاني.'
                : 'Hiérarchie claire opposant l’avant et l’après ABBAS AUTO, parcours en 3 étapes, preuves chiffrées et FAQ adaptée au contexte automobile algérien.'}
            </p>
          </div>

          {/* Interactive Viewport Switcher */}
          <div
            role="tablist"
            aria-label={isAr ? 'تبديل حجم العرض' : 'Changer le format d’aperçu'}
            className="inline-flex items-center gap-1 p-1 bg-[#E6EAF2] rounded-xl self-start md:self-auto shrink-0"
          >
            <button
              type="button"
              role="tab"
              aria-selected={viewport === 'desktop'}
              onClick={() => setViewport('desktop')}
              className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                viewport === 'desktop'
                  ? 'bg-[#1E223D] text-white shadow-sm'
                  : 'text-[#4A5568] hover:text-[#14182B]'
              }`}
            >
              <Monitor className="w-3.5 h-3.5" aria-hidden="true" />
              {isAr ? 'عرض سطح المكتب' : 'Vue Desktop'}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewport === 'mobile'}
              onClick={() => setViewport('mobile')}
              className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                viewport === 'mobile'
                  ? 'bg-[#1E223D] text-white shadow-sm'
                  : 'text-[#4A5568] hover:text-[#14182B]'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" aria-hidden="true" />
              {isAr ? 'عرض الهاتف' : 'Vue Mobile'}
            </button>
          </div>
        </div>

        {/* Browser / Device Frame */}
        <div
          className={`mx-auto transition-all duration-300 ${
            viewport === 'mobile' ? 'max-w-[400px]' : 'w-full'
          }`}
        >
          <div className="rounded-2xl border border-[#D8DFE9] bg-white overflow-hidden shadow-[0_20px_50px_-28px_rgba(25,42,87,0.3)]">
            {/* Mock Browser Chrome */}
            <div
              dir="ltr"
              className="flex items-center justify-between px-4 py-2.5 bg-[#15182C] text-white/70 text-xs border-b border-white/10"
            >
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-white/20" />
                <span className="w-2.5 h-2.5 rounded-full bg-white/20" />
                <span className="w-2.5 h-2.5 rounded-full bg-white/20" />
              </div>
              <div className="px-3 py-1 rounded-md bg-white/10 font-mono text-[11px] text-white/85 truncate max-w-[220px]">
                abbasauto.dz/{isAr ? 'ar' : 'fr'}
              </div>
              <span className="text-[11px] font-mono text-white/50">
                {viewport === 'desktop' ? '1440px' : '390px'}
              </span>
            </div>

            {/* Inside Landing Page Canvas */}
            <div className="bg-white">
              {/* Landing Mini Header */}
              <div className="bg-[#1E223D] text-white border-b border-white/10 px-6 py-4 flex items-center justify-between gap-4">
                <AbbasAutoLogo lang={lang} variant="light" compact />
                {viewport === 'desktop' && (
                  <div className="hidden md:flex items-center gap-6 text-xs text-white/75">
                    <span>{isAr ? 'كيف نعمل' : 'Fonctionnement'}</span>
                    <span>{isAr ? 'السطحة والإنقاذ' : 'Dépannage'}</span>
                    <span>{isAr ? 'قطع الغيار' : 'Pièces'}</span>
                    <span>{isAr ? 'الأسئلة الشائعة' : 'FAQ'}</span>
                  </div>
                )}
                <button
                  type="button"
                  onClick={onJumpToPrototype}
                  className="px-3.5 py-2 rounded-lg bg-[#E85A50] hover:bg-[#D1473D] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {isAr ? 'اطلب خدمة الآن' : 'Demander un service'}
                </button>
              </div>

              {/* Landing Hero Section */}
              <div className="bg-gradient-to-b from-[#1E223D] to-[#192A57] text-white px-6 md:px-10 py-10 md:py-14">
                <div
                  className={`grid gap-8 items-stretch ${
                    viewport === 'desktop' ? 'lg:grid-cols-12' : 'grid-cols-1'
                  }`}
                >
                  <div
                    className={`flex flex-col justify-center ${
                      viewport === 'desktop' ? 'lg:col-span-6' : ''
                    }`}
                  >
                    <p className="text-xs font-medium text-[#F4A09A] mb-3">
                      {isAr
                        ? 'وهران · الجزائر · 58 ولاية — صيانة، سطحة وقطع غيار'
                        : 'Oran · Alger · 58 wilayas — Entretien, plateau & pièces'}
                    </p>
                    <h3
                      className={`font-bold leading-[1.2] tracking-tight ${
                        viewport === 'desktop' ? 'text-3xl md:text-[36px]' : 'text-2xl'
                      }`}
                    >
                      {isAr
                        ? 'صيانة سيارتك ونقلها مع عباس أوطو.. صارت أسهل وأوضح'
                        : 'L’entretien et le dépannage avec ABBAS AUTO : plus simples et plus clairs'}
                    </h3>
                    <p className="text-sm text-white/80 mt-4 leading-relaxed">
                      {isAr
                        ? 'عباس أوطو يربطك بأقرب سطحة، ميكانيكي متنقل، ورشة معتمدة، وقطع غيار أصلية وتجارية بتوصيل لـ 58 ولاية — بسومة واضحة من اللول.'
                        : 'ABBAS AUTO vous connecte au plateau le plus proche, mécanicien mobile, atelier agréé et pièces d’origine ou adaptables livrées sur 58 wilayas — avec un tarif clair dès le départ.'}
                    </p>

                    {/* App Store & Google Play Custom SVG Badges */}
                    <div className="flex flex-wrap items-center gap-3 mt-6">
                      <button
                        type="button"
                        onClick={() => handleStoreClick('play')}
                        className="inline-flex items-center gap-3 px-4 py-2.5 rounded-xl bg-white text-[#14182B] hover:bg-[#F7F8FA] transition-colors cursor-pointer min-h-[46px]"
                      >
                        <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0" aria-hidden="true">
                          <path
                            fill="#192A57"
                            d="M3.6 2.4c-.3.3-.5.8-.5 1.4v16.4c0 .6.2 1.1.5 1.4l.1.1 9.2-9.2v-.2L3.7 2.3l-.1.1z"
                          />
                          <path
                            fill="#E85A50"
                            d="M16 15.5l-3.1-3.1v-.2l3.1-3.1.1.1 3.7 2.1c1.1.6 1.1 1.6 0 2.2l-3.7 2.1-.1-.1z"
                          />
                          <path
                            fill="#0F8A5F"
                            d="M16.1 15.4L12.9 12.2 3.6 21.5c.4.4 1 .4 1.7 0l10.8-6.1z"
                          />
                          <path
                            fill="#D97706"
                            d="M16.1 8.8L5.3 2.7c-.7-.4-1.3-.3-1.7.1l9.3 9.3 3.2-3.3z"
                          />
                        </svg>
                        <div className={isAr ? 'text-right' : 'text-left'}>
                          <div className="text-[10px] text-[#5A657D] leading-none">
                            {isAr ? 'حمّله من' : 'Disponible sur'}
                          </div>
                          <div className="text-xs font-bold leading-tight mt-0.5">Google Play</div>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleStoreClick('apple')}
                        className="inline-flex items-center gap-3 px-4 py-2.5 rounded-xl bg-white/10 text-white border border-white/20 hover:bg-white/15 transition-colors cursor-pointer min-h-[46px]"
                      >
                        <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0 fill-current" aria-hidden="true">
                          <path d="M16.365 1.43c0 1.14-.465 2.22-1.26 3.015-.825.81-2.025 1.44-3.18 1.35-.135-1.125.435-2.295 1.2-3.075.825-.84 2.13-1.455 3.24-1.29zM20.67 17.16c-.57 1.305-.84 1.89-1.575 3.045-1.02 1.59-2.46 3.57-4.23 3.585-1.575.015-1.98-1.02-4.125-1.005-2.145.015-2.595 1.02-4.17 1.005-1.77-.015-3.135-1.8-4.155-3.39C-.375 16.05-.645 10.95 1.11 8.235c1.245-1.935 3.21-3.075 5.055-3.075 1.89 0 3.075 1.035 4.635 1.035 1.515 0 2.43-1.035 4.62-1.035 1.635 0 3.375.885 4.62 2.415-4.065 2.22-3.405 8.01.63 9.585z" />
                        </svg>
                        <div className={isAr ? 'text-right' : 'text-left'}>
                          <div className="text-[10px] text-white/70 leading-none">
                            {isAr ? 'متوفر على' : 'Télécharger sur'}
                          </div>
                          <div className="text-xs font-bold leading-tight mt-0.5">App Store</div>
                        </div>
                      </button>
                    </div>

                    {storeNotice && (
                      <p className="mt-3 text-xs text-[#F8C8C4] font-medium">
                        {storeNotice}
                      </p>
                    )}
                  </div>

                  {/* Hero Editorial Photo */}
                  <div
                    className={`relative rounded-xl overflow-hidden border border-white/15 min-h-[230px] ${
                      viewport === 'desktop' ? 'lg:col-span-6' : ''
                    }`}
                  >
                    <ResilientImage
                      src={IMAGES.heroFlatbed}
                      alt={
                        isAr
                          ? 'سطحة هيدروليكية حديثة تنقل سيارة على الواجهة البحرية للجزائر العاصمة'
                          : 'Dépanneuse plateau hydraulique assistant une voiture à Alger'
                      }
                      className="w-full h-full object-cover lg:h-full"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#15182C]/90 via-[#15182C]/20 to-transparent" />
                    <div className="absolute bottom-4 inset-x-4 flex items-end justify-between gap-4 text-white">
                      <div>
                        <p className="text-[11px] text-white/75">
                          {isAr ? 'سطحة هيدروليكية · وهران - بئر الجير' : 'Plateau hydraulique · Oran - Bir El Djir'}
                        </p>
                        <p className="text-sm font-bold mt-0.5 tabular-num">
                          {isAr ? 'التسعيرة الثابتة: 3,200 د.ج' : 'Tarif fixe affiché : 3 200 DA'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={onJumpToPrototype}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#F4A09A] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        {isAr ? 'جرّب التدفق' : 'Tester le flux'}
                        <ArrowIcon className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Trust Stats Strip (Full-Width Row Below Hero Split) */}
              <div className="border-b border-[#E2E7F0] bg-[#F7F8FA] px-6 md:px-10 py-6">
                <div
                  className={`grid gap-6 ${
                    viewport === 'desktop' ? 'grid-cols-2 lg:grid-cols-4' : 'grid-cols-2'
                  }`}
                >
                  {stats.map((item) => (
                    <div key={item.value}>
                      <div className="text-2xl font-bold text-[#192A57] font-mono tabular-num">
                        {item.value}
                      </div>
                      <p className="text-xs text-[#5A657D] mt-1 leading-snug">{item.label}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Value Proposition: "قبل عباس أوطو" vs "مع عباس أوطو" */}
              <div className="px-6 md:px-10 py-10 border-b border-[#E2E7F0]">
                <div className="mb-6">
                  <p className="text-xs font-semibold text-[#E85A50]">
                    {isAr ? 'لماذا عباس أوطو؟' : 'Pourquoi ABBAS AUTO ?'}
                  </p>
                  <h4 className="text-xl font-bold text-[#14182B] mt-1">
                    {isAr
                      ? 'الفرق الحقيقي بين الصيانة التقليدية وتجربة عباس أوطو'
                      : 'La différence concrète entre l’entretien classique et ABBAS AUTO'}
                  </h4>
                </div>

                <div
                  className={`grid gap-6 ${
                    viewport === 'desktop' ? 'md:grid-cols-2' : 'grid-cols-1'
                  }`}
                >
                  {/* Before ABBAS AUTO */}
                  <div className="rounded-xl bg-[#F7F8FA] border border-[#E2E7F0] p-6">
                    <div className="flex items-center justify-between pb-4 mb-4 border-b border-[#E2E7F0]">
                      <h5 className="text-base font-bold text-[#4A5568]">
                        {isAr ? 'قبل عباس أوطو' : 'Avant ABBAS AUTO'}
                      </h5>
                      <span className="text-xs text-[#6B7280]">
                        {isAr ? 'التجربة التقليدية' : 'Parcours classique'}
                      </span>
                    </div>
                    <ul className="space-y-3.5">
                      {beforeItems.map((text, idx) => (
                        <li key={idx} className="flex items-start gap-3 text-sm text-[#4A5568]">
                          <X
                            className="w-4 h-4 text-[#94A3B8] shrink-0 mt-1"
                            aria-hidden="true"
                          />
                          <span className="leading-relaxed">{text}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* With ABBAS AUTO */}
                  <div className="rounded-xl bg-[#1E223D] text-white p-6">
                    <div className="flex items-center justify-between pb-4 mb-4 border-b border-white/15">
                      <h5 className="text-base font-bold text-white">
                        {isAr ? 'مع عباس أوطو' : 'Avec ABBAS AUTO'}
                      </h5>
                      <span className="text-xs text-[#F4A09A] font-medium">
                        {isAr ? 'شفافية وضمان رقمي' : 'Transparence garantie'}
                      </span>
                    </div>
                    <ul className="space-y-3.5">
                      {afterItems.map((text, idx) => (
                        <li key={idx} className="flex items-start gap-3 text-sm text-white/90">
                          <Check
                            className="w-4 h-4 text-[#E85A50] shrink-0 mt-1"
                            aria-hidden="true"
                          />
                          <span className="leading-relaxed">{text}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>

              {/* 3-Step Service Flow */}
              <div className="px-6 md:px-10 py-10 border-b border-[#E2E7F0] bg-[#FAFBFD]">
                <div className="mb-7">
                  <p className="text-xs font-semibold text-[#192A57]">
                    {isAr ? 'آلية العمل في 3 خطوات' : 'Comment ça marche en 3 étapes'}
                  </p>
                  <h4 className="text-xl font-bold text-[#14182B] mt-1">
                    {isAr
                      ? 'من لحظة العطل أو طلب الصيانة حتى استلام سيارتك'
                      : 'De la panne ou du besoin d’entretien jusqu’à la remise des clés'}
                  </h4>
                </div>
                <div
                  className={`grid gap-6 ${
                    viewport === 'desktop' ? 'md:grid-cols-3' : 'grid-cols-1'
                  }`}
                >
                  {steps.map((step) => {
                    const Icon = step.icon;
                    return (
                      <div
                        key={step.num}
                        className="rounded-xl bg-white border border-[#E2E7F0] p-5 flex flex-col justify-between"
                      >
                        <div>
                          <div className="flex items-center justify-between mb-4">
                            <span className="font-mono text-sm font-semibold text-[#E85A50] tabular-num">
                              {step.num}
                            </span>
                            <Icon className="w-5 h-5 text-[#192A57]" aria-hidden="true" />
                          </div>
                          <h5 className="text-sm font-bold text-[#14182B]">{step.title}</h5>
                          <p className="text-xs text-[#5A657D] mt-2 leading-relaxed">{step.desc}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Interactive FAQ Accordion */}
              <div className="px-6 md:px-10 py-10 border-b border-[#E2E7F0]">
                <div className="mb-6">
                  <p className="text-xs font-semibold text-[#E85A50]">
                    {isAr ? 'الأسئلة الشائعة' : 'Questions fréquentes'}
                  </p>
                  <h4 className="text-xl font-bold text-[#14182B] mt-1">
                    {isAr ? 'إجابات واضحة لأصحاب السيارات في الجزائر' : 'Réponses claires pour les automobilistes algériens'}
                  </h4>
                </div>
                <div className="divide-y divide-[#E2E7F0] border-t border-b border-[#E2E7F0]">
                  {FAQ_ITEMS.map((faq, idx) => {
                    const isOpen = openFaq === idx;
                    return (
                      <div key={idx}>
                        <button
                          type="button"
                          onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                          aria-expanded={isOpen}
                          className="w-full py-4 flex items-center justify-between gap-4 text-start cursor-pointer hover:text-[#192A57] transition-colors"
                        >
                          <span className="text-sm font-semibold text-[#14182B]">
                            {faq.q[lang]}
                          </span>
                          <ChevronDown
                            className={`w-4 h-4 text-[#5A657D] shrink-0 transition-transform duration-200 ${
                              isOpen ? 'rotate-180 text-[#E85A50]' : ''
                            }`}
                            aria-hidden="true"
                          />
                        </button>
                        {isOpen && (
                          <div className="pb-4 text-xs md:text-sm text-[#5A657D] leading-relaxed max-w-3xl">
                            {faq.a[lang]}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Pre-Footer Download Banner */}
              <div className="bg-[#192A57] text-white px-6 md:px-10 py-9 border-b border-white/10">
                <div
                  className={`flex flex-col gap-5 ${
                    viewport === 'desktop' ? 'md:flex-row md:items-center md:justify-between' : ''
                  }`}
                >
                  <div className="max-w-xl">
                    <p className="text-xs font-medium text-[#F4A09A] mb-1.5">
                      {isAr ? 'متاح مجاناً على iOS وAndroid' : 'Gratuit sur iOS & Android'}
                    </p>
                    <h4 className="text-xl md:text-2xl font-bold leading-snug">
                      {isAr
                        ? 'حمّل تطبيق عباس أوطو.. خلّي سيارتك علينا وركّز على يومك'
                        : 'Téléchargez ABBAS AUTO.. confiez-nous votre voiture et restez concentré sur votre journée'}
                    </h4>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleStoreClick('play')}
                      className="px-4 py-2.5 rounded-xl bg-[#E85A50] hover:bg-[#D1473D] text-white text-xs font-bold transition-colors cursor-pointer min-h-[44px]"
                    >
                      Google Play
                    </button>
                    <button
                      type="button"
                      onClick={() => handleStoreClick('apple')}
                      className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/20 text-white text-xs font-bold transition-colors cursor-pointer min-h-[44px]"
                    >
                      App Store
                    </button>
                  </div>
                </div>
              </div>

              {/* Landing Page Footer */}
              <div className="bg-[#1E223D] text-white px-6 md:px-10 py-8">
                <div
                  className={`flex flex-col gap-6 ${
                    viewport === 'desktop' ? 'md:flex-row md:items-center md:justify-between' : ''
                  }`}
                >
                  <div>
                    <AbbasAutoLogo lang={lang} variant="light" compact />
                    <p className="text-xs text-white/70 mt-2">
                      {isAr
                        ? 'منصة صيانة السيارات، السطحة الهيدروليكية وقطع الغيار الموثّقة · وهران، الجزائر و58 ولاية'
                        : 'Entretien auto, dépannage plateau & pièces vérifiées · Oran, Alger & 58 wilayas'}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-4 text-xs text-white/80">
                    <span className="inline-flex items-center gap-1.5 font-mono tabular-num" dir="ltr">
                      <Phone className="w-3.5 h-3.5 text-[#E85A50]" aria-hidden="true" />
                      +213 41 82 44 10
                    </span>
                    <span className="inline-flex items-center gap-1.5 font-mono" dir="ltr">
                      <Mail className="w-3.5 h-3.5 text-[#E85A50]" aria-hidden="true" />
                      contact@abbasauto.dz
                    </span>
                    <span className="font-mono text-white/70" dir="ltr">@abbasauto.dz</span>
                    <span className="text-white/50">© 2026 ABBAS AUTO</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
