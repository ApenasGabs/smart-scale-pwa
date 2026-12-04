import React, { useState } from 'react';
import { BleDiagnosticPacket } from '../types';
import { Bug, ChevronDown, ChevronUp, Copy, Check, Trash2 } from 'lucide-react';

interface BleInspectorProps {
  packets: BleDiagnosticPacket[];
  onClear: () => void;
}

export const BleInspector: React.FC<BleInspectorProps> = ({ packets, onClear }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleCopyLogs = async () => {
    if (packets.length === 0) return;
    const text = packets
      .map((p) => {
        const idTag = p.companyIdHex
          ? `company=${p.companyIdHex}`
          : p.serviceUuid
            ? `service=${p.serviceUuid}`
            : 'raw';
        const rssiTag = typeof p.rssi === 'number' ? ` rssi=${p.rssi}dBm` : '';
        const decodedTag = p.decodedWeightKg ? ` -> ${p.decodedWeightKg}kg (${p.matchedProtocol})` : '';
        return `[${p.timestamp}] ${p.deviceName} (${idTag}${rssiTag}) hex="${p.rawHex}"${decodedTag}`;
      })
      .join('\n');

    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback silencioso se clipboard não estiver disponível
    }
  };

  return (
    <div className="bg-slate-900/80 border border-slate-800 rounded-2xl overflow-hidden">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        className="w-full px-4 py-3 flex items-center justify-between text-xs font-semibold text-slate-300 hover:bg-slate-800/50 transition-colors"
      >
        <span className="flex items-center gap-2">
          <Bug className="w-4 h-4 text-brand-400" />
          Inspetor de Pacotes BLE ao vivo
          <span className="px-2 py-0.5 rounded-full bg-slate-800 text-[10px] font-mono text-slate-400 border border-slate-700">
            {packets.length}
          </span>
        </span>
        {isOpen ? (
          <ChevronUp className="w-4 h-4 text-slate-400" />
        ) : (
          <ChevronDown className="w-4 h-4 text-slate-400" />
        )}
      </button>

      {isOpen && (
        <div className="px-4 pb-4 pt-1 border-t border-slate-800/80 space-y-2.5">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <p className="text-[11px] text-slate-400">
              Suba na balança durante o Broadcast para ver o <code className="text-slate-200">Company ID</code> e os bytes brutos.
            </p>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleCopyLogs}
                disabled={packets.length === 0}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 border border-slate-700 transition-colors"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Copiado' : 'Copiar logs'}
              </button>
              <button
                type="button"
                onClick={onClear}
                disabled={packets.length === 0}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-300 border border-slate-700 transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" /> Limpar
              </button>
            </div>
          </div>

          {packets.length === 0 ? (
            <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800 text-[11px] text-slate-400 text-center">
              Nenhum pacote BLE recebido ainda. Inicie <strong>Escutar Broadcast (OKOK)</strong> e suba na balança.
            </div>
          ) : (
            <div className="max-h-56 overflow-y-auto space-y-1.5 pr-1">
              {packets.map((pkt) => (
                <div
                  key={pkt.id}
                  className={`p-2.5 rounded-xl border text-[11px] font-mono ${
                    pkt.decodedWeightKg
                      ? 'bg-emerald-950/40 border-emerald-500/30 text-emerald-100'
                      : 'bg-slate-950/70 border-slate-800 text-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap mb-1">
                    <span className="font-sans font-semibold text-white truncate max-w-[180px]">
                      {pkt.deviceName}
                    </span>
                    <div className="flex items-center gap-1.5 text-[10px]">
                      {pkt.companyIdHex && (
                        <span className="px-1.5 py-0.5 rounded bg-slate-800 text-amber-300 border border-slate-700">
                          ID {pkt.companyIdHex}
                        </span>
                      )}
                      {pkt.serviceUuid && (
                        <span className="px-1.5 py-0.5 rounded bg-slate-800 text-sky-300 border border-slate-700">
                          SVC {pkt.serviceUuid}
                        </span>
                      )}
                      {typeof pkt.rssi === 'number' && (
                        <span className="text-slate-400">{pkt.rssi} dBm</span>
                      )}
                      <span className="text-slate-500">{pkt.timestamp}</span>
                    </div>
                  </div>
                  <div className="break-all text-slate-400 text-[10px]">{pkt.rawHex || '(vazio)'}</div>
                  {pkt.decodedWeightKg && (
                    <div className="mt-1 text-[10px] font-sans font-semibold text-emerald-400">
                      ✓ Peso reconhecido: {pkt.decodedWeightKg.toFixed(1)} kg ({pkt.matchedProtocol})
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
