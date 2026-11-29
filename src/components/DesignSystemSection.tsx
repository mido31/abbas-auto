import { useState } from 'react';
import {
  Check,
  Copy,
  Search,
  Clock,
  CheckCircle2,
  Truck,
  Loader2,
} from 'lucide-react';
import { COLOR_TOKENS, FIGMA_TOKEN_MAPPING, type Lang } from '../data/abbasAutoData';
import { AbbasAutoLogo } from './AbbasAutoLogo';

interface DesignSystemSectionProps {
  lang: Lang;
}

export function DesignSystemSection({ lang }: DesignSystemSectionProps) {
  const isAr = lang === 'ar';
  const [copiedHex, setCopiedHex] = useState<string | null>(null);
  const [simulatingLoading, setSimulatingLoading] = useState(false);

  const handleCopyHex = (hex: string) => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(hex).catch(() => {});
    }
    setCopiedHex(hex);
    window.setTimeout(() => {
      setCopiedHex((prev) => (prev === hex ? null : prev));
    }, 1500);
  };

  const triggerLoadingPreview = () => {
    setSimulatingLoading(true);
    window.setTimeout(() => setSimulatingLoading(false), 1200);
  };

  const typeScale = [
    {
      role: isAr ? 'عنوان الهيرو (Display Hero)' : 'Display Hero',
      specs: 'IBM Plex Sans Arabic · Inter · 700 · 40px / 1.2',
      sampleClass: 'text-3xl md:text-4xl font-bold text-[#14182B] leading-tight',
      sample: isAr
        ? 'صيانة سيارتك ونقلها مع عباس أوطو.. صارت أسهل وأوضح'
        : 'Entretien & dépannage avec ABBAS AUTO',
    },
    {
      role: isAr ? 'عنوان القسم (Section Title)' : 'Section Heading',
      specs: 'IBM Plex Sans Arabic · Inter · 700 · 24px / 1.3',
      sampleClass: 'text-2xl font-bold text-[#192A57]',
      sample: isAr ? 'تقرير الفحص الرقمي واختيار مستوى القطع' : 'Rapport d’inspection & gammes de pièces',
    },
    {
      role: isAr ? 'عنوان البطاقة (Card Title)' : 'Card Heading',
      specs: 'IBM Plex Sans Arabic · Inter · 600 · 16px / 1.4',
      sampleClass: 'text-base font-semibold text-[#14182B]',
      sample: isAr ? 'سطحة هيدروليكية للسيارات المنخفضة' : 'Plateau hydraulique pour véhicules bas',
    },
    {
      role: isAr ? 'النص الأساسي (Body Copy)' : 'Body Prose',
      specs: 'IBM Plex Sans Arabic · Inter · 400 · 15px / 1.65',
      sampleClass: 'text-[15px] text-[#4A5568] leading-relaxed',
      sample: isAr
        ? 'عباس أوطو يربطك بأقرب سطحة، ميكانيكي متنقل، ورشة معتمدة، وقطع غيار أصلية وتجارية بتوصيل لـ 58 ولاية — بسومة واضحة من اللول.'
        : 'Tarif fixe affiché en DA avec paiement espèces à la livraison, Edahabia ou carte CIB sur 58 wilayas.',
    },
    {
      role: isAr ? 'الأرقام الجدولية والأسعار (Tabular DZD & Phone)' : 'Tabular Numerals (DZD & +213)',
      specs: 'IBM Plex Mono · 600 · tabular-nums',
      sampleClass: 'text-lg font-mono font-semibold text-[#192A57] tabular-num',
      sample: isAr ? '14,900 د.ج  ·  +213 554 12 89 04  ·  08412-119-31' : '14 900 DA  ·  +213 554 12 89 04  ·  08412-119-31',
    },
  ];

  const statusBadges = [
    {
      labelAr: 'جار البحث عن سطحة',
      labelFr: 'Recherche d’un plateau',
      desc: isAr ? 'حالة البحث النشط فور تأكيد الموقع' : 'État d’affectation dès la localisation validée',
      icon: Search,
      bg: 'bg-[#192A57]/10',
      text: 'text-[#192A57]',
      border: 'border-[#192A57]/20',
    },
    {
      labelAr: 'السطحة راهي في الطريق ليك',
      labelFr: 'Plateau en route',
      desc: isAr ? 'تتبع GPS نشط مع وقت الوصول المتوقع' : 'Suivi GPS actif avec ETA dynamique',
      icon: Truck,
      bg: 'bg-[#E85A50]/12',
      text: 'text-[#C63D34]',
      border: 'border-[#E85A50]/25',
    },
    {
      labelAr: 'بانتظار الموافقة',
      labelFr: 'En attente d’approbation',
      desc: isAr ? 'تقرير الفحص الرقمي جاهز لمراجعة السائق' : 'Devis digital prêt pour validation client',
      icon: Clock,
      bg: 'bg-[#D97706]/12',
      text: 'text-[#B45309]',
      border: 'border-[#D97706]/25',
    },
    {
      labelAr: 'مكتمل',
      labelFr: 'Terminé',
      desc: isAr ? 'تم التسليم وحفظ الفاتورة في السجل الرقمي' : 'Livré et archivé dans le carnet digital',
      icon: CheckCircle2,
      bg: 'bg-[#0F8A5F]/12',
      text: 'text-[#0B6B49]',
      border: 'border-[#0F8A5F]/25',
    },
  ];

  return (
    <section id="design-system" className="py-20 bg-[#F7F8FA]">
      <div className="max-w-[1200px] mx-auto px-6">
        <div className="max-w-2xl mb-12">
          <p className="text-xs font-medium text-[#E85A50] mb-2">
            {isAr ? '05. نظام التصميم · عباس أوطو (AbbasAuto Tokens)' : '05. Design System · Tokens AbbasAuto'}
          </p>
          <h2 className="text-2xl md:text-3xl font-bold text-[#14182B] tracking-tight">
            {isAr
              ? 'لغة بصرية عالية الوضوح مصمّمة للاستخدام الميداني تحت الشمس والليل'
              : 'Un système visuel haute lisibilité conçu pour le terrain, de jour comme de nuit'}
          </h2>
          <p className="text-sm md:text-base text-[#5A657D] mt-2 leading-relaxed">
            {isAr
              ? 'توزيع لوني منضبط (60-30-10) يوازن بين هيبة الكحلي العميق ووضوح البطاقات البيضاء، مع حصر المرجاني في قرارات الفعل الرئيسية وحالات الطوارئ.'
              : 'Répartition chromatique 60-30-10 associant marine profond et cartes blanches très lisibles, réservant le corail aux actions critiques.'}
          </p>
        </div>

        {/* Brand Lockup Specimen */}
        <div className="mb-12 grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-2xl bg-[#1E223D] p-6 flex items-center justify-between gap-4">
            <AbbasAutoLogo lang={lang} variant="light" />
            <span className="font-mono text-[11px] text-white/65" dir="ltr">
              AbbasAuto/Brand/Lockup-Dark
            </span>
          </div>
          <div className="rounded-2xl bg-white border border-[#E2E7F0] p-6 flex items-center justify-between gap-4">
            <AbbasAutoLogo lang={lang} variant="dark" />
            <span className="font-mono text-[11px] text-[#5A657D]" dir="ltr">
              AbbasAuto/Brand/Lockup-Light
            </span>
          </div>
        </div>

        {/* 1. Color Palette Swatches */}
        <div className="mb-14">
          <div className="flex items-baseline justify-between mb-5">
            <h3 className="text-lg font-bold text-[#14182B]">
              {isAr ? 'لوحة الألوان ورموز Hex' : 'Palette chromatique & codes Hex'}
            </h3>
            <span className="text-xs text-[#5A657D]">
              {isAr ? 'اضغط على أي لون لنسخ الكود' : 'Cliquez sur une nuance pour copier le Hex'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {COLOR_TOKENS.map((swatch) => {
              const isCopied = copiedHex === swatch.hex;
              return (
                <button
                  key={swatch.hex}
                  type="button"
                  onClick={() => handleCopyHex(swatch.hex)}
                  className="group text-start rounded-2xl bg-white border border-[#E2E7F0] overflow-hidden hover:border-[#192A57]/40 transition-all cursor-pointer"
                >
                  <div
                    style={{ backgroundColor: swatch.hex }}
                    className={`h-24 p-4 flex items-end justify-between border-b border-[#E2E7F0]/50 ${
                      swatch.textLight ? 'text-white' : 'text-[#14182B]'
                    }`}
                  >
                    <span className="font-mono text-sm font-semibold tabular-num" dir="ltr">
                      {swatch.hex}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] opacity-85">
                      {isCopied ? (
                        <>
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                          {isAr ? 'نُسخ' : 'Copié'}
                        </>
                      ) : (
                        <Copy className="w-3.5 h-3.5 opacity-60 group-hover:opacity-100" aria-hidden="true" />
                      )}
                    </span>
                  </div>
                  <div className="p-4">
                    <p className="text-[10px] font-mono text-[#192A57] mb-1 truncate" dir="ltr">
                      {swatch.token}
                    </p>
                    <p className="text-xs font-bold text-[#14182B]">{swatch.name[lang]}</p>
                    <p className="text-[11px] text-[#5A657D] mt-1 leading-relaxed">
                      {swatch.usage[lang]}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* 2. Typography Scale */}
        <div className="mb-14 rounded-2xl bg-white border border-[#E2E7F0] p-6 md:p-8">
          <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 pb-6 border-b border-[#E2E7F0]">
            <div>
              <h3 className="text-lg font-bold text-[#14182B]">
                {isAr ? 'التدرج الطباعي والأرقام الجدولية' : 'Échelle typographique & chiffres tabulaires'}
              </h3>
              <p className="text-xs text-[#5A657D] mt-1">
                IBM Plex Sans Arabic · Inter · IBM Plex Mono (tabular-nums)
              </p>
            </div>
            <span className="text-xs font-mono text-[#192A57]">RTL & LTR Ready</span>
          </div>

          <div className="divide-y divide-[#EEF1F6]">
            {typeScale.map((row, idx) => (
              <div
                key={idx}
                className="py-5 grid grid-cols-1 md:grid-cols-12 gap-3 items-baseline"
              >
                <div className="md:col-span-4">
                  <p className="text-xs font-bold text-[#14182B]">{row.role}</p>
                  <p className="text-[11px] font-mono text-[#5A657D] mt-0.5" dir="ltr">
                    {row.specs}
                  </p>
                </div>
                <div className="md:col-span-8">
                  <p className={row.sampleClass}>{row.sample}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* 3. Status Badges & Interactive Button States */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Status Badges */}
          <div className="lg:col-span-6 rounded-2xl bg-white border border-[#E2E7F0] p-6">
            <h3 className="text-base font-bold text-[#14182B] mb-1">
              {isAr ? 'شارات حالة الطلب (Status Badges)' : 'Badges de statut de commande'}
            </h3>
            <p className="text-xs text-[#5A657D] mb-5">
              {isAr
                ? 'تقترن الألوان الدلالية دائماً بأيقونة ونص صريح لضمان قابلية القراءة للجميع.'
                : 'Chaque couleur sémantique est associée à une icône et un libellé explicite.'}
            </p>
            <div className="space-y-3">
              {statusBadges.map((st, idx) => {
                const Icon = st.icon;
                return (
                  <div
                    key={idx}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 py-3 border-b border-[#EEF1F6] last:border-b-0"
                  >
                    <span
                      className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-bold self-start whitespace-nowrap ${st.bg} ${st.text} ${st.border}`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      {isAr ? st.labelAr : st.labelFr}
                    </span>
                    <span className="text-xs text-[#5A657D]">{st.desc}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Button States */}
          <div className="lg:col-span-6 rounded-2xl bg-white border border-[#E2E7F0] p-6 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-2 mb-1">
                <h3 className="text-base font-bold text-[#14182B]">
                  {isAr ? 'حالات الأزرار التفاعلية' : 'États des boutons d’action'}
                </h3>
                <button
                  type="button"
                  onClick={triggerLoadingPreview}
                  className="text-xs font-semibold text-[#E85A50] hover:underline cursor-pointer"
                >
                  {isAr ? 'معاينة حالة التحميل' : 'Simuler chargement'}
                </button>
              </div>
              <p className="text-xs text-[#5A657D] mb-5">
                {isAr
                  ? 'أهداف لمس لا تقل عن 44px مع استجابة بصرية سريعة وحلقات تركيز واضحة.'
                  : 'Cibles tactiles ≥ 44px, transitions rapides ≤ 200ms et focus visible.'}
              </p>

              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={triggerLoadingPreview}
                    className="h-11 px-5 rounded-xl bg-[#E85A50] hover:bg-[#D1473D] active:scale-[0.98] text-white text-xs font-bold transition-all cursor-pointer inline-flex items-center justify-center gap-2"
                  >
                    {simulatingLoading && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                    {isAr ? 'زر رئيسي · طلب سطحة الآن' : 'Primaire · Commander plateau'}
                  </button>
                  <button
                    type="button"
                    onClick={triggerLoadingPreview}
                    className="h-11 px-5 rounded-xl bg-[#192A57] hover:bg-[#1E223D] active:scale-[0.98] text-white text-xs font-bold transition-all cursor-pointer"
                  >
                    {isAr ? 'زر ثانوي · اعتماد التسعيرة' : 'Secondaire · Valider devis'}
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={triggerLoadingPreview}
                    className="h-11 px-5 rounded-xl bg-white border border-[#192A57] text-[#192A57] hover:bg-[#192A57]/5 text-xs font-bold transition-colors cursor-pointer"
                  >
                    {isAr ? 'محدد · مقارنة قطع الغيار' : 'Contour · Comparer pièces'}
                  </button>
                  <button
                    type="button"
                    disabled
                    className="h-11 px-5 rounded-xl bg-[#E6EAF2] text-[#8B95A9] text-xs font-bold cursor-not-allowed"
                  >
                    {isAr ? 'معطّل · بانتظار الموقع' : 'Désactivé · En attente GPS'}
                  </button>
                </div>
              </div>
            </div>

            <div className="mt-6 pt-4 border-t border-[#EEF1F6] flex flex-wrap items-center justify-between gap-2 text-xs text-[#5A657D]">
              <span>{isAr ? 'نصف قطر البطاقات: 16px · الأزرار: 12px' : 'Rayon cartes : 16px · Boutons : 12px'}</span>
              <span className="font-mono tabular-num">WCAG AA ≥ 4.5:1</span>
            </div>
          </div>
        </div>

        {/* 4. Figma Token & Layer Rename Architecture (AbbasAuto) */}
        <div className="mt-8 rounded-2xl bg-white border border-[#E2E7F0] p-6 md:p-8">
          <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 pb-4 border-b border-[#E2E7F0]">
            <div>
              <h3 className="text-base font-bold text-[#14182B]">
                {isAr
                  ? 'هيكلة تسمية الطبقات والمتغيرات في Figma (AbbasAuto)'
                  : 'Convention des frames, composants & variables Figma (AbbasAuto)'}
              </h3>
              <p className="text-xs text-[#5A657D] mt-1">
                {isAr
                  ? 'إعادة تسمية كاملة من Spare إلى AbbasAuto مع الحفاظ على رموز الألوان وAuto Layout.'
                  : 'Renommage complet de Spare vers AbbasAuto tout en conservant les hex et la structure Auto Layout.'}
              </p>
            </div>
            <span className="font-mono text-xs text-[#E85A50]">AbbasAuto/*</span>
          </div>

          <div className="overflow-x-auto mt-4">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-[#E2E7F0] text-[#5A657D]">
                  <th className="py-2.5 text-start font-semibold">
                    {isAr ? 'الاسم الموحّد الجديد (Figma)' : 'Nouveau nom (AbbasAuto)'}
                  </th>
                  <th className="py-2.5 text-start font-semibold">
                    {isAr ? 'المرجع السابق' : 'Ancien nom'}
                  </th>
                  <th className="py-2.5 text-start font-semibold">
                    {isAr ? 'النطاق' : 'Usage'}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF1F6]">
                {FIGMA_TOKEN_MAPPING.map((row) => (
                  <tr key={row.renamed}>
                    <td className="py-2.5 font-mono font-semibold text-[#192A57]" dir="ltr">
                      {row.renamed}
                    </td>
                    <td className="py-2.5 font-mono text-[#7A8499] line-through" dir="ltr">
                      {row.legacy}
                    </td>
                    <td className="py-2.5 text-[#4A5568]">{row.scope[lang]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  );
}
