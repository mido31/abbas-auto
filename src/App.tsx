/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState } from 'react';
import { ArrowDownLeft, ArrowDownRight, Globe } from 'lucide-react';
import { IMAGES, type Lang } from './data/abbasAutoData';
import { ResilientImage } from './components/ResilientImage';
import { AbbasAutoLogo } from './components/AbbasAutoLogo';
import { LandingShowcase } from './components/LandingShowcase';
import { UserFlowSection } from './components/UserFlowSection';
import { MobileHomeAndRequest } from './components/MobileHomeAndRequest';
import { InspectionAndGarage } from './components/InspectionAndGarage';
import { DesignSystemSection } from './components/DesignSystemSection';

export default function App() {
  const [lang, setLang] = useState<Lang>('ar');
  const [garageTab, setGarageTab] = useState<'garage' | 'tracking' | 'history'>('garage');

  const isAr = lang === 'ar';
  const JumpArrow = isAr ? ArrowDownLeft : ArrowDownRight;

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }, [lang]);

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleJumpToTracking = () => {
    setGarageTab('tracking');
    scrollToSection('inspection-garage');
  };

  return (
    <div className="min-h-screen bg-[#F7F8FA] text-[#14182B]">
      {/* ================= TOP BAR (STRICT 3-ZONE CONTRACT) ================= */}
      <header className="sticky top-0 z-40 bg-[#1E223D]/95 backdrop-blur-md border-b border-white/10">
        <div className="max-w-[1200px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <a
            href="#top"
            className="whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#E85A50] rounded"
          >
            <AbbasAutoLogo lang={lang} variant="light" />
          </a>

          {/* Zone 2: 5 Concise Single-Line Nav Links */}
          <nav
            aria-label={isAr ? 'التنقل الرئيسي' : 'Navigation principale'}
            className="hidden md:flex items-center gap-6 text-sm font-medium text-white/80"
          >
            <a
              href="#landing-page"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              {isAr ? 'صفحة الهبوط' : 'Landing Page'}
            </a>
            <a
              href="#user-flows"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              {isAr ? 'تدفق المستخدم' : 'Flux UX'}
            </a>
            <a
              href="#app-screens"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              {isAr ? 'شاشات التطبيق' : 'App Mobile'}
            </a>
            <a
              href="#inspection-garage"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              {isAr ? 'التقرير وكراجي' : 'Devis & Garage'}
            </a>
            <a
              href="#design-system"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              {isAr ? 'نظام التصميم' : 'Design System'}
            </a>
          </nav>

          {/* Zone 3: Single Primary Action — RTL Arabic / French Switcher */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={() => setLang((prev) => (prev === 'ar' ? 'fr' : 'ar'))}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#E85A50] hover:bg-[#D1473D] text-white text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
            >
              <Globe className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{isAr ? 'FR · Français' : 'AR · العربية'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* ================= EDITORIAL CASE STUDY COVER ================= */}
      <main id="top">
        <section className="bg-gradient-to-b from-[#1E223D] via-[#1E223D] to-[#192A57] text-white border-b border-white/10">
          <div className="max-w-[1200px] mx-auto px-6 pt-14 pb-16 md:pt-20 md:pb-20">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
              {/* Left Typographic Editorial Column */}
              <div className="lg:col-span-6 flex flex-col justify-center">
                <p className="text-xs font-medium text-[#F4A09A] mb-4">
                  {isAr
                    ? 'دراسة حالة لتجربة وواجهة المستخدم · عباس أوطو (ABBAS AUTO) · وهران و58 ولاية'
                    : 'Étude de Cas UI/UX · ABBAS AUTO (عباس أوطو) · Oran & 58 Wilayas'}
                </p>
                <h1 className="text-3xl sm:text-4xl lg:text-[44px] font-bold tracking-tight leading-[1.2]">
                  {isAr
                    ? 'صيانة سيارتك ونقلها مع عباس أوطو.. صارت أسهل وأوضح'
                    : 'L’entretien et le dépannage avec ABBAS AUTO : plus simples et plus clairs'}
                </h1>
                <p className="text-sm sm:text-base text-white/80 mt-5 leading-relaxed max-w-xl">
                  {isAr
                    ? 'عباس أوطو يربطك بأقرب سطحة، ميكانيكي متنقل، ورشة معتمدة، وقطع غيار أصلية وتجارية بتوصيل لـ 58 ولاية — بسومة واضحة من اللول.'
                    : 'ABBAS AUTO vous connecte au plateau le plus proche, mécanicien mobile, atelier agréé et pièces d’origine ou adaptables livrées sur 58 wilayas — avec un tarif clair dès le départ.'}
                </p>

                <div className="flex flex-wrap items-center gap-4 mt-8">
                  <button
                    type="button"
                    onClick={() => scrollToSection('app-screens')}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#E85A50] hover:bg-[#D1473D] text-white text-sm font-bold transition-colors cursor-pointer min-h-[46px]"
                  >
                    <span>{isAr ? 'استكشف الشاشات التفاعلية' : 'Explorer les écrans interactifs'}</span>
                    <JumpArrow className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => scrollToSection('design-system')}
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-white/25 text-white hover:bg-white/10 text-sm font-semibold transition-colors cursor-pointer min-h-[46px]"
                  >
                    {isAr ? 'استعراض نظام التصميم' : 'Voir le Design System'}
                  </button>
                </div>
              </div>

              {/* Right Dominant Visual Showcase */}
              <div className="lg:col-span-6 relative rounded-2xl overflow-hidden border border-white/15 min-h-[300px]">
                <ResilientImage
                  src={IMAGES.garageInspection}
                  alt={
                    isAr
                      ? 'ورشة صيانة سيارات معتمدة في الجزائر مع فني يستخدم التقرير الرقمي'
                      : 'Atelier mécanique moderne en Algérie avec inspection digitale sur tablette'
                  }
                  className="w-full h-full object-cover lg:h-full"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#15182C]/90 via-[#15182C]/20 to-transparent" />
                <div className="absolute bottom-5 inset-x-5 flex items-end justify-between gap-4">
                  <div>
                    <p className="text-xs text-[#F4A09A] font-medium">
                      {isAr ? 'فحص رقمي شفاف · 24 نقطة فحص' : 'Inspection digitale · 24 points de contrôle'}
                    </p>
                    <p className="text-base font-bold text-white mt-0.5">
                      {isAr
                        ? 'أصلي (OEM) · بديل درجة أولى · مستعمل مفحوص'
                        : 'Origine OEM · Adaptable 1er choix · Occasion'}
                    </p>
                  </div>
                  <span className="font-mono text-xs text-white/80 tabular-num shrink-0" dir="ltr">
                    DZ · 58W
                  </span>
                </div>
              </div>
            </div>

            {/* Full-Width 4-Column Case Study Overview Strip */}
            <div className="mt-12 pt-8 border-t border-white/15 grid grid-cols-2 lg:grid-cols-4 gap-6">
              <div>
                <p className="text-xs text-white/60">{isAr ? 'نطاق المنتج' : 'Périmètre produit'}</p>
                <p className="text-sm font-bold text-white mt-1">
                  {isAr ? 'تطبيق هاتف + صفحة هبوط متجاوبة' : 'App iOS/Android + Landing Web'}
                </p>
              </div>
              <div>
                <p className="text-xs text-white/60">{isAr ? 'اللغات والاتجاه' : 'Langues & Direction'}</p>
                <p className="text-sm font-bold text-white mt-1">
                  {isAr ? 'العربية (RTL أساسي) + Français' : 'Arabe RTL natif + Français LTR'}
                </p>
              </div>
              <div>
                <p className="text-xs text-white/60">{isAr ? 'وسائل الدفع المحلية' : 'Paiements locaux'}</p>
                <p className="text-sm font-bold text-white mt-1">
                  {isAr ? 'الدفع عند الاستلام · الذهبية · CIB' : 'Espèces · Edahabia · CIB'}
                </p>
              </div>
              <div>
                <p className="text-xs text-white/60">{isAr ? 'العملة والتنسيق' : 'Devise & Formats'}</p>
                <p className="text-sm font-bold text-white font-mono tabular-num mt-1" dir="ltr">
                  DZD (د.ج / DA) · +213
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Section 01: Responsive Landing Page */}
        <LandingShowcase
          lang={lang}
          onJumpToPrototype={() => scrollToSection('app-screens')}
        />

        {/* Section 02: User Flow Architecture */}
        <UserFlowSection lang={lang} />

        {/* Section 03: Interactive Home/Search & 4-Step Service Request */}
        <MobileHomeAndRequest
          lang={lang}
          onJumpToTracking={handleJumpToTracking}
        />

        {/* Section 04: Digital Inspection Report & My Garage / Tracking / History */}
        <InspectionAndGarage
          lang={lang}
          garageTab={garageTab}
          onGarageTabChange={setGarageTab}
        />

        {/* Section 05: Design System Overview */}
        <DesignSystemSection lang={lang} />
      </main>

      {/* ================= QUIET EDITORIAL FOOTER ================= */}
      <footer className="bg-[#1E223D] text-white border-t border-white/10">
        <div className="max-w-[1200px] mx-auto px-6 py-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div>
            <AbbasAutoLogo lang={lang} variant="light" compact />
            <p className="text-xs text-white/65 mt-2">
              {isAr
                ? 'حمّل تطبيق عباس أوطو.. خلّي سيارتك علينا وركّز على يومك · contact@abbasauto.dz'
                : 'Téléchargez ABBAS AUTO.. confiez-nous votre voiture · contact@abbasauto.dz'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-xs text-white/75">
            <span className="font-mono text-white/65" dir="ltr">abbasauto.dz</span>
            <span className="font-mono text-white/65" dir="ltr">@abbasauto.dz</span>
            <a href="#landing-page" className="hover:text-white transition-colors">
              {isAr ? 'صفحة الهبوط' : 'Landing'}
            </a>
            <a href="#app-screens" className="hover:text-white transition-colors">
              {isAr ? 'الطلب' : 'Demande'}
            </a>
            <a href="#inspection-garage" className="hover:text-white transition-colors">
              {isAr ? 'التقرير وكراجي' : 'Devis & Garage'}
            </a>
            <a href="#design-system" className="hover:text-white transition-colors">
              {isAr ? 'نظام التصميم' : 'Design System'}
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
