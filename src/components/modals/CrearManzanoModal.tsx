import React, { useState, useEffect, useMemo } from 'react';
import { X, Layers, Check, Compass, DollarSign } from 'lucide-react';
import { Lot, Urbanization, Currency } from '../../types';
import { FreeSubdivisionMap } from '../maps/FreeSubdivisionMap';
import { buildHorizontalSubdivisionLayout } from '../../utils/urbanizationGeoLayout';

interface CrearManzanoModalProps {
  isOpen: boolean;
  onClose: () => void;
  urbanization: Urbanization;
  existingBlocks: string[];
  exchangeRate?: number;
  onSaveManzano: (blockName: string, generatedLots?: Lot[]) => void;
}

export const CrearManzanoModal: React.FC<CrearManzanoModalProps> = ({
  isOpen,
  onClose,
  urbanization,
  existingBlocks,
  exchangeRate = 6.96,
  onSaveManzano,
}) => {
  const safeRate = exchangeRate > 0 ? exchangeRate : 6.96;

  const [blockName, setBlockName] = useState('');
  const [lat, setLat] = useState<number>(urbanization.latitude ?? -17.3935);
  const [lng, setLng] = useState<number>(urbanization.longitude ?? -66.157);
  const [initialLotsCount, setInitialLotsCount] = useState<number>(0);
  const [defaultCurrency, setDefaultCurrency] = useState<Currency>('$us.');
  const [defaultPriceUsd, setDefaultPriceUsd] = useState<number>(7000);
  const [defaultPriceBs, setDefaultPriceBs] = useState<number>(Math.round(7000 * safeRate));
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    const blockCount = existingBlocks.filter((b) => b !== 'Todos').length;
    const baseLat = urbanization.latitude ?? -17.3935;
    const baseLng = urbanization.longitude ?? -66.157;
    // Offset slightly horizontally per existing block count so new blocks don't stack on top
    setLat(Number((baseLat - Math.floor(blockCount / 3) * 0.00055).toFixed(6)));
    setLng(Number((baseLng + (blockCount % 3) * 0.00065).toFixed(6)));
    setBlockName('');
    setInitialLotsCount(0);
    setDefaultCurrency('$us.');
    setDefaultPriceUsd(7000);
    setDefaultPriceBs(Math.round(7000 * safeRate));
    setError('');
  }, [isOpen, urbanization.id]);

  const previewLayout = useMemo(() => {
    const count = Math.max(0, Math.min(40, initialLotsCount));
    if (count === 0) return null;
    return buildHorizontalSubdivisionLayout(lat, lng, [
      {
        name: blockName.trim() || 'Nuevo Manzano',
        centerLat: lat,
        centerLng: lng,
        lots: Array.from({ length: count }, (_, i) => ({
          key: `preview-${i + 1}`,
          id: `preview-${i + 1}`,
          lotNumber: `Lote ${i + 1}`,
          front: 10,
          depth: 25,
          surface: 250,
        })),
      },
    ]);
  }, [lat, lng, initialLotsCount, blockName]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = blockName.trim();
    if (!trimmed) {
      setError('Por favor escribe el nombre o número del manzano');
      return;
    }

    if (existingBlocks.some((b) => b.toLowerCase() === trimmed.toLowerCase())) {
      setError('Este manzano ya existe en esta urbanización');
      return;
    }

    const generatedLots: Lot[] = [];
    if (previewLayout && previewLayout.blocks[0]) {
      const blk = previewLayout.blocks[0];
      const stamp = Date.now().toString().slice(-4);
      blk.lots.forEach((geoLot, idx) => {
        generatedLots.push({
          id: `L-${urbanization.id}-${trimmed.replace(/\s+/g, '')}-${idx + 1}-${stamp}`,
          lotNumber: `Lote ${idx + 1}`,
          block: trimmed,
          urbanizationId: urbanization.id,
          urbanizationName: urbanization.name,
          surface: geoLot.surface,
          front: geoLot.front,
          depth: geoLot.depth,
          priceUsd: Math.max(0, defaultPriceUsd),
          priceBs: Math.max(0, defaultPriceBs),
          currency: defaultCurrency,
          status: 'Disponible',
          latitude: geoLot.center[0],
          longitude: geoLot.center[1],
          streetName: urbanization.mainAvenueName || 'Calle Interna',
        });
      });
    }

    onSaveManzano(trimmed, generatedLots);
    setBlockName('');
    setError('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white w-full max-w-2xl rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[94vh]">
        {/* Header */}
        <div className="bg-[#072a1b] text-white p-4 sm:p-5 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center text-amber-300 shrink-0">
              <Layers className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold truncate">Agregar y Ubicar Manzano</h2>
              <p className="text-xs text-emerald-200/80 truncate">{urbanization.name}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg text-emerald-200 hover:text-white hover:bg-white/10 flex items-center justify-center cursor-pointer transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-4 text-xs overflow-y-auto">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-700 font-semibold mb-1">
                Nombre o Código del Manzano *
              </label>
              <input
                type="text"
                required
                placeholder="Ej. Manzano 6 o Manzano F"
                value={blockName}
                onChange={(e) => {
                  setBlockName(e.target.value);
                  setError('');
                }}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600/20 font-bold text-slate-800 text-sm"
                autoFocus
              />
              {error && <p className="text-rose-600 mt-1.5 font-medium">{error}</p>}
            </div>

            <div>
              <label className="block text-slate-700 font-semibold mb-1">
                Generar Lotes Iniciales (opcional)
              </label>
              <input
                type="number"
                min={0}
                max={40}
                value={initialLotsCount}
                onChange={(e) => setInitialLotsCount(Math.max(0, parseInt(e.target.value, 10) || 0))}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-black text-slate-900 tabular-nums text-sm"
              />
            </div>
          </div>

          {initialLotsCount > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 p-3 bg-emerald-50/70 border border-emerald-200 rounded-xl">
              <div>
                <label className="block font-bold text-emerald-950 mb-1">Moneda Base</label>
                <select
                  value={defaultCurrency}
                  onChange={(e) => setDefaultCurrency(e.target.value as Currency)}
                  className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-bold"
                >
                  <option value="$us.">Dólares ($us.)</option>
                  <option value="Bs.">Bolivianos (Bs.)</option>
                </select>
              </div>
              <div>
                <label className="block font-bold text-emerald-950 mb-1">Precio Base ($us.)</label>
                <div className="flex items-center gap-1 bg-white border border-emerald-300 rounded-lg px-2 py-1.5">
                  <DollarSign className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                  <input
                    type="number"
                    min={0}
                    value={defaultPriceUsd}
                    onChange={(e) => {
                      const v = Math.max(0, Number(e.target.value) || 0);
                      setDefaultPriceUsd(v);
                      setDefaultPriceBs(Math.round(v * safeRate));
                      setDefaultCurrency('$us.');
                    }}
                    className="w-full bg-transparent font-black tabular-nums focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="block font-bold text-amber-950 mb-1">Precio Base (Bs.)</label>
                <input
                  type="number"
                  min={0}
                  value={defaultPriceBs}
                  onChange={(e) => {
                    const v = Math.max(0, Number(e.target.value) || 0);
                    setDefaultPriceBs(v);
                    setDefaultPriceUsd(Math.round(v / safeRate));
                    setDefaultCurrency('Bs.');
                  }}
                  className="w-full px-2.5 py-1.5 bg-white border border-amber-300 rounded-lg font-black tabular-nums"
                />
              </div>
            </div>
          )}

          {/* Manzano Lat/Lng Coordinates & Interactive Map */}
          <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-black text-slate-900 flex items-center gap-1.5">
                <Compass className="w-4 h-4 text-emerald-700" />
                Coordenadas del Manzano (Haz clic en el mapa para ubicar)
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Latitud</label>
                <input
                  type="number"
                  step="0.00001"
                  value={lat}
                  onChange={(e) => {
                    const v = parseFloat(e.target.value);
                    if (!isNaN(v)) setLat(v);
                  }}
                  className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-mono font-bold tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Longitud</label>
                <input
                  type="number"
                  step="0.00001"
                  value={lng}
                  onChange={(e) => {
                    const v = parseFloat(e.target.value);
                    if (!isNaN(v)) setLng(v);
                  }}
                  className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-mono font-bold tabular-nums"
                />
              </div>
            </div>

            <FreeSubdivisionMap
              center={[lat, lng]}
              urbanizationName={blockName.trim() || 'Nuevo Manzano'}
              blocks={
                previewLayout?.blocks.map((b) => ({
                  name: b.blockName,
                  center: b.center,
                  polygon: b.polygon,
                })) || []
              }
              lots={
                previewLayout?.blocks[0]?.lots.map((l) => ({
                  id: l.lotKey,
                  lotNumber: l.lotNumber,
                  block: l.blockName,
                  surface: l.surface,
                  priceLabel:
                    defaultCurrency === '$us.'
                      ? `$us. ${defaultPriceUsd.toLocaleString('es-BO')}`
                      : `Bs. ${defaultPriceBs.toLocaleString('es-BO')}`,
                  status: 'Disponible' as const,
                  center: l.center,
                  polygon: l.polygon,
                })) || []
              }
              onMapClick={(nextLat, nextLng) => {
                setLat(nextLat);
                setLng(nextLng);
              }}
              clickHint="Haz clic en el mapa para fijar la ubicación del manzano"
              heightClass="h-[230px]"
            />
          </div>

          <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-slate-200 rounded-xl font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-5 py-2 bg-[#0d3f2b] hover:bg-[#072a1c] text-white font-bold rounded-xl shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <Check className="w-4 h-4 text-amber-300" />
              <span>
                {initialLotsCount > 0
                  ? `Guardar Manzano y ${initialLotsCount} Lotes`
                  : 'Guardar Manzano'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
