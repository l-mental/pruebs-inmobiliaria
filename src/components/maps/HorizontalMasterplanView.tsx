import React from 'react';
import { LotStatus } from '../../types';

export interface HorizontalPlanLot {
  id: string;
  lotNumber: string;
  blockName: string;
  surface: number;
  priceLabel: string;
  status: LotStatus;
  latitude?: number;
  longitude?: number;
  buyerName?: string;
}

export interface HorizontalPlanBlock {
  blockName: string;
  latitude?: number;
  longitude?: number;
  lots: HorizontalPlanLot[];
}

interface HorizontalMasterplanViewProps {
  urbanizationName: string;
  mainAvenueName?: string;
  blocks: HorizontalPlanBlock[];
  selectedLotId?: string;
  selectedBlockName?: string;
  onSelectLot: (lot: HorizontalPlanLot) => void;
  columnsPerRow?: number;
  zoom?: number;
  compact?: boolean;
}

const getParcelTone = (status: LotStatus, isSelected: boolean) => {
  const ring = isSelected
    ? 'ring-2 ring-slate-950 ring-offset-1 shadow-md z-10'
    : 'hover:brightness-95';
  switch (status) {
    case 'Disponible':
      return `bg-[#f6ead6] hover:bg-[#efe0c4] border-[#b79b73] text-slate-900 ${ring}`;
    case 'Reservado':
      return `bg-amber-200 hover:bg-amber-300/80 border-amber-600 text-amber-950 ${ring}`;
    case 'En Moratoria':
      return `bg-rose-200 hover:bg-rose-300/80 border-rose-600 text-rose-950 ${ring}`;
    case 'Vendido':
    default:
      return `bg-slate-200 hover:bg-slate-300 border-slate-500 text-slate-700 ${ring}`;
  }
};

const getStatusDot = (status: LotStatus) => {
  switch (status) {
    case 'Disponible':
      return 'bg-emerald-600';
    case 'Reservado':
      return 'bg-amber-500';
    case 'En Moratoria':
      return 'bg-rose-600';
    case 'Vendido':
    default:
      return 'bg-slate-500';
  }
};

export const HorizontalMasterplanView: React.FC<HorizontalMasterplanViewProps> = ({
  urbanizationName,
  mainAvenueName,
  blocks,
  selectedLotId,
  selectedBlockName,
  onSelectLot,
  columnsPerRow = 3,
  zoom = 1,
  compact = false,
}) => {
  // Chunk blocks into horizontal rows separated by avenues/streets
  const blockRows: HorizontalPlanBlock[][] = [];
  const safeCols = Math.max(1, Math.min(4, columnsPerRow));
  for (let i = 0; i < blocks.length; i += safeCols) {
    blockRows.push(blocks.slice(i, i + safeCols));
  }

  return (
    <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto p-3 sm:p-5">
      <div
        style={{ transform: `scale(${zoom})`, transformOrigin: 'top left' }}
        className={`transition-transform duration-200 ${compact ? 'min-w-[540px]' : 'min-w-[740px]'} space-y-4`}
      >
        {/* Landscaped Horizontal Masterplan Frame (inspired by architectural subdivision plans) */}
        <div className="bg-[#f3f6ef] border-2 border-[#c8d4be] rounded-2xl p-3 sm:p-4 space-y-3">
          {/* Top Perimeter Avenue */}
          <div className="bg-white border border-slate-300 rounded-xl px-4 py-1.5 flex items-center justify-between text-[10px] sm:text-[11px] font-black text-slate-600 tracking-wider uppercase shadow-2xs">
            <span>{mainAvenueName || `Av. Principal — ${urbanizationName}`}</span>
            <span className="text-emerald-800 font-bold">Orientación Horizontal &bull; Manzanero Catastral</span>
          </div>

          {/* Horizontal Rows of Blocks separated by Internal Streets */}
          {blockRows.map((rowBlocks, rIdx) => (
            <React.Fragment key={`row-${rIdx}`}>
              <div
                className="grid gap-4 items-stretch"
                style={{
                  gridTemplateColumns: `repeat(${rowBlocks.length}, minmax(0, 1fr))`,
                }}
              >
                {rowBlocks.map((blk) => {
                  const isActiveBlock = selectedBlockName && blk.blockName === selectedBlockName;
                  const lotCount = blk.lots.length;
                  const isDoubleRow = lotCount > 4;
                  const topRowLots = isDoubleRow
                    ? blk.lots.slice(0, Math.ceil(lotCount / 2))
                    : blk.lots;
                  const bottomRowLots = isDoubleRow
                    ? blk.lots.slice(Math.ceil(lotCount / 2))
                    : [];

                  const availCount = blk.lots.filter((l) => l.status === 'Disponible').length;

                  const renderLotCell = (lot: HorizontalPlanLot) => {
                    const isSelected = selectedLotId === lot.id;
                    const shortNum = lot.lotNumber.replace(/^lote\s+/i, '');
                    const coordText =
                      lot.latitude !== undefined && lot.longitude !== undefined
                        ? ` (${lot.latitude.toFixed(5)}, ${lot.longitude.toFixed(5)})`
                        : '';

                    return (
                      <button
                        key={lot.id}
                        type="button"
                        onClick={() => onSelectLot(lot)}
                        title={`${blk.blockName} • ${lot.lotNumber} • ${lot.surface} m² • ${lot.priceLabel} • ${lot.status}${coordText}`}
                        className={`relative border text-center transition-all cursor-pointer flex flex-col justify-between items-center px-1 py-1.5 min-w-0 ${
                          compact ? 'min-h-[54px]' : 'min-h-[68px]'
                        } ${getParcelTone(lot.status, isSelected)}`}
                      >
                        <div className="w-full flex items-center justify-between gap-0.5 px-0.5">
                          <span className="text-[10px] font-black leading-none tabular-nums">
                            {shortNum}
                          </span>
                          <span
                            className={`w-2 h-2 rounded-full shrink-0 ${getStatusDot(lot.status)}`}
                            title={lot.status}
                          />
                        </div>

                        <div className="w-full mt-1 space-y-0.5 overflow-hidden">
                          <span className="block text-[9px] font-bold text-slate-700 leading-none tabular-nums truncate">
                            {lot.surface}m²
                          </span>
                          <span className="block text-[9px] font-black text-slate-900 leading-none tabular-nums truncate">
                            {lot.priceLabel}
                          </span>
                        </div>
                      </button>
                    );
                  };

                  return (
                    <div
                      key={blk.blockName}
                      className={`bg-white rounded-xl border-2 p-2.5 shadow-xs flex flex-col justify-between gap-1.5 ${
                        isActiveBlock
                          ? 'border-[#072a1b] ring-2 ring-emerald-500/20'
                          : 'border-slate-400/80'
                      }`}
                    >
                      {/* Block Header with Tree/Green Margin Dots */}
                      <div className="flex items-center justify-between gap-1.5 px-1">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="w-2.5 h-2.5 rounded-full bg-emerald-600/80 border border-emerald-800 shrink-0" />
                          <span className="text-[11px] font-black uppercase tracking-wide text-slate-900 truncate">
                            {blk.blockName}
                          </span>
                        </div>
                        <span className="text-[10px] font-bold text-slate-600 tabular-nums shrink-0">
                          {availCount}/{blk.lots.length} disp.
                        </span>
                      </div>

                      {/* Architectural Back-to-Back Horizontal Parcel Block */}
                      <div className="border-2 border-slate-600 rounded-md overflow-hidden bg-slate-100">
                        <div
                          className="grid"
                          style={{
                            gridTemplateColumns: `repeat(${Math.max(1, topRowLots.length)}, minmax(0, 1fr))`,
                          }}
                        >
                          {topRowLots.map(renderLotCell)}
                        </div>

                        {bottomRowLots.length > 0 && (
                          <div
                            className="grid border-t-2 border-slate-600"
                            style={{
                              gridTemplateColumns: `repeat(${Math.max(1, topRowLots.length)}, minmax(0, 1fr))`,
                            }}
                          >
                            {bottomRowLots.map(renderLotCell)}
                          </div>
                        )}
                      </div>

                      {/* Optional Block Coords Footer */}
                      {blk.latitude !== undefined && blk.longitude !== undefined && (
                        <div className="text-[9px] font-mono text-slate-500 text-center tabular-nums">
                          {blk.latitude.toFixed(5)}, {blk.longitude.toFixed(5)}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Internal Horizontal Street Divider between rows */}
              {rIdx < blockRows.length - 1 && (
                <div className="h-6 bg-white/95 border-y border-dashed border-slate-300 rounded-lg flex items-center justify-center gap-4 text-[10px] font-bold text-slate-500 tracking-widest uppercase">
                  <span className="w-2 h-2 rounded-full bg-emerald-600/60" />
                  <span>Calle Interna {rIdx + 1} (Eje Horizontal)</span>
                  <span className="w-2 h-2 rounded-full bg-emerald-600/60" />
                </div>
              )}
            </React.Fragment>
          ))}

          {/* Bottom Avenue + Amenity Strip */}
          <div className="bg-white border border-slate-300 rounded-xl px-4 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[10px] font-bold text-slate-600">
            <span className="uppercase tracking-wider">Acceso Vehicular / Vía Perimetral</span>
            <div className="flex items-center gap-3">
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#f6ead6] border border-[#b79b73]" />
                Disponible
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-sm bg-amber-300 border border-amber-600" />
                Reservado
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-sm bg-slate-300 border border-slate-500" />
                Vendido
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
