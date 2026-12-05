import React, { useId, useState } from 'react';
import { Gender, WeightUnit } from '../types';
import { formatWeight } from '../services/units';
import {
  BodyCompositionComponent,
  BodyCompositionComponentId,
  getMetricMarkerPct,
  METRIC_BADGE_CLASSES
} from '../services/measurementAnalysis';
import { Droplets, Flame, ShieldCheck, Sparkles } from 'lucide-react';

interface BodyCompositionSilhouetteCardProps {
  totalWeightKg: number;
  componentsSumKg: number;
  components: BodyCompositionComponent[];
  gender: Gender;
  weightUnit?: WeightUnit;
}

const COMPONENT_THEME: Record<
  BodyCompositionComponentId,
  {
    fillHex: string;
    barClass: string;
    dotClass: string;
    ringClass: string;
    icon: React.ReactNode;
  }
> = {
  water: {
    fillHex: '#38bdf8',
    barClass: 'bg-sky-400',
    dotClass: 'bg-sky-400 border-sky-200',
    ringClass: 'border-sky-400/70 bg-sky-500/10',
    icon: <Droplets className="w-3.5 h-3.5 text-sky-400" />
  },
  fat: {
    fillHex: '#f59e0b',
    barClass: 'bg-amber-500',
    dotClass: 'bg-amber-400 border-amber-200',
    ringClass: 'border-amber-400/70 bg-amber-500/10',
    icon: <Flame className="w-3.5 h-3.5 text-amber-400" />
  },
  protein: {
    fillHex: '#818cf8',
    barClass: 'bg-indigo-400',
    dotClass: 'bg-indigo-400 border-indigo-200',
    ringClass: 'border-indigo-400/70 bg-indigo-500/10',
    icon: <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
  },
  bone: {
    fillHex: '#cbd5e1',
    barClass: 'bg-slate-300',
    dotClass: 'bg-slate-200 border-white',
    ringClass: 'border-slate-300/70 bg-slate-400/10',
    icon: <ShieldCheck className="w-3.5 h-3.5 text-slate-300" />
  }
};

const SILHOUETTE_PATHS: Record<Gender, string> = {
  male: 'M 70 12 C 79 12 86 19 86 29 C 86 38 82 44 77 48 L 78 56 L 103 62 C 110 64 114 70 116 80 L 121 138 C 122 146 118 152 113 152 C 109 152 106 146 105 138 L 101 92 L 97 86 L 95 118 L 96 146 L 94 188 L 92 228 L 90 258 L 93 268 L 81 268 L 80 258 L 79 216 L 74 162 L 70 156 L 66 162 L 61 216 L 60 258 L 59 268 L 47 268 L 50 258 L 48 228 L 46 188 L 44 146 L 45 118 L 43 86 L 39 92 L 35 138 C 34 146 31 152 27 152 C 22 152 18 146 19 138 L 24 80 C 26 70 30 64 37 62 L 62 56 L 63 48 C 58 44 54 38 54 29 C 54 19 61 12 70 12 Z',
  female: 'M 70 12 C 79 12 85 19 85 29 C 85 38 81 44 76 48 L 77 56 L 99 63 C 106 65 110 71 112 81 L 118 138 C 119 145 115 151 111 151 C 107 151 104 145 103 138 L 99 92 L 95 87 L 91 116 C 90 124 98 136 99 148 L 95 188 L 91 228 L 89 258 L 92 268 L 80 268 L 80 258 L 79 216 L 74 162 L 70 156 L 66 162 L 61 216 L 60 258 L 60 268 L 48 268 L 51 258 L 49 228 L 45 188 L 41 148 C 42 136 50 124 49 116 L 45 87 L 41 92 L 37 138 C 36 145 33 151 29 151 C 25 151 21 145 22 138 L 28 81 C 30 71 34 65 41 63 L 63 56 L 64 48 C 59 44 55 38 55 29 C 55 19 61 12 70 12 Z'
};

const SILHOUETTE_TOP = 12;
const SILHOUETTE_BOTTOM = 268;
const SILHOUETTE_HEIGHT = SILHOUETTE_BOTTOM - SILHOUETTE_TOP;

export const BodyCompositionSilhouetteCard: React.FC<BodyCompositionSilhouetteCardProps> = ({
  totalWeightKg,
  componentsSumKg,
  components,
  gender,
  weightUnit = 'kg'
}) => {
  const clipId = useId();
  const [activeId, setActiveId] = useState<BodyCompositionComponentId | null>(null);

  const byId = Object.fromEntries(components.map((c) => [c.id, c])) as Record<
    BodyCompositionComponentId,
    BodyCompositionComponent
  >;

  // Stack bottom-to-top inside the silhouette: Osso -> Proteína -> Gordura -> Água
  const stackOrder: BodyCompositionComponentId[] = ['bone', 'protein', 'fat', 'water'];
  let currentY = SILHOUETTE_BOTTOM;
  const svgBands = stackOrder.map((id, index) => {
    const item = byId[id];
    const bandHeight =
      index === stackOrder.length - 1
        ? Math.max(0, currentY - SILHOUETTE_TOP)
        : (item.silhouetteSharePct / 100) * SILHOUETTE_HEIGHT;
    const bandY = currentY - bandHeight;
    currentY = bandY;

    return {
      item,
      y: bandY,
      height: bandHeight
    };
  });

  const silhouettePath = SILHOUETTE_PATHS[gender];

  return (
    <section
      aria-label="Composição corporal em silhueta e faixas padrão"
      className="p-4 sm:p-5 bg-slate-800/70 border border-slate-700/70 rounded-3xl space-y-4 shadow-md"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-extrabold text-white">Composição Corporal</h3>
          <p className="text-[11px] text-slate-400">
            Decomposição proporcional do peso total em 4 componentes
          </p>
        </div>

        <div className="px-2.5 py-1 rounded-xl bg-slate-900/80 border border-slate-700/70 text-[11px] font-mono text-slate-200">
          Peso ({formatWeight(totalWeightKg, weightUnit)}) ≈{' '}
          <span className="text-brand-300 font-bold">{formatWeight(componentsSumKg, weightUnit)}</span>
        </div>
      </div>

      {/* Equation summary chips */}
      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
        {components.map((comp, idx) => (
          <React.Fragment key={comp.id}>
            <button
              type="button"
              onClick={() => setActiveId((prev) => (prev === comp.id ? null : comp.id))}
              className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-lg border transition-colors ${
                activeId === comp.id
                  ? COMPONENT_THEME[comp.id].ringClass
                  : 'bg-slate-900/70 border-slate-700/70 hover:border-slate-600'
              }`}
            >
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: COMPONENT_THEME[comp.id].fillHex }}
              />
              <span className="text-slate-300 font-medium">{comp.label}</span>
              <strong className="font-mono text-white">{formatWeight(comp.kg, weightUnit)}</strong>
            </button>
            {idx < components.length - 1 && (
              <span className="text-slate-500 font-bold" aria-hidden="true">
                +
              </span>
            )}
          </React.Fragment>
        ))}
      </div>

      {/* Silhouette + 4 Standard-Range Bars */}
      <div className="grid grid-cols-1 md:grid-cols-[200px_1fr] gap-5 items-center">
        {/* SVG Human Silhouette */}
        <div className="flex flex-col items-center justify-center p-4 rounded-2xl bg-slate-900/80 border border-slate-700/60">
          <svg
            viewBox="0 0 140 280"
            role="img"
            aria-label={`Silhueta humana preenchida por Água (${byId.water.percentage.toFixed(1)}%), Gordura (${byId.fat.percentage.toFixed(1)}%), Proteína (${byId.protein.percentage.toFixed(1)}%) e Osso (${byId.bone.percentage.toFixed(1)}%)`}
            className="w-32 sm:w-36 h-auto select-none"
          >
            <defs>
              <clipPath id={clipId}>
                <path d={silhouettePath} />
              </clipPath>
            </defs>

            {/* Base background inside silhouette */}
            <path d={silhouettePath} fill="#0f172a" />

            {/* Proportional stacked composition layers */}
            <g clipPath={`url(#${clipId})`}>
              {svgBands.map(({ item, y, height }) => {
                const isDimmed = activeId !== null && activeId !== item.id;
                return (
                  <g
                    key={item.id}
                    onMouseEnter={() => setActiveId(item.id)}
                    onMouseLeave={() => setActiveId(null)}
                    onClick={() => setActiveId((prev) => (prev === item.id ? null : item.id))}
                    className="cursor-pointer"
                  >
                    <title>
                      {item.label}: {formatWeight(item.kg, weightUnit)} ({item.percentage.toFixed(1)}%)
                    </title>
                    <rect
                      x="0"
                      y={y}
                      width="140"
                      height={Math.max(0.5, height)}
                      fill={COMPONENT_THEME[item.id].fillHex}
                      fillOpacity={isDimmed ? 0.45 : 0.92}
                      className="transition-all duration-300"
                    />
                    <line
                      x1="0"
                      y1={y}
                      x2="140"
                      y2={y}
                      stroke="#0f172a"
                      strokeOpacity="0.6"
                      strokeWidth="1"
                    />
                  </g>
                );
              })}
            </g>

            {/* Silhouette contour outline */}
            <path
              d={silhouettePath}
              fill="none"
              stroke="#64748b"
              strokeWidth="2"
              strokeLinejoin="round"
            />
          </svg>

          <div className="mt-2.5 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[10px] text-slate-300">
            {components.map((comp) => (
              <span key={comp.id} className="inline-flex items-center gap-1">
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: COMPONENT_THEME[comp.id].fillHex }}
                />
                {comp.label} {comp.percentage.toFixed(1)}%
              </span>
            ))}
          </div>
        </div>

        {/* 4 Individual Horizontal Bars with Dashed Standard Range */}
        <div className="space-y-3">
          {components.map((comp) => {
            const theme = COMPONENT_THEME[comp.id];
            const markerPct = getMetricMarkerPct(
              comp.percentage,
              comp.scaleMinPct,
              comp.scaleMaxPct
            );
            const bandStartPct = getMetricMarkerPct(
              comp.standardMinPct,
              comp.scaleMinPct,
              comp.scaleMaxPct
            );
            const bandEndPct = getMetricMarkerPct(
              comp.standardMaxPct,
              comp.scaleMinPct,
              comp.scaleMaxPct
            );
            const isHighlighted = activeId === comp.id;

            return (
              <div
                key={comp.id}
                onMouseEnter={() => setActiveId(comp.id)}
                onMouseLeave={() => setActiveId(null)}
                className={`p-3 rounded-2xl border transition-colors space-y-2 ${
                  isHighlighted
                    ? theme.ringClass
                    : 'bg-slate-900/70 border-slate-700/60 hover:border-slate-600'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="p-1.5 rounded-lg bg-slate-800 border border-slate-700/70 shrink-0">
                      {theme.icon}
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-100">{comp.label}</div>
                      <div className="text-[10px] text-slate-400">
                        Faixa padrão: {comp.standardMinPct}% – {comp.standardMaxPct}%
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <div className="text-right font-mono">
                      <span className="text-xs font-extrabold text-white">
                        {formatWeight(comp.kg, weightUnit)}
                      </span>
                      <span className="text-[11px] text-slate-400 ml-1.5">
                        ({comp.percentage.toFixed(1)}%)
                      </span>
                    </div>
                    <span
                      className={`px-2 py-0.5 text-[10px] font-bold rounded-md border ${
                        METRIC_BADGE_CLASSES[comp.tone]
                      }`}
                    >
                      {comp.statusLabel}
                    </span>
                  </div>
                </div>

                {/* Horizontal Bar with Dashed Standard Range Marker */}
                <div
                  className="relative h-3 w-full rounded-full bg-slate-950 border border-slate-700/70 overflow-visible"
                  aria-label={`${comp.label}: ${comp.percentage.toFixed(1)}%, faixa padrão ${comp.standardMinPct}% a ${comp.standardMaxPct}%`}
                >
                  {/* Fill up to current value */}
                  <div
                    style={{ width: `${markerPct}%` }}
                    className={`h-full rounded-full transition-all duration-300 opacity-85 ${theme.barClass}`}
                  />

                  {/* Dashed Standard Range Overlay */}
                  <div
                    data-testid={`standard-range-${comp.id}`}
                    style={{
                      left: `${bandStartPct}%`,
                      width: `${Math.max(6, bandEndPct - bandStartPct)}%`
                    }}
                    title={`Faixa padrão: ${comp.standardMinPct}% – ${comp.standardMaxPct}%`}
                    className="absolute -top-0.5 -bottom-0.5 bg-emerald-400/15 border-x-2 border-dashed border-emerald-300/90 pointer-events-none"
                  />

                  {/* Current value dot */}
                  <div
                    style={{ left: `${markerPct}%` }}
                    className={`absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full border-2 shadow pointer-events-none ${theme.dotClass}`}
                  />
                </div>

                <div className="flex items-center justify-between text-[10px] text-slate-400 font-mono">
                  <span>{comp.scaleMinPct}%</span>
                  <span className="text-emerald-300/90 font-sans font-medium">
                    Padrão: {comp.standardMinPct}%–{comp.standardMaxPct}%
                  </span>
                  <span>{comp.scaleMaxPct}%</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
