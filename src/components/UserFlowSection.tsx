import { useState } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { FLOW_NODES, type Lang } from '../data/abbasAutoData';

interface UserFlowSectionProps {
  lang: Lang;
}

export function UserFlowSection({ lang }: UserFlowSectionProps) {
  const [activeJourney, setActiveJourney] = useState<'breakdown' | 'maintenance'>('breakdown');
  const journeyNodes = FLOW_NODES.filter((n) => n.journey === activeJourney);
  const [selectedNodeId, setSelectedNodeId] = useState<string>('f-sos');

  const selectedNode =
    journeyNodes.find((n) => n.id === selectedNodeId) || journeyNodes[0];

  const isAr = lang === 'ar';
  const StepArrow = isAr ? ArrowLeft : ArrowRight;

  const handleJourneySwitch = (journey: 'breakdown' | 'maintenance') => {
    setActiveJourney(journey);
    const first = FLOW_NODES.find((n) => n.journey === journey);
    if (first) setSelectedNodeId(first.id);
  };

  return (
    <section id="user-flows" className="py-20 bg-[#1E223D] text-white">
      <div className="max-w-[1200px] mx-auto px-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
          <div className="max-w-2xl">
            <p className="text-xs font-medium text-[#F4A09A] mb-2">
              {isAr ? '02. هندسة تجربة المستخدم · مخطط التدفق' : '02. Architecture UX · Diagramme de Flux'}
            </p>
            <h2 className="text-2xl md:text-3xl font-bold tracking-tight">
              {isAr
                ? 'مساران متكاملان: الاستجابة العاجلة للعطل والصيانة الدورية الشفافة'
                : 'Deux parcours complémentaires : dépannage d’urgence et entretien programmé'}
            </h2>
            <p className="text-sm md:text-base text-white/75 mt-2 leading-relaxed">
              {isAr
                ? 'اضغط على أي خطوة في المخطط لاستعراض قرار التصميم، المشكلة المحلية التي يعالجها، وتوطين التجربة للسائق الجزائري.'
                : 'Cliquez sur n’importe quelle étape du diagramme pour consulter la décision UX et l’adaptation au marché algérien.'}
            </p>
          </div>

          <div
            role="tablist"
            className="inline-flex items-center gap-1 p-1 bg-white/10 rounded-xl self-start md:self-auto shrink-0"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeJourney === 'breakdown'}
              onClick={() => handleJourneySwitch('breakdown')}
              className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeJourney === 'breakdown'
                  ? 'bg-[#E85A50] text-white'
                  : 'text-white/75 hover:text-white'
              }`}
            >
              {isAr ? 'مسار العطل والسطحة' : 'Parcours Dépannage'}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeJourney === 'maintenance'}
              onClick={() => handleJourneySwitch('maintenance')}
              className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeJourney === 'maintenance'
                  ? 'bg-[#E85A50] text-white'
                  : 'text-white/75 hover:text-white'
              }`}
            >
              {isAr ? 'مسار الصيانة والتقرير' : 'Parcours Entretien'}
            </button>
          </div>
        </div>

        {/* Interactive 4-Node Flow Diagram */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 relative">
          {journeyNodes.map((node, index) => {
            const isSelected = selectedNode.id === node.id;
            return (
              <div key={node.id} className="relative flex items-stretch">
                <button
                  type="button"
                  onClick={() => setSelectedNodeId(node.id)}
                  className={`w-full text-start rounded-xl p-5 border transition-all cursor-pointer flex flex-col justify-between ${
                    isSelected
                      ? 'bg-[#192A57] border-[#E85A50] shadow-[0_12px_30px_-14px_rgba(232,90,80,0.45)]'
                      : 'bg-white/[0.04] border-white/12 hover:bg-white/[0.08]'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <span
                        className={`font-mono text-xs font-semibold tabular-num ${
                          isSelected ? 'text-[#E85A50]' : 'text-white/50'
                        }`}
                      >
                        {node.step}
                      </span>
                      {index < journeyNodes.length - 1 && (
                        <StepArrow
                          className="w-4 h-4 text-white/35 hidden md:block"
                          aria-hidden="true"
                        />
                      )}
                    </div>
                    <h3 className="text-base font-bold text-white">{node.title[lang]}</h3>
                    <p className="text-xs text-white/75 mt-2 leading-relaxed">
                      {node.summary[lang]}
                    </p>
                  </div>
                  <div className="mt-4 pt-3 border-t border-white/10 text-[11px] font-medium text-[#F4A09A]">
                    {isSelected
                      ? isAr
                        ? 'معروض أدناه'
                        : 'Sélectionné'
                      : isAr
                        ? 'عرض قرار التصميم'
                        : 'Voir la note UX'}
                  </div>
                </button>
              </div>
            );
          })}
        </div>

        {/* UX Rationale Detail Panel */}
        <div className="mt-6 rounded-2xl bg-[#192A57] border border-white/15 p-6 md:p-8 grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
          <div className="md:col-span-4">
            <p className="font-mono text-xs text-[#F4A09A] tabular-num">
              {isAr ? `الخطوة ${selectedNode.step}` : `Étape ${selectedNode.step}`}
            </p>
            <h3 className="text-xl font-bold text-white mt-1">{selectedNode.title[lang]}</h3>
            <p className="text-sm text-white/75 mt-2 leading-relaxed">
              {selectedNode.summary[lang]}
            </p>
          </div>
          <div className="md:col-span-4 md:border-s md:border-white/15 md:ps-6">
            <p className="text-xs font-semibold text-white/60 mb-1.5">
              {isAr ? 'نقطة الألم المعالجة' : 'Point de friction résolu'}
            </p>
            <p className="text-sm text-white/90 leading-relaxed">
              {selectedNode.painSolved[lang]}
            </p>
          </div>
          <div className="md:col-span-4 md:border-s md:border-white/15 md:ps-6">
            <p className="text-xs font-semibold text-[#F4A09A] mb-1.5">
              {isAr ? 'التوطين للسوق الجزائري' : 'Adaptation marché algérien'}
            </p>
            <p className="text-sm text-white/90 leading-relaxed">
              {selectedNode.algeriaDetail[lang]}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
