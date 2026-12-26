import React, { useState } from 'react';
import { BleDiagnosticPacket } from '../types';
import { Bug, ChevronDown, ChevronUp, Copy, Check, Trash2 } from 'lucide-react';

interface BleInspectorProps {
  packets: BleDiagnosticPacket[];
  onClear: () => void;
  defaultOpen?: boolean;
}

export const BleInspector: React.FC<BleInspectorProps> = ({
  packets,
  onClear,
  defaultOpen = false
}) => {
  const [isOpen, setIsOpen] = useState(defaultOpen);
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
    <div className="bg-surface border border-border rounded-xl overflow-hidden">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        className="w-full min-h-[48px] px-4 py-3 flex items-center justify-between text-sm font-semibold text-text-primary hover:bg-bg-app transition-colors"
      >
        <span className="flex items-center gap-2">
          <Bug className="w-4 h-4 text-brand dark:text-text-primary" strokeWidth={2} />
          Inspetor de Pacotes BLE ao vivo
          <span className="px-2 py-0.5 rounded-full bg-brand-tint text-xs font-mono text-brand dark:text-text-primary">
            {packets.length}
          </span>
        </span>
        {isOpen ? (
          <ChevronUp className="w-4 h-4 text-text-muted" strokeWidth={2} />
        ) : (
          <ChevronDown className="w-4 h-4 text-text-muted" strokeWidth={2} />
        )}
      </button>

      {isOpen && (
        <div className="px-4 pb-4 pt-3 border-t border-border space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <p className="text-xs text-text-secondary">
              Suba na balança durante o Broadcast para ver o <code className="text-text-primary font-semibold">Company ID</code> e os bytes brutos.
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopyLogs}
                disabled={packets.length === 0}
                className="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl bg-bg-app hover:bg-border/40 disabled:opacity-40 text-text-primary border border-border transition-colors"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-success" strokeWidth={2} /> : <Copy className="w-3.5 h-3.5" strokeWidth={2} />}
                {copied ? 'Copiado' : 'Copiar logs'}
              </button>
              <button
                type="button"
                onClick={onClear}
                disabled={packets.length === 0}
                className="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl bg-bg-app hover:bg-border/40 disabled:opacity-40 text-text-secondary border border-border transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" strokeWidth={2} /> Limpar
              </button>
            </div>
          </div>

          {packets.length === 0 ? (
            <div className="p-3 rounded-xl bg-bg-app border border-border text-xs text-text-muted text-center">
              Nenhum pacote BLE recebido ainda. Inicie <strong>Parear outra balança</strong> e suba na balança.
            </div>
          ) : (
            <div className="max-h-56 overflow-y-auto space-y-2 pr-1">
              {packets.map((pkt) => (
                <div
                  key={pkt.id}
                  className={`p-3 rounded-xl border text-xs font-mono ${
                    pkt.decodedWeightKg
                      ? 'bg-brand-tint/40 border-brand text-text-primary'
                      : 'bg-bg-app border-border text-text-secondary'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap mb-1">
                    <span className="font-sans font-semibold text-text-primary truncate max-w-[180px]">
                      {pkt.deviceName}
                    </span>
                    <div className="flex items-center gap-2 text-xs">
                      {pkt.companyIdHex && (
                        <span className="px-1.5 py-0.5 rounded bg-surface text-text-primary border border-border">
                          ID {pkt.companyIdHex}
                        </span>
                      )}
                      {pkt.serviceUuid && (
                        <span className="px-1.5 py-0.5 rounded bg-surface text-brand dark:text-text-primary border border-border">
                          SVC {pkt.serviceUuid}
                        </span>
                      )}
                      {typeof pkt.rssi === 'number' && (
                        <span className="text-text-muted">{pkt.rssi} dBm</span>
                      )}
                      <span className="text-text-muted">{pkt.timestamp}</span>
                    </div>
                  </div>
                  <div className="break-all text-text-muted text-xs">{pkt.rawHex || '(vazio)'}</div>
                  {pkt.decodedWeightKg && (
                    <div className="mt-1 text-xs font-sans font-semibold text-success">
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
