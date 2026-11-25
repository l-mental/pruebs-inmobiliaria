import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Maximize2,
  Minimize2,
  Upload,
  Trash2,
  Compass,
  Layers,
  Globe,
  LayoutGrid,
  FileImage,
} from 'lucide-react';
import { Lot, Urbanization } from '../../types';
import { buildLayoutFromUrbanizationLots } from '../../utils/urbanizationGeoLayout';
import { FreeSubdivisionMap, MapBlockItem, MapLotItem } from '../maps/FreeSubdivisionMap';
import {
  HorizontalMasterplanView,
  HorizontalPlanBlock,
  HorizontalPlanLot,
} from '../maps/HorizontalMasterplanView';

interface InteractiveMapViewProps {
  lots: Lot[];
  selectedLotId: string;
  onSelectLot: (lot: Lot) => void;
  urbanization: Urbanization;
  exchangeRate?: number;
  onUpdateUrbanization?: (urb: Urbanization) => void;
  canManageUrbanizations?: boolean;
}

const naturalSort = (a: string, b: string) =>
  a.localeCompare(b, 'es', { numeric: true, sensitivity: 'base' });

export const InteractiveMapView: React.FC<InteractiveMapViewProps> = ({
  lots,
  selectedLotId,
  onSelectLot,
  urbanization,
  exchangeRate = 6.96,
  onUpdateUrbanization,
  canManageUrbanizations = true,
}) => {
  const [planTab, setPlanTab] = useState<'horizontal' | 'satelite' | 'imagen'>('horizontal');
  const [zoom, setZoom] = useState<number>(1);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const safeRate = exchangeRate > 0 ? exchangeRate : 6.96;

  // Reset tab cleanly when switching between urbanizations
  useEffect(() => {
    setPlanTab(urbanization.cadastralPlanImage ? 'horizontal' : 'horizontal');
  }, [urbanization.id]);

  // Group lots strictly belonging to this urbanization by Manzano (block)
  const groupedBlocks = useMemo(() => {
    const map: Record<string, Lot[]> = {};
    lots.forEach((lot) => {
      const blk = (lot.block || 'Manzano 1').trim();
      if (!map[blk]) map[blk] = [];
      map[blk].push(lot);
    });
    return Object.entries(map)
      .sort(([a], [b]) => naturalSort(a, b))
      .map(([blockName, blockLots]) => ({
        blockName,
        lots: [...blockLots].sort((a, b) => naturalSort(a.lotNumber, b.lotNumber)),
      }));
  }, [lots]);

  const counts = useMemo(() => {
    return {
      total: lots.length,
      disponibles: lots.filter((l) => l.status === 'Disponible').length,
      reservados: lots.filter((l) => l.status === 'Reservado').length,
      vendidos: lots.filter((l) => l.status === 'Vendido').length,
      moratoria: lots.filter((l) => l.status === 'En Moratoria').length,
    };
  }, [lots]);

  const formatLotPriceLabel = (lot: Lot) => {
    const cur = lot.currency || 'Bs.';
    return cur === '$us.'
      ? `$us. ${(lot.priceUsd || Math.round(lot.priceBs / safeRate)).toLocaleString('es-BO')}`
      : `Bs. ${(lot.priceBs || Math.round(lot.priceUsd * safeRate)).toLocaleString('es-BO')}`;
  };

  // Horizontal masterplan blocks
  const horizontalBlocks: HorizontalPlanBlock[] = useMemo(() => {
    return groupedBlocks.map(({ blockName, lots: bLots }) => {
      const firstWithCoords = bLots.find(
        (l) => l.latitude !== undefined && l.longitude !== undefined
      );
      return {
        blockName,
        latitude: firstWithCoords?.latitude,
        longitude: firstWithCoords?.longitude,
        lots: bLots.map((l) => ({
          id: l.id,
          lotNumber: l.lotNumber,
          blockName,
          surface: l.surface,
          priceLabel: formatLotPriceLabel(l),
          status: l.status,
          latitude: l.latitude,
          longitude: l.longitude,
          buyerName: l.buyerName,
        })),
      };
    });
  }, [groupedBlocks, safeRate]);

  // Georeferenced layout for free Satellite / Street map
  const geoLayout = useMemo(() => {
    return buildLayoutFromUrbanizationLots(urbanization, lots);
  }, [urbanization, lots]);

  const mapBlocks: MapBlockItem[] = useMemo(() => {
    return geoLayout.blocks.map((b) => ({
      name: b.blockName,
      center: b.center,
      polygon: b.polygon,
    }));
  }, [geoLayout]);

  const mapLots: MapLotItem[] = useMemo(() => {
    const lotLookup = new Map(lots.map((l) => [l.id, l]));
    const items: MapLotItem[] = [];
    geoLayout.blocks.forEach((b) => {
      b.lots.forEach((geoLot) => {
        const original = geoLot.lotId ? lotLookup.get(geoLot.lotId) : undefined;
        if (!original) return;
        items.push({
          id: original.id,
          lotNumber: original.lotNumber,
          block: original.block,
          surface: original.surface,
          priceLabel: formatLotPriceLabel(original),
          status: original.status,
          center: geoLot.center,
          polygon: geoLot.polygon,
          buyerName: original.buyerName,
        });
      });
    });
    return items;
  }, [geoLayout, lots, safeRate]);

  const handlePlanImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setUploadError(
        'Selecciona un archivo de imagen válido (PNG, JPG o WEBP) en orientación horizontal.'
      );
      return;
    }
    setUploadError(null);
    const reader = new FileReader();
    reader.onload = (ev) => {
      const dataUrl = ev.target?.result as string;
      if (dataUrl && onUpdateUrbanization) {
        onUpdateUrbanization({
          ...urbanization,
          hasCadastralPlan: true,
          cadastralPlanImage: dataUrl,
        });
        setPlanTab('imagen');
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleClearPlanImage = () => {
    if (!onUpdateUrbanization) return;
    onUpdateUrbanization({
      ...urbanization,
      hasCadastralPlan: false,
      cadastralPlanImage: undefined,
    });
    setPlanTab('horizontal');
  };

  const handleSelectLotById = (lotId: string) => {
    const target = lots.find((l) => l.id === lotId);
    if (target) onSelectLot(target);
  };

  const handleSelectHorizontalLot = (hLot: HorizontalPlanLot) => {
    handleSelectLotById(hLot.id);
  };

  const baseCenter: [number, number] = [
    urbanization.latitude ?? -17.3935,
    urbanization.longitude ?? -66.157,
  ];

  return (
    <div
      className={`bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col ${
        isFullscreen ? 'fixed inset-3 z-50 shadow-2xl' : 'shadow-xs'
      }`}
    >
      {/* Compact Horizontal Toolbar */}
      <div className="px-4 py-3 bg-white border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 flex items-center justify-center shrink-0">
            <Compass className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-black text-slate-900 truncate">
              Plano y Mapa — {urbanization.name}
            </h3>
            <p className="text-[11px] text-slate-500 font-medium tabular-nums truncate">
              {groupedBlocks.length} manzanos &bull; {counts.total} lotes ({counts.disponibles}{' '}
              disp. &bull; {counts.reservados} res. &bull; {counts.vendidos} vend.) &bull; Lat{' '}
              {baseCenter[0].toFixed(5)}, Lng {baseCenter[1].toFixed(5)}
            </p>
          </div>
        </div>

        {/* Mode Switcher + Actions */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200">
            <button
              type="button"
              onClick={() => setPlanTab('horizontal')}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                planTab === 'horizontal'
                  ? 'bg-[#072a1b] text-white shadow-2xs'
                  : 'text-slate-700 hover:bg-white'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Plano Horizontal</span>
            </button>
            <button
              type="button"
              onClick={() => setPlanTab('satelite')}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                planTab === 'satelite'
                  ? 'bg-[#072a1b] text-white shadow-2xs'
                  : 'text-slate-700 hover:bg-white'
              }`}
            >
              <Globe className="w-3.5 h-3.5" />
              <span>Mapa Satelital (Lat/Lng)</span>
            </button>
            {urbanization.cadastralPlanImage && (
              <button
                type="button"
                onClick={() => setPlanTab('imagen')}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  planTab === 'imagen'
                    ? 'bg-[#072a1b] text-white shadow-2xs'
                    : 'text-slate-700 hover:bg-white'
                }`}
              >
                <FileImage className="w-3.5 h-3.5" />
                <span>Imagen</span>
              </button>
            )}
          </div>

          {canManageUrbanizations && onUpdateUrbanization && (
            <>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handlePlanImageUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5 text-emerald-700" />
                <span className="hidden sm:inline">
                  {urbanization.cadastralPlanImage ? 'Cambiar Imagen' : 'Subir Imagen'}
                </span>
              </button>
              {urbanization.cadastralPlanImage && (
                <button
                  type="button"
                  onClick={handleClearPlanImage}
                  className="px-2.5 py-1.5 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                  title="Quitar imagen adjunta"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </>
          )}

          {/* Zoom controls for Horizontal / Image tabs */}
          {planTab !== 'satelite' && (
            <div className="flex items-center bg-slate-100 rounded-xl p-0.5 border border-slate-200">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.7, Number((z - 0.15).toFixed(2))))}
                className="p-1.5 rounded-lg hover:bg-white text-slate-700 cursor-pointer"
                aria-label="Alejar plano"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span className="px-2 text-[11px] font-bold text-slate-700 tabular-nums">
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(1.5, Number((z + 0.15).toFixed(2))))}
                className="p-1.5 rounded-lg hover:bg-white text-slate-700 cursor-pointer"
                aria-label="Acercar plano"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setZoom(1)}
                className="p-1.5 rounded-lg hover:bg-white text-slate-600 cursor-pointer"
                aria-label="Restablecer zoom"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setIsFullscreen(!isFullscreen)}
            className="p-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer"
            aria-label="Alternar pantalla completa"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {uploadError && (
        <div className="px-4 py-2 bg-rose-50 border-b border-rose-200 text-xs font-bold text-rose-700">
          {uploadError}
        </div>
      )}

      {/* Main Canvas Area */}
      <div className="bg-white p-3 sm:p-5 flex-1 min-h-[360px]">
        {planTab === 'satelite' ? (
          <FreeSubdivisionMap
            center={baseCenter}
            urbanizationName={urbanization.name}
            blocks={mapBlocks}
            lots={mapLots}
            selectedLotId={selectedLotId}
            onSelectLot={handleSelectLotById}
            clickHint="Haz clic en cualquier lote del mapa para ver su ficha y plan de pagos"
            heightClass={isFullscreen ? 'h-[calc(100vh-140px)]' : 'h-[460px] sm:h-[520px]'}
          />
        ) : planTab === 'imagen' && urbanization.cadastralPlanImage ? (
          <div className="space-y-4">
            <div className="bg-white border border-slate-200 rounded-2xl p-3 flex items-center justify-center overflow-auto min-h-[280px]">
              <img
                src={urbanization.cadastralPlanImage}
                alt={`Plano horizontal de ${urbanization.name}`}
                style={{ transform: `scale(${zoom})`, transformOrigin: 'center center' }}
                className="max-w-full max-h-[460px] w-auto object-contain rounded-xl transition-transform duration-200"
              />
            </div>

            {horizontalBlocks.length > 0 && (
              <HorizontalMasterplanView
                urbanizationName={urbanization.name}
                mainAvenueName={urbanization.mainAvenueName}
                blocks={horizontalBlocks}
                selectedLotId={selectedLotId}
                onSelectLot={handleSelectHorizontalLot}
                columnsPerRow={horizontalBlocks.length <= 2 ? horizontalBlocks.length : 3}
                compact
              />
            )}
          </div>
        ) : groupedBlocks.length === 0 ? (
          <div className="min-h-[300px] bg-white border border-dashed border-slate-300 rounded-2xl flex flex-col items-center justify-center text-center p-8 space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center">
              <Layers className="w-6 h-6" />
            </div>
            <div className="max-w-md space-y-1">
              <h4 className="text-sm font-black text-slate-800">
                Plano limpio — {urbanization.name} aún no tiene manzanos ni lotes
              </h4>
              <p className="text-xs text-slate-500">
                Agrega un manzano, registra terrenos o edita la urbanización para modelar sus
                manzanos, lotes y coordenadas de latitud y longitud.
              </p>
            </div>
          </div>
        ) : (
          <HorizontalMasterplanView
            urbanizationName={urbanization.name}
            mainAvenueName={urbanization.mainAvenueName}
            blocks={horizontalBlocks}
            selectedLotId={selectedLotId}
            onSelectLot={handleSelectHorizontalLot}
            columnsPerRow={groupedBlocks.length <= 2 ? groupedBlocks.length : 3}
            zoom={zoom}
          />
        )}
      </div>
    </div>
  );
};
