import React, { useState, useMemo, useEffect } from 'react';
import {
  MapPin,
  Search,
  ShoppingBag,
  Eye,
  Plus,
  Layers,
  Building2,
  CheckCheck,
  LayoutGrid,
  Map,
  Car,
  ChevronLeft,
  ChevronRight,
  Coins,
  CheckCircle2,
  Edit3,
  DollarSign,
  Landmark,
} from 'lucide-react';
import { Lot, Urbanization, Sale, Client, Payment } from '../../types';
import { CrearCondominioModal } from '../modals/CrearCondominioModal';
import { CrearManzanoModal } from '../modals/CrearManzanoModal';
import { CrearLoteModal } from '../modals/CrearLoteModal';
import { LotDetailModal } from '../modals/LotDetailModal';
import { InteractiveMapView } from './InteractiveMapView';

interface TerrenosViewProps {
  lots: Lot[];
  urbanizations: Urbanization[];
  sales?: Sale[];
  clients?: Client[];
  payments?: Payment[];
  exchangeRate?: number;
  canManageExchangeRate?: boolean;
  onChangeExchangeRate?: (rate: number) => void;
  onSelectLotForSale: (lot: Lot, urb: Urbanization) => void;
  onAddUrbanization: (urb: Urbanization, generatedLots?: Lot[]) => void;
  onUpdateUrbanization?: (urb: Urbanization) => void;
  onUpdateUrbanizationWithLots?: (urb: Urbanization, updatedLots: Lot[], removedLotIds: string[]) => void;
  onAddLot: (lot: Lot) => void;
  onAddLots?: (lots: Lot[]) => void;
  onUpdateLot?: (lot: Lot) => void;
  onOpenPaymentPlan?: (sale: Sale) => void;
  canManageUrbanizations?: boolean;
  canCreateSales?: boolean;
}

const normalizeLotNum = (val: string) =>
  val.trim().toLowerCase().replace(/^lote\s+/i, '');

const naturalSort = (a: string, b: string) =>
  a.localeCompare(b, 'es', { numeric: true, sensitivity: 'base' });

export const TerrenosView: React.FC<TerrenosViewProps> = ({
  lots,
  urbanizations,
  sales = [],
  clients = [],
  payments = [],
  exchangeRate = 6.96,
  canManageExchangeRate = true,
  onChangeExchangeRate,
  onSelectLotForSale,
  onAddUrbanization,
  onUpdateUrbanization,
  onUpdateUrbanizationWithLots,
  onAddLot,
  onAddLots,
  onUpdateLot,
  onOpenPaymentPlan,
  canManageUrbanizations = true,
  canCreateSales = true,
}) => {
  const safeRate = exchangeRate > 0 ? exchangeRate : 6.96;

  const [selectedUrbId, setSelectedUrbId] = useState<string>(urbanizations[0]?.id || 'URB-01');
  const [selectedBlock, setSelectedBlock] = useState<string>('Todos');
  const [statusFilter, setStatusFilter] = useState<string>('Todos');
  const [locationFilter, setLocationFilter] = useState<string>('Todos');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [viewMode, setViewMode] = useState<'plano' | 'manzanos' | 'vial'>('plano');
  const [selectedLotId, setSelectedLotId] = useState<string>('');
  const [detailLotId, setDetailLotId] = useState<string | null>(null);
  const [customManzanosByUrb, setCustomManzanosByUrb] = useState<Record<string, string[]>>({});
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 8;

  // Editable exchange rate input
  const [rateInput, setRateInput] = useState<string>(safeRate.toFixed(2));
  useEffect(() => {
    setRateInput(safeRate.toFixed(2));
  }, [safeRate]);

  // Keep selectedUrbId valid if urbanizations list changes
  useEffect(() => {
    if (urbanizations.length > 0 && !urbanizations.some((u) => u.id === selectedUrbId)) {
      setSelectedUrbId(urbanizations[0].id);
    }
  }, [urbanizations, selectedUrbId]);

  // Modals state
  const [isCondoModalOpen, setIsCondoModalOpen] = useState(false);
  const [editingUrbanization, setEditingUrbanization] = useState<Urbanization | null>(null);
  const [isNewManzanoOpen, setIsNewManzanoOpen] = useState(false);
  const [isLotModalOpen, setIsLotModalOpen] = useState(false);
  const [editingLot, setEditingLot] = useState<Lot | null>(null);

  // Toast feedback
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3500);
  };

  const currentUrb: Urbanization =
    urbanizations.find((u) => u.id === selectedUrbId) ||
    urbanizations[0] || {
      id: 'URB-EMPTY',
      name: 'Sin Urbanización',
      location: '',
      city: 'Cochabamba',
      totalLots: 0,
      availableLots: 0,
      soldLots: 0,
      reservedLots: 0,
      pricePerM2: 0,
      image: '',
    };

  // Lots belonging strictly to current urbanization
  const urbLots = useMemo(() => {
    return lots.filter((l) => l.urbanizationId === currentUrb.id);
  }, [lots, currentUrb.id]);

  // Helper to resolve matched active sale for a lot
  const getSaleForLot = (lot: Lot): Sale | null => {
    const active = sales.filter((s) => s.status !== 'Cancelada');
    const byId = active.find((s) => s.lotId && s.lotId === lot.id);
    if (byId) return byId;
    const tNum = normalizeLotNum(lot.lotNumber);
    const tBlk = (lot.block || '').trim().toLowerCase();
    const tUrb = (currentUrb.name || lot.urbanizationName || '').trim().toLowerCase();
    return (
      active.find(
        (s) =>
          s.urbanization.trim().toLowerCase() === tUrb &&
          normalizeLotNum(s.lot) === tNum &&
          (!s.block || s.block.trim().toLowerCase() === tBlk)
      ) || null
    );
  };

  // Real counts from urbLots
  const stats = useMemo(() => {
    const total = urbLots.length;
    const disponibles = urbLots.filter((l) => l.status === 'Disponible').length;
    const reservados = urbLots.filter((l) => l.status === 'Reservado').length;
    const vendidos = urbLots.filter((l) => l.status === 'Vendido').length;
    const moratoria = urbLots.filter((l) => l.status === 'En Moratoria').length;
    const totalValueBs = urbLots.reduce((acc, l) => acc + (l.priceBs || Math.round((l.priceUsd || 0) * safeRate)), 0);
    const totalValueUsd = urbLots.reduce((acc, l) => acc + (l.priceUsd || Math.round((l.priceBs || 0) / safeRate)), 0);
    const pctDisp = total > 0 ? Math.round((disponibles / total) * 100) : 0;
    return { total, disponibles, reservados, vendidos, moratoria, totalValueBs, totalValueUsd, pctDisp };
  }, [urbLots, safeRate]);

  const locationStats = useMemo(() => {
    const avenida = urbLots.filter((l) => l.locationType === 'Avenida Principal').length;
    const esquina = urbLots.filter((l) => l.locationType === 'En Esquina').length;
    const enMedio = urbLots.filter((l) => l.locationType === 'En Medio (Calle Interna)').length;
    const sinSalida = urbLots.filter(
      (l) => l.locationType === 'Sin Salida a Avenida' || l.locationType === 'Pasaje'
    ).length;
    return { avenida, esquina, enMedio, sinSalida };
  }, [urbLots]);

  const blocks = useMemo(() => {
    const lotBlocks = Array.from(new Set(urbLots.map((l) => l.block))).sort(naturalSort);
    const extraBlocks = customManzanosByUrb[currentUrb.id] || [];
    const merged = Array.from(new Set([...lotBlocks, ...extraBlocks])).filter(Boolean);
    return ['Todos', ...merged];
  }, [urbLots, customManzanosByUrb, currentUrb.id]);

  const filteredLots = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return urbLots.filter((l) => {
      const matchBlock = selectedBlock === 'Todos' || l.block === selectedBlock;
      const matchStatus = statusFilter === 'Todos' || l.status === statusFilter;
      const matchLocation =
        locationFilter === 'Todos' ||
        (locationFilter === 'Sin Salida a Avenida'
          ? l.locationType === 'Sin Salida a Avenida' || l.locationType === 'Pasaje' || l.hasAvenueAccess === false
          : l.locationType === locationFilter);
      const sale = getSaleForLot(l);
      const matchSearch =
        !q ||
        l.lotNumber.toLowerCase().includes(q) ||
        l.block.toLowerCase().includes(q) ||
        l.id.toLowerCase().includes(q) ||
        (l.streetName && l.streetName.toLowerCase().includes(q)) ||
        (l.buyerName && l.buyerName.toLowerCase().includes(q)) ||
        (sale && (sale.clientName.toLowerCase().includes(q) || sale.clientCI.toLowerCase().includes(q)));
      return matchBlock && matchStatus && matchLocation && matchSearch;
    });
  }, [urbLots, selectedBlock, statusFilter, locationFilter, searchQuery, sales, currentUrb.name]);

  const paginatedLots = useMemo(() => {
    const startIndex = (currentPage - 1) * pageSize;
    return filteredLots.slice(startIndex, startIndex + pageSize);
  }, [filteredLots, currentPage]);

  const totalPages = Math.max(1, Math.ceil(filteredLots.length / pageSize));

  const lotsByManzano = useMemo(() => {
    const groups: Record<string, Lot[]> = {};
    filteredLots.forEach((lot) => {
      if (!groups[lot.block]) groups[lot.block] = [];
      groups[lot.block].push(lot);
    });
    return Object.entries(groups)
      .sort(([a], [b]) => naturalSort(a, b))
      .map(([blockName, blockLots]) => ({
        blockName,
        lots: [...blockLots].sort((a, b) => naturalSort(a.lotNumber, b.lotNumber)),
      }));
  }, [filteredLots]);

  const lotsByLocation = useMemo(() => {
    return {
      avenueLots: filteredLots.filter((l) => l.locationType === 'Avenida Principal'),
      cornerLots: filteredLots.filter((l) => l.locationType === 'En Esquina'),
      middleLots: filteredLots.filter((l) => l.locationType === 'En Medio (Calle Interna)' || !l.locationType),
      noExitLots: filteredLots.filter(
        (l) => l.locationType === 'Sin Salida a Avenida' || l.locationType === 'Pasaje'
      ),
    };
  }, [filteredLots]);

  const detailLot = useMemo(() => {
    if (!detailLotId) return null;
    return urbLots.find((l) => l.id === detailLotId) || null;
  }, [detailLotId, urbLots]);

  const handleRateInputChange = (raw: string) => {
    setRateInput(raw);
    const parsed = parseFloat(raw);
    if (!isNaN(parsed) && parsed > 0 && onChangeExchangeRate) {
      onChangeExchangeRate(parsed);
    }
  };

  const handleOpenLotDetail = (lot: Lot) => {
    setSelectedLotId(lot.id);
    setDetailLotId(lot.id);
  };

  const handleAddManzano = (manzanoName: string, generatedLots: Lot[] = []) => {
    setCustomManzanosByUrb((prev) => ({
      ...prev,
      [currentUrb.id]: [...(prev[currentUrb.id] || []), manzanoName],
    }));
    if (generatedLots.length > 0) {
      if (onAddLots) {
        onAddLots(generatedLots);
      } else {
        generatedLots.forEach((lot) => onAddLot(lot));
      }
    }
    setSelectedBlock(manzanoName);
    showToast(
      generatedLots.length > 0
        ? `Manzano "${manzanoName}" creado con ${generatedLots.length} lotes disponibles`
        : `Manzano "${manzanoName}" creado con éxito`
    );
  };

  const handleRevertLot = (lot: Lot) => {
    if (!onUpdateLot) return;
    onUpdateLot({
      ...lot,
      status: 'Disponible',
      buyerName: undefined,
    });
    showToast(`Lote "${lot.lotNumber}" revertido a DISPONIBLE.`);
  };

  const getLocationBadge = (lot: Lot) => {
    switch (lot.locationType) {
      case 'Avenida Principal':
        return { label: 'Sobre Avenida', cls: 'bg-emerald-100 text-emerald-900 border-emerald-300' };
      case 'En Esquina':
        return { label: 'En Esquina', cls: 'bg-amber-100 text-amber-900 border-amber-300' };
      case 'Sin Salida a Avenida':
      case 'Pasaje':
        return { label: 'Pasaje / Interior', cls: 'bg-orange-100 text-orange-900 border-orange-300' };
      default:
        return { label: 'Calle Interna', cls: 'bg-slate-100 text-slate-700 border-slate-300' };
    }
  };

  const renderLotCard = (lot: Lot) => {
    const sale = getSaleForLot(lot);
    const cur = lot.currency || 'Bs.';
    const priceMain =
      cur === '$us.'
        ? `$us. ${(lot.priceUsd || Math.round(lot.priceBs / safeRate)).toLocaleString('es-BO')}`
        : `Bs. ${(lot.priceBs || Math.round(lot.priceUsd * safeRate)).toLocaleString('es-BO')}`;
    const priceAlt =
      cur === '$us.'
        ? `Bs. ${(lot.priceBs || Math.round(lot.priceUsd * safeRate)).toLocaleString('es-BO')}`
        : `$us. ${(lot.priceUsd || Math.round(lot.priceBs / safeRate)).toLocaleString('es-BO')}`;

    const toneClass =
      lot.status === 'Disponible'
        ? 'bg-emerald-50/70 border-emerald-300 hover:border-emerald-500 text-emerald-950'
        : lot.status === 'Reservado'
          ? 'bg-amber-50/80 border-amber-300 hover:border-amber-500 text-amber-950'
          : lot.status === 'En Moratoria'
            ? 'bg-rose-50/80 border-rose-300 hover:border-rose-500 text-rose-950'
            : 'bg-slate-100 border-slate-300 hover:border-slate-400 text-slate-800';

    return (
      <button
        key={lot.id}
        type="button"
        onClick={() => handleOpenLotDetail(lot)}
        className={`p-3 rounded-2xl border-2 text-left transition-all cursor-pointer flex flex-col justify-between gap-2 shadow-2xs hover:shadow-md ${toneClass}`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <span className="font-black text-sm block truncate">{lot.lotNumber}</span>
            <span className="text-[11px] font-bold opacity-75 block tabular-nums">
              {lot.surface} m² ({lot.front}×{lot.depth}m)
            </span>
          </div>
          <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-white/80 border border-black/10 shrink-0">
            {lot.status}
          </span>
        </div>

        <div className="pt-1.5 border-t border-black/10 space-y-0.5">
          <div className="font-black text-xs tabular-nums">{priceMain}</div>
          <div className="text-[10px] font-semibold opacity-75 tabular-nums">≈ {priceAlt}</div>
          {sale && (
            <div className="text-[10px] font-bold text-slate-700 truncate pt-0.5" title={sale.clientName}>
              Comprador: {sale.clientName}
            </div>
          )}
        </div>
      </button>
    );
  };

  return (
    <div className="p-3 sm:p-5 lg:p-6 space-y-5 max-w-[1700px] mx-auto font-sans">
      {toastMsg && (
        <div className="fixed bottom-6 right-6 z-50 bg-[#072a1b] text-white px-5 py-3.5 rounded-2xl shadow-2xl border border-emerald-600/40 flex items-center gap-2.5 text-sm font-bold animate-in fade-in duration-200">
          <CheckCheck className="w-5 h-5 text-amber-300 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* 1. HEADER & URBANIZATION CONTROLS */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3.5 pb-3 border-b border-slate-200/80">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-gradient-to-br from-[#0e3d2b] to-[#1c5d44] text-white flex items-center justify-center shadow-md shrink-0">
            <Layers className="w-6 h-6 text-amber-300" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl sm:text-2xl lg:text-3xl font-black text-slate-900 tracking-tight truncate">
                Terrenos y Urbanizaciones
              </h1>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-black bg-emerald-100 text-emerald-900 border border-emerald-300 tabular-nums shrink-0">
                {stats.total} Lotes
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-500 font-medium truncate">
              Plano horizontal independiente, precios por lote, compradores y planes de pago para{' '}
              <strong className="text-slate-800">{currentUrb.name}</strong>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Urbanization Selector */}
          <div className="flex items-center gap-2 bg-white px-3 py-2 rounded-xl border border-slate-200 shadow-2xs w-full sm:w-auto">
            <Building2 className="w-4 h-4 text-emerald-800 shrink-0" />
            <select
              value={currentUrb.id}
              onChange={(e) => {
                const nextId = e.target.value;
                setSelectedUrbId(nextId);
                setSelectedBlock('Todos');
                setStatusFilter('Todos');
                setLocationFilter('Todos');
                setSearchQuery('');
                setSelectedLotId('');
                setDetailLotId(null);
                setCurrentPage(1);
              }}
              className="text-xs font-black text-slate-900 bg-transparent focus:outline-none cursor-pointer w-full sm:w-auto"
              aria-label="Seleccionar urbanización"
            >
              {urbanizations.length === 0 ? (
                <option value="URB-EMPTY">Sin urbanizaciones</option>
              ) : (
                urbanizations.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))
              )}
            </select>
          </div>

          {/* Exchange Rate Widget */}
          <div className="flex items-center gap-1.5 bg-white px-3 py-1.5 rounded-xl border border-slate-200 shadow-2xs">
            <DollarSign className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
            <span className="text-[11px] font-bold text-slate-600 whitespace-nowrap">T.C. 1 $us. = Bs.</span>
            <input
              type="number"
              step="0.01"
              min="1"
              disabled={!canManageExchangeRate || !onChangeExchangeRate}
              value={rateInput}
              onChange={(e) => handleRateInputChange(e.target.value)}
              onBlur={() => setRateInput(safeRate.toFixed(2))}
              className="w-16 px-2 py-1 bg-slate-50 border border-slate-200 rounded-lg text-xs font-black text-slate-900 text-center tabular-nums disabled:opacity-75"
              title={canManageExchangeRate ? 'Editar tipo de cambio ($us. a Bs.)' : 'Tipo de cambio vigente'}
            />
          </div>

          {canManageUrbanizations && (
            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
              <button
                type="button"
                onClick={() => {
                  setEditingUrbanization(null);
                  setIsCondoModalOpen(true);
                }}
                className="px-3 py-2 bg-white hover:bg-emerald-50 text-[#0e3d2b] border border-emerald-700/30 text-xs font-bold rounded-xl shadow-2xs flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Urbanización</span>
              </button>

              {urbanizations.length > 0 && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingUrbanization(currentUrb);
                      setIsCondoModalOpen(true);
                    }}
                    className="px-3 py-2 bg-amber-50 hover:bg-amber-100 text-amber-950 border border-amber-300 text-xs font-bold rounded-xl shadow-2xs flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Editar Urb.</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsNewManzanoOpen(true)}
                    className="px-3 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-950 border border-emerald-200 text-xs font-bold rounded-xl shadow-2xs flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Layers className="w-3.5 h-3.5" />
                    <span>+ Manzano</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setEditingLot(null);
                      setIsLotModalOpen(true);
                    }}
                    className="px-3.5 py-2 bg-[#0e3d2b] hover:bg-[#07241a] text-white text-xs font-black rounded-xl shadow-xs flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5 text-amber-300" />
                    <span>+ Terreno</span>
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {urbanizations.length === 0 && (
        <div className="bg-white rounded-2xl border border-dashed border-emerald-300 p-6 sm:p-8 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-800 flex items-center justify-center mx-auto">
            <Building2 className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h2 className="text-base font-black text-slate-900">
              No hay urbanizaciones registradas
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 max-w-md mx-auto">
              El sistema está limpio y listo. Crea tu primera urbanización para modelar su plano horizontal, manzanos, lotes y coordenadas en el mapa.
            </p>
          </div>
          {canManageUrbanizations && (
            <button
              type="button"
              onClick={() => {
                setEditingUrbanization(null);
                setIsCondoModalOpen(true);
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#0e3d2b] hover:bg-[#07241a] text-white text-xs font-black rounded-xl shadow-xs cursor-pointer"
            >
              <Plus className="w-4 h-4 text-amber-300" />
              <span>Crear Primera Urbanización</span>
            </button>
          )}
        </div>
      )}

      {/* 2. 4 KPI CARDS (NO OVERFLOW, TABULAR NUMS) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-emerald-100 text-emerald-800 flex items-center justify-center shrink-0">
            <Layers className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-bold text-slate-500 uppercase">Total Terrenos</p>
            <p className="text-2xl font-black text-slate-900 tabular-nums">{stats.total}</p>
            <p className="text-[11px] text-slate-500 truncate wrap-anywhere">{currentUrb.name}</p>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-sky-100 text-sky-700 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-bold text-slate-500 uppercase">Disponibles</p>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-black text-emerald-700 tabular-nums">{stats.disponibles}</span>
              <span className="text-[11px] font-bold text-emerald-800 bg-emerald-100 px-1.5 py-0.5 rounded tabular-nums">
                {stats.pctDisp}%
              </span>
            </div>
            <p className="text-[11px] text-slate-500 truncate tabular-nums">
              {stats.vendidos} vend. &bull; {stats.reservados} res.
            </p>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
            <Car className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-bold text-slate-500 uppercase">Av. y Esquina</p>
            <p className="text-2xl font-black text-slate-900 tabular-nums">
              {locationStats.avenida + locationStats.esquina}
            </p>
            <p className="text-[11px] text-slate-500 truncate tabular-nums">
              {locationStats.avenida} Av. &bull; {locationStats.esquina} Esq.
            </p>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-emerald-100 text-emerald-800 flex items-center justify-center shrink-0">
            <Coins className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-bold text-slate-500 uppercase">Valor Inventario</p>
            <p className="text-lg sm:text-xl font-black text-slate-900 tabular-nums truncate">
              Bs. {stats.totalValueBs.toLocaleString('es-BO')}
            </p>
            <p className="text-[11px] text-slate-500 truncate tabular-nums">
              ≈ $us. {stats.totalValueUsd.toLocaleString('es-BO')}
            </p>
          </div>
        </div>
      </div>

      {/* 3. MODE SWITCHER & LOCATION FILTER BAR (FULL WIDTH, ZERO RIGHT SIDEBAR) */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 bg-white p-1.5 rounded-2xl border border-slate-200 overflow-x-auto max-w-full">
          {[
            { id: 'Todos', label: `Todos (${urbLots.length})` },
            { id: 'Avenida Principal', label: `En Avenida (${locationStats.avenida})` },
            { id: 'En Esquina', label: `En Esquina (${locationStats.esquina})` },
            { id: 'En Medio (Calle Interna)', label: `En Medio (${locationStats.enMedio})` },
            { id: 'Sin Salida a Avenida', label: `Pasaje (${locationStats.sinSalida})` },
          ].map((btn) => (
            <button
              key={btn.id}
              type="button"
              onClick={() => {
                setLocationFilter(btn.id);
                setCurrentPage(1);
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                locationFilter === btn.id
                  ? 'bg-[#0e3d2b] text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {btn.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1 bg-white p-1.5 rounded-2xl border border-slate-200 overflow-x-auto max-w-full">
          <button
            type="button"
            onClick={() => setViewMode('plano')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              viewMode === 'plano' ? 'bg-[#0e3d2b] text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Map className="w-3.5 h-3.5" />
            <span>Plano Horizontal</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('manzanos')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              viewMode === 'manzanos' ? 'bg-[#0e3d2b] text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            <span>Por Manzanos</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('vial')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              viewMode === 'vial' ? 'bg-[#0e3d2b] text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <MapPin className="w-3.5 h-3.5" />
            <span>Por Ubicación Vial</span>
          </button>
        </div>
      </div>

      {/* 4. FULL-WIDTH PLANO / CARDS CANVAS */}
      {viewMode === 'plano' ? (
        <InteractiveMapView
          lots={filteredLots}
          selectedLotId={selectedLotId}
          onSelectLot={handleOpenLotDetail}
          urbanization={currentUrb}
          exchangeRate={safeRate}
          onUpdateUrbanization={onUpdateUrbanization}
          canManageUrbanizations={canManageUrbanizations}
        />
      ) : viewMode === 'manzanos' ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 space-y-5">
          {lotsByManzano.length > 0 ? (
            lotsByManzano.map(({ blockName, lots: bLots }) => (
              <div key={blockName} className="space-y-3 pb-4 border-b border-slate-100 last:border-b-0 last:pb-0">
                <div className="flex items-center justify-between">
                  <span className="px-3 py-1 rounded-xl bg-slate-900 text-white text-xs font-black uppercase">
                    {blockName}
                  </span>
                  <span className="text-xs font-bold text-slate-500 tabular-nums">
                    {bLots.length} lotes &bull; {bLots.filter((l) => l.status === 'Disponible').length} disponibles
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
                  {bLots.map(renderLotCard)}
                </div>
              </div>
            ))
          ) : (
            <div className="py-12 text-center text-sm text-slate-400 font-medium">
              No hay lotes para mostrar en {currentUrb.name} con los filtros actuales.
            </div>
          )}
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 space-y-5">
          {[
            { title: 'Sobre Avenida Principal', items: lotsByLocation.avenueLots },
            { title: 'En Esquina (Doble Frente)', items: lotsByLocation.cornerLots },
            { title: 'Calle Interna / En Medio', items: lotsByLocation.middleLots },
            { title: 'Pasaje / Sin Salida a Avenida', items: lotsByLocation.noExitLots },
          ].map(
            (group) =>
              group.items.length > 0 && (
                <div key={group.title} className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-black uppercase tracking-wider text-slate-800">
                      {group.title}
                    </h3>
                    <span className="text-xs font-bold text-slate-500 tabular-nums">
                      {group.items.length} terrenos
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
                    {group.items.map(renderLotCard)}
                  </div>
                </div>
              )
          )}
          {filteredLots.length === 0 && (
            <div className="py-12 text-center text-sm text-slate-400 font-medium">
              No hay lotes para mostrar en {currentUrb.name}.
            </div>
          )}
        </div>
      )}

      {/* 5. FULL-WIDTH INTEGRATED TABLE (TERRENOS + COMPRADORES + PLANES DE PAGO) */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
        <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-black text-slate-900">
              Listado de Terrenos, Compradores y Planes de Pago
            </h2>
            <p className="text-xs text-slate-500">
              Haz clic en cualquier terreno para ver su ficha completa, datos del comprador (CI / WhatsApp) y plan de pagos.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Buscar lote, manzano, comprador o CI..."
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
              />
            </div>

            <select
              value={selectedBlock}
              onChange={(e) => {
                setSelectedBlock(e.target.value);
                setCurrentPage(1);
              }}
              className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 cursor-pointer"
            >
              {blocks.map((blk) => (
                <option key={blk} value={blk}>
                  {blk === 'Todos' ? 'Todos los manzanos' : blk}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 cursor-pointer"
            >
              <option value="Todos">Todos los estados ({urbLots.length})</option>
              <option value="Disponible">Disponibles ({stats.disponibles})</option>
              <option value="Reservado">Reservados ({stats.reservados})</option>
              <option value="Vendido">Vendidos ({stats.vendidos})</option>
              <option value="En Moratoria">En Moratoria ({stats.moratoria})</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[10px] font-black text-slate-500 uppercase tracking-wider">
                <th className="py-3 px-4">Lote / Manzano</th>
                <th className="py-3 px-4">Superficie &amp; Vía</th>
                <th className="py-3 px-4">Precio Individual</th>
                <th className="py-3 px-4">Comprador / CI</th>
                <th className="py-3 px-4">Estado</th>
                <th className="py-3 px-4 text-center">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paginatedLots.length > 0 ? (
                paginatedLots.map((lot) => {
                  const sale = getSaleForLot(lot);
                  const locBadge = getLocationBadge(lot);
                  const priceUsd = lot.priceUsd > 0 ? lot.priceUsd : Math.round((lot.priceBs || 0) / safeRate);
                  const priceBs = lot.priceBs > 0 ? lot.priceBs : Math.round(priceUsd * safeRate);
                  const cur = lot.currency || 'Bs.';

                  return (
                    <tr
                      key={lot.id}
                      onClick={() => handleOpenLotDetail(lot)}
                      className="hover:bg-emerald-50/40 cursor-pointer transition-colors"
                    >
                      <td className="py-3 px-4">
                        <p className="font-black text-slate-900 text-sm">{lot.lotNumber}</p>
                        <span className="inline-block text-[11px] font-bold text-emerald-900 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 mt-0.5">
                          {lot.block}
                        </span>
                      </td>

                      <td className="py-3 px-4">
                        <p className="font-black text-slate-900 tabular-nums">
                          {lot.surface} m²{' '}
                          <span className="font-normal text-slate-500">
                            ({lot.front}×{lot.depth}m)
                          </span>
                        </p>
                        <span className={`inline-block mt-1 px-2 py-0.5 rounded border text-[10px] font-bold ${locBadge.cls}`}>
                          {locBadge.label}
                        </span>
                      </td>

                      <td className="py-3 px-4 tabular-nums">
                        <p className="font-black text-emerald-950 text-sm">
                          {cur === '$us.'
                            ? `$us. ${priceUsd.toLocaleString('es-BO')}`
                            : `Bs. ${priceBs.toLocaleString('es-BO')}`}
                        </p>
                        <p className="text-[11px] text-slate-500 font-semibold">
                          {cur === '$us.'
                            ? `≈ Bs. ${priceBs.toLocaleString('es-BO')}`
                            : `≈ $us. ${priceUsd.toLocaleString('es-BO')}`}
                        </p>
                      </td>

                      <td className="py-3 px-4">
                        {sale ? (
                          <div className="min-w-0">
                            <p className="font-bold text-slate-900 wrap-anywhere">{sale.clientName}</p>
                            <p className="text-[11px] text-slate-500 tabular-nums">
                              CI: {sale.clientCI} &bull; Saldo: {sale.currency} {sale.pendingBalance.toLocaleString('es-BO')}
                            </p>
                          </div>
                        ) : lot.buyerName ? (
                          <p className="font-bold text-slate-800 wrap-anywhere">{lot.buyerName}</p>
                        ) : (
                          <span className="text-slate-400 italic">Disponible sin comprador</span>
                        )}
                      </td>

                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                            lot.status === 'Disponible'
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                              : lot.status === 'Reservado'
                                ? 'bg-amber-50 text-amber-800 border-amber-300'
                                : lot.status === 'En Moratoria'
                                  ? 'bg-rose-50 text-rose-800 border-rose-300'
                                  : 'bg-slate-100 text-slate-700 border-slate-300'
                          }`}
                        >
                          {lot.status}
                        </span>
                      </td>

                      <td className="py-3 px-4 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleOpenLotDetail(lot);
                            }}
                            className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                            title="Ver ficha, comprador y plan de pagos"
                          >
                            <Eye className="w-3.5 h-3.5 text-emerald-700" />
                            <span>Detalle</span>
                          </button>

                          {sale && onOpenPaymentPlan && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onOpenPaymentPlan(sale);
                              }}
                              className="px-2.5 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-950 border border-amber-300 font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                              title="Abrir plan de pagos"
                            >
                              <Landmark className="w-3.5 h-3.5" />
                              <span>Plan</span>
                            </button>
                          )}

                          {canManageUrbanizations && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setEditingLot(lot);
                                setIsLotModalOpen(true);
                              }}
                              className="p-1.5 rounded-xl border border-slate-200 hover:bg-slate-100 text-slate-600 cursor-pointer"
                              title="Editar precio o datos del lote"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                          )}

                          {lot.status === 'Disponible' && canCreateSales && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onSelectLotForSale(lot, currentUrb);
                              }}
                              className="px-2.5 py-1.5 rounded-xl bg-[#0e3d2b] hover:bg-[#07241a] text-white font-black text-[11px] inline-flex items-center gap-1 cursor-pointer"
                            >
                              <ShoppingBag className="w-3.5 h-3.5 text-amber-300" />
                              <span>Vender</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-400 font-medium">
                    No se encontraron terrenos registrados en {currentUrb.name}.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="p-3 sm:px-5 border-t border-slate-200 bg-slate-50/50 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-600">
          <p className="font-semibold tabular-nums">
            Mostrando <strong>{paginatedLots.length > 0 ? (currentPage - 1) * pageSize + 1 : 0}</strong> a{' '}
            <strong>{Math.min(currentPage * pageSize, filteredLots.length)}</strong> de{' '}
            <strong>{filteredLots.length}</strong> terrenos
          </p>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={currentPage === 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className="w-8 h-8 rounded-xl border border-slate-200 bg-white flex items-center justify-center disabled:opacity-30 cursor-pointer hover:bg-slate-100"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-3 py-1 bg-white border border-slate-200 rounded-xl font-black text-slate-900 tabular-nums">
              {currentPage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={currentPage === totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              className="w-8 h-8 rounded-xl border border-slate-200 bg-white flex items-center justify-center disabled:opacity-30 cursor-pointer hover:bg-slate-100"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* INTEGRATED LOT DETAIL MODAL (Terreno + Comprador + Plan de Pagos) */}
      <LotDetailModal
        isOpen={!!detailLot}
        onClose={() => setDetailLotId(null)}
        lot={detailLot}
        urbanization={currentUrb}
        sales={sales}
        clients={clients}
        payments={payments}
        exchangeRate={safeRate}
        canCreateSales={canCreateSales}
        canManageUrbanizations={canManageUrbanizations}
        onSelectForSale={onSelectLotForSale}
        onEditLot={(lot) => {
          setEditingLot(lot);
          setIsLotModalOpen(true);
        }}
        onRevertLot={handleRevertLot}
        onOpenPaymentPlan={onOpenPaymentPlan}
      />

      {/* CREATE / EDIT URBANIZATION MODAL */}
      <CrearCondominioModal
        isOpen={isCondoModalOpen}
        onClose={() => {
          setIsCondoModalOpen(false);
          setEditingUrbanization(null);
        }}
        exchangeRate={safeRate}
        editingUrbanization={editingUrbanization}
        existingLots={editingUrbanization ? lots.filter((l) => l.urbanizationId === editingUrbanization.id) : []}
        onSaveUrbanization={(newUrb, generatedLots) => {
          onAddUrbanization(newUrb, generatedLots);
          setSelectedUrbId(newUrb.id);
          setSelectedBlock('Todos');
          setStatusFilter('Todos');
          setLocationFilter('Todos');
          setSearchQuery('');
          setCurrentPage(1);
          showToast(
            `Urbanización "${newUrb.name}" creada con ${generatedLots?.length || 0} lotes disponibles`
          );
        }}
        onUpdateUrbanizationWithLots={(updatedUrb, nextLots, removedIds) => {
          if (onUpdateUrbanizationWithLots) {
            onUpdateUrbanizationWithLots(updatedUrb, nextLots, removedIds);
          } else if (onUpdateUrbanization) {
            onUpdateUrbanization(updatedUrb);
          }
          showToast(`Urbanización "${updatedUrb.name}" actualizada correctamente`);
        }}
      />

      {/* CREATE MANZANO MODAL */}
      <CrearManzanoModal
        isOpen={isNewManzanoOpen}
        onClose={() => setIsNewManzanoOpen(false)}
        urbanization={currentUrb}
        existingBlocks={blocks}
        exchangeRate={safeRate}
        onSaveManzano={handleAddManzano}
      />

      {/* CREATE / EDIT LOT MODAL */}
      <CrearLoteModal
        isOpen={isLotModalOpen}
        onClose={() => {
          setIsLotModalOpen(false);
          setEditingLot(null);
        }}
        urbanizations={urbanizations}
        currentUrbId={currentUrb.id}
        availableBlocks={blocks}
        exchangeRate={safeRate}
        editingLot={editingLot}
        onSaveLot={(newLot) => {
          onAddLot(newLot);
          setSelectedLotId(newLot.id);
          showToast(`Terreno "${newLot.lotNumber}" creado como Disponible`);
        }}
        onUpdateLot={(updated) => {
          if (onUpdateLot) onUpdateLot(updated);
          setSelectedLotId(updated.id);
          showToast(`Terreno "${updated.lotNumber}" actualizado`);
        }}
      />
    </div>
  );
};
