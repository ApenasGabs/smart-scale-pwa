import React, { useEffect, useState } from 'react';
import { BodyTypeAssessment, BodyTypeId } from '../types';
import { BodyTypeMatrixCell } from '../services/measurementAnalysis';
import { CheckCircle2, Info, RotateCcw } from 'lucide-react';

interface BodyTypeMatrixCardProps {
  detected: BodyTypeAssessment;
  bmiValue: number;
  fatPercentage: number;
  minHealthyFat: number;
  maxHealthyFat: number;
  matrixCells: BodyTypeMatrixCell[];
}

const FAT_ROW_META: { id: 'high' | 'normal' | 'low'; label: string; rangeHint: string }[] = [
  { id: 'high', label: 'Gordura Alta', rangeHint: 'Acima' },
  { id: 'normal', label: 'Gordura Normal', rangeHint: 'Padrão' },
  { id: 'low', label: 'Gordura Baixa', rangeHint: 'Abaixo' }
];

const BMI_COLUMNS: { id: 'low' | 'normal' | 'high'; label: string; range: string }[] = [
  { id: 'low', label: 'IMC Baixo', range: '< 18.5' },
  { id: 'normal', label: 'IMC Normal', range: '18.5–24.9' },
  { id: 'high', label: 'IMC Alto', range: '≥ 25' }
];

export const BodyTypeMatrixCard: React.FC<BodyTypeMatrixCardProps> = ({
  detected,
  bmiValue,
  fatPercentage,
  minHealthyFat,
  maxHealthyFat,
  matrixCells
}) => {
  const [selectedId, setSelectedId] = useState<BodyTypeId>(detected.id);

  useEffect(() => {
    setSelectedId(detected.id);
  }, [detected.id]);

  const activeCell =
    matrixCells.find((cell) => cell.id === selectedId) ??
    matrixCells.find((cell) => cell.id === detected.id) ??
    matrixCells[0];

  const isInspectingOther = activeCell.id !== detected.id;

  const getCells = (fatRow: 'high' | 'normal' | 'low', bmiCol: 'low' | 'normal' | 'high') =>
    matrixCells.filter((cell) => cell.fatRow === fatRow && cell.bmiCol === bmiCol);

  const renderCellButton = (cell: BodyTypeMatrixCell) => {
    const isDetected = cell.id === detected.id;
    const isSelected = cell.id === activeCell.id;

    return (
      <button
        key={cell.id}
        type="button"
        onClick={() => setSelectedId(cell.id)}
        aria-pressed={isSelected}
        data-body-type={cell.id}
        className={`w-full h-full min-h-[48px] px-1.5 py-2 rounded-xl border text-center flex flex-col items-center justify-center gap-1 transition-all ${
          isDetected
            ? 'bg-brand-500/20 border-brand-400 text-white shadow-md shadow-brand-500/15 ring-1 ring-brand-400/60'
            : isSelected
              ? 'bg-slate-700/80 border-slate-400 text-white'
              : 'bg-slate-900/75 border-slate-700/60 text-slate-300 hover:bg-slate-800 hover:border-slate-500'
        }`}
      >
        <span className="text-[11px] sm:text-xs font-bold leading-tight break-words">
          {cell.assessment.label}
        </span>
        {isDetected && (
          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[9px] font-extrabold uppercase tracking-wide bg-brand-500 text-slate-950">
            <CheckCircle2 className="w-2.5 h-2.5" /> Atual
          </span>
        )}
      </button>
    );
  };

  return (
    <section
      aria-label="Matriz de Tipo de Corpo IMC por percentual de gordura"
      className="p-4 sm:p-5 bg-slate-800/70 border border-slate-700/70 rounded-3xl space-y-4 shadow-md"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-extrabold text-white">Matriz de Tipo de Corpo</h3>
          <p className="text-[11px] text-slate-400">
            Cruzamento IMC (<strong className="text-slate-200">{bmiValue.toFixed(1)}</strong>) × %
            Gordura (<strong className="text-slate-200">{fatPercentage.toFixed(1)}%</strong>) •
            Toque em um biotipo para explorar
          </p>
        </div>

        <span className="px-2.5 py-1 text-xs font-bold rounded-full bg-brand-500/15 text-brand-300 border border-brand-500/30">
          {detected.label}
        </span>
      </div>

      {/* Column Headers (IMC) */}
      <div className="space-y-2">
        <div className="sm:pl-[104px] grid grid-cols-3 gap-1.5 text-center">
          {BMI_COLUMNS.map((col) => (
            <div
              key={col.id}
              className="py-1 px-1.5 rounded-lg bg-slate-900/70 border border-slate-700/50"
            >
              <div className="text-[10px] sm:text-[11px] font-bold text-slate-200">
                {col.label}
              </div>
              <div className="text-[9px] sm:text-[10px] text-slate-400 font-mono">{col.range}</div>
            </div>
          ))}
        </div>

        {/* 3 Rows: Gordura Alta / Normal / Baixa */}
        <div className="space-y-2">
          {FAT_ROW_META.map((row) => {
            const rowRangeText =
              row.id === 'high'
                ? `> ${maxHealthyFat}%`
                : row.id === 'normal'
                  ? `${minHealthyFat}–${maxHealthyFat}%`
                  : `< ${minHealthyFat}%`;

            return (
              <div key={row.id} className="space-y-1 sm:space-y-0 sm:flex sm:items-stretch sm:gap-2">
                {/* Mobile Row Label */}
                <div className="flex items-center justify-between px-1 sm:hidden">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-300">
                    {row.label}
                  </span>
                  <span className="text-[10px] font-mono text-slate-400">{rowRangeText}</span>
                </div>

                {/* Tablet/Desktop Y-Axis Cell */}
                <div className="hidden sm:flex w-24 shrink-0 flex-col justify-center items-center text-center px-1.5 py-2 rounded-xl bg-slate-900/70 border border-slate-700/50">
                  <span className="text-[10px] font-bold text-slate-200 leading-tight">
                    {row.label}
                  </span>
                  <span className="text-[9px] font-mono text-slate-400 mt-0.5">
                    {rowRangeText}
                  </span>
                </div>

                {/* 3 IMC Columns */}
                <div className="flex-1 grid grid-cols-3 gap-1.5">
                  {BMI_COLUMNS.map((col) => {
                    const cells = getCells(row.id, col.id);
                    if (cells.length === 1) {
                      return <div key={col.id}>{renderCellButton(cells[0])}</div>;
                    }
                    return (
                      <div
                        key={col.id}
                        className="grid grid-cols-1 sm:grid-cols-2 gap-1.5"
                      >
                        {cells.map(renderCellButton)}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Bottom Explanatory Card */}
      <div
        data-testid="body-type-explanation-card"
        className="p-4 rounded-2xl bg-slate-900/85 border border-slate-700/70 space-y-2"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Info className="w-4 h-4 text-brand-400 shrink-0" />
            <span className="text-sm font-extrabold text-white">{activeCell.assessment.label}</span>
          </div>

          <div className="flex items-center gap-2">
            <span
              className={`px-2 py-0.5 text-[10px] font-bold rounded-full border ${
                isInspectingOther
                  ? 'bg-slate-800 text-slate-300 border-slate-600'
                  : 'bg-brand-500/15 text-brand-300 border-brand-500/30'
              }`}
            >
              {isInspectingOther ? 'Biotipo consultado' : 'Seu biotipo atual'}
            </span>

            {isInspectingOther && (
              <button
                type="button"
                onClick={() => setSelectedId(detected.id)}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-brand-400 hover:text-brand-300"
              >
                <RotateCcw className="w-3 h-3" /> Voltar ao meu
              </button>
            )}
          </div>
        </div>

        <p className="text-xs text-slate-200 leading-relaxed">
          {activeCell.assessment.description}
        </p>

        <div className="pt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-400">
          <span>
            Seu IMC: <strong className="text-slate-200 font-mono">{bmiValue.toFixed(1)}</strong>{' '}
            (normal: 18.5–24.9)
          </span>
          <span>
            Sua Gordura:{' '}
            <strong className="text-slate-200 font-mono">{fatPercentage.toFixed(1)}%</strong>{' '}
            (saudável: {minHealthyFat}%–{maxHealthyFat}%)
          </span>
        </div>
      </div>
    </section>
  );
};
