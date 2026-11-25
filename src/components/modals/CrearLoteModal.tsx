import React, { useState, useEffect } from 'react';
import { X, MapPin, Check, Sparkles, Compass, Navigation, AlertCircle, Lock } from 'lucide-react';
import { Lot, LotStatus, Urbanization, LotLocationType, Currency } from '../../types';
import { FreeSubdivisionMap } from '../maps/FreeSubdivisionMap';
import { metersToLatDeg, metersToLngDeg } from '../../utils/urbanizationGeoLayout';

interface CrearLoteModalProps {
  isOpen: boolean;
  onClose: () => void;
  urbanizations: Urbanization[];
  currentUrbId: string;
  availableBlocks: string[];
  exchangeRate?: number;
  editingLot?: Lot | null;
  onSaveLot: (lot: Lot) => void;
  onUpdateLot?: (lot: Lot) => void;
}

export const CrearLoteModal: React.FC<CrearLoteModalProps> = ({
  isOpen,
  onClose,
  urbanizations,
  currentUrbId,
  availableBlocks,
  exchangeRate = 6.96,
  editingLot = null,
  onSaveLot,
  onUpdateLot,
}) => {
  const isEditMode = Boolean(editingLot);
  const safeRate = exchangeRate > 0 ? exchangeRate : 6.96;

  const [selectedUrbId, setSelectedUrbId] = useState(currentUrbId);
  const [block, setBlock] = useState(availableBlocks[0] || 'Manzano 1');
  const [isCustomBlock, setIsCustomBlock] = useState(false);
  const [customBlockName, setCustomBlockName] = useState('');
  const [lotNumber, setLotNumber] = useState('');
  const [surface, setSurface] = useState<number>(300);
  const [front, setFront] = useState<number>(10);
  const [depth, setDepth] = useState<number>(30);
  const [currency, setCurrency] = useState<Currency>('$us.');
  const [priceBs, setPriceBs] = useState<number>(Math.round(7000 * safeRate));
  const [priceUsd, setPriceUsd] = useState<number>(7000);
  const [status, setStatus] = useState<LotStatus>('Disponible');
  const [buyerName, setBuyerName] = useState('');
  const [latitude, setLatitude] = useState<string>('-17.400000');
  const [longitude, setLongitude] = useState<string>('-66.150000');
  const [isDetectingGps, setIsDetectingGps] = useState(false);

  const [locationType, setLocationType] = useState<LotLocationType>('Avenida Principal');
  const [hasAvenueAccess, setHasAvenueAccess] = useState<boolean>(true);
  const [streetName, setStreetName] = useState<string>('');
  const [cornerStreets, setCornerStreets] = useState<string>('');
  const [formError, setFormError] = useState<string | null>(null);

  const currentUrb = urbanizations.find((u) => u.id === selectedUrbId) || urbanizations[0];
  const isSoldLocked = isEditMode && editingLot?.status === 'Vendido';

  useEffect(() => {
    if (!isOpen) return;
    setFormError(null);

    if (editingLot) {
      setSelectedUrbId(editingLot.urbanizationId);
      setBlock(editingLot.block || 'Manzano 1');
      setIsCustomBlock(false);
      setCustomBlockName('');
      setLotNumber(editingLot.lotNumber);
      setSurface(editingLot.surface || 300);
      setFront(editingLot.front || 10);
      setDepth(editingLot.depth || 30);
      const usdVal =
        editingLot.priceUsd && editingLot.priceUsd > 0
          ? editingLot.priceUsd
          : Math.round((editingLot.priceBs || 0) / safeRate);
      const bsVal =
        editingLot.priceBs && editingLot.priceBs > 0
          ? editingLot.priceBs
          : Math.round(usdVal * safeRate);
      setPriceUsd(usdVal);
      setPriceBs(bsVal);
      setCurrency(editingLot.currency || '$us.');
      setStatus(editingLot.status);
      setBuyerName(editingLot.buyerName || '');
      setLatitude(
        editingLot.latitude !== undefined ? editingLot.latitude.toFixed(6) : '-17.400000'
      );
      setLongitude(
        editingLot.longitude !== undefined ? editingLot.longitude.toFixed(6) : '-66.150000'
      );
      setLocationType(editingLot.locationType || 'En Medio (Calle Interna)');
      setHasAvenueAccess(editingLot.hasAvenueAccess ?? true);
      setStreetName(editingLot.streetName || '');
      setCornerStreets(editingLot.cornerStreets || '');
    } else {
      const validBlocks = availableBlocks.filter((b) => b !== 'Todos');
      setSelectedUrbId(currentUrbId);
      setBlock(validBlocks[0] || 'Manzano 1');
      setIsCustomBlock(false);
      setCustomBlockName('');
      setLotNumber('');
      setSurface(300);
      setFront(10);
      setDepth(30);
      setCurrency('$us.');
      setPriceUsd(7000);
      setPriceBs(Math.round(7000 * safeRate));
      setStatus('Disponible');
      setBuyerName('');
      const urb = urbanizations.find((u) => u.id === currentUrbId);
      if (urb?.latitude && urb?.longitude) {
        const offsetLat = (Math.random() - 0.5) * 0.0025;
        const offsetLng = (Math.random() - 0.5) * 0.0025;
        setLatitude((urb.latitude + offsetLat).toFixed(6));
        setLongitude((urb.longitude + offsetLng).toFixed(6));
      } else {
        setLatitude('-17.400000');
        setLongitude('-66.150000');
      }
      setLocationType('En Medio (Calle Interna)');
      setHasAvenueAccess(true);
      setStreetName(urb?.mainAvenueName || '');
      setCornerStreets('');
    }
  }, [isOpen, editingLot, currentUrbId]);

  const handleLocationTypeChange = (type: LotLocationType) => {
    setLocationType(type);
    if (type === 'Avenida Principal') {
      setHasAvenueAccess(true);
      setStreetName(currentUrb?.mainAvenueName || 'Avenida Principal');
    } else if (type === 'En Esquina') {
      setHasAvenueAccess(true);
      const main = currentUrb?.mainAvenueName || 'Av. Principal';
      const sec = currentUrb?.internalStreets?.[0] || 'Calle 1';
      setCornerStreets(`${main} y ${sec}`);
      setStreetName(main);
    } else if (type === 'En Medio (Calle Interna)') {
      setHasAvenueAccess(false);
      setStreetName(currentUrb?.internalStreets?.[0] || 'Calle Interna');
    } else if (type === 'Sin Salida a Avenida' || type === 'Pasaje') {
      setHasAvenueAccess(false);
      setStreetName('Pasaje Interior (Cul-de-sac / Fondo)');
    }
  };

  if (!isOpen) return null;

  const handlePriceBsChange = (val: number) => {
    const clean = Math.max(0, val);
    setPriceBs(clean);
    setPriceUsd(safeRate > 0 ? Math.round(clean / safeRate) : clean);
    setCurrency('Bs.');
  };

  const handlePriceUsdChange = (val: number) => {
    const clean = Math.max(0, val);
    setPriceUsd(clean);
    setPriceBs(Math.round(clean * safeRate));
    setCurrency('$us.');
  };

  const handleGetGps = () => {
    if ('geolocation' in navigator) {
      setIsDetectingGps(true);
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setLatitude(pos.coords.latitude.toFixed(6));
          setLongitude(pos.coords.longitude.toFixed(6));
          setIsDetectingGps(false);
        },
        () => {
          setIsDetectingGps(false);
          if (currentUrb?.latitude && currentUrb?.longitude) {
            setLatitude(currentUrb.latitude.toFixed(6));
            setLongitude(currentUrb.longitude.toFixed(6));
          }
        },
        { timeout: 7000 }
      );
    }
  };

  const handleUseUrbCoords = () => {
    if (currentUrb?.latitude && currentUrb?.longitude) {
      const offsetLat = (Math.random() - 0.5) * 0.002;
      const offsetLng = (Math.random() - 0.5) * 0.002;
      setLatitude((currentUrb.latitude + offsetLat).toFixed(6));
      setLongitude((currentUrb.longitude + offsetLng).toFixed(6));
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!lotNumber.trim()) {
      setFormError('Por favor indica el número o código de lote.');
      return;
    }

    const finalBlock =
      isCustomBlock && customBlockName.trim() ? customBlockName.trim() : block;
    const safeStatus: LotStatus = isSoldLocked
      ? 'Vendido'
      : !isEditMode
      ? status === 'Vendido'
        ? 'Disponible'
        : status
      : status;

    const payload: Lot = {
      ...(editingLot || {}),
      id: editingLot?.id || `L-${Date.now().toString().slice(-4)}`,
      lotNumber: lotNumber.trim(),
      block: finalBlock || 'Manzano 1',
      urbanizationId: selectedUrbId,
      urbanizationName: currentUrb?.name,
      surface: Number(surface) || 300,
      front: Number(front) || 10,
      depth: Number(depth) || 30,
      priceBs: Math.max(0, Number(priceBs) || 0),
      priceUsd: Math.max(0, Number(priceUsd) || 0),
      currency,
      status: safeStatus,
      buyerName:
        safeStatus === 'Vendido' ||
        safeStatus === 'Reservado' ||
        safeStatus === 'En Moratoria'
          ? buyerName.trim() || editingLot?.buyerName
          : undefined,
      latitude: Number(latitude) || -17.4,
      longitude: Number(longitude) || -66.15,
      locationType,
      hasAvenueAccess,
      streetName: streetName.trim() || undefined,
      cornerStreets:
        locationType === 'En Esquina' ? cornerStreets.trim() || undefined : undefined,
    };

    if (isEditMode && onUpdateLot) {
      onUpdateLot(payload);
    } else {
      onSaveLot(payload);
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/60 backdrop-blur-xs">
      <div className="bg-white w-full max-w-2xl rounded-2xl sm:rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[94vh]">
        {/* Header */}
        <div className="bg-[#072a1b] text-white p-4 sm:p-5 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-white/10 flex items-center justify-center text-amber-300 shrink-0">
              <MapPin className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold truncate">
                {isEditMode
                  ? `Editar Lote: ${editingLot?.lotNumber}`
                  : 'Agregar Lote de Terreno'}
              </h2>
              <p className="text-xs text-emerald-200/80 truncate">
                Urbanización: <span className="font-semibold text-white">{currentUrb?.name}</span>
              </p>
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

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-4 sm:p-6 overflow-y-auto space-y-4 text-xs">
          {formError && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl font-bold text-rose-800 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          {/* Condominio y Manzano */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-700 font-semibold mb-1">Urbanización *</label>
              <select
                value={selectedUrbId}
                disabled={isEditMode}
                onChange={(e) => setSelectedUrbId(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-800 disabled:opacity-75"
              >
                {urbanizations.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} ({u.city})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-slate-700 font-semibold">Manzano *</label>
                {!isSoldLocked && (
                  <button
                    type="button"
                    onClick={() => setIsCustomBlock(!isCustomBlock)}
                    className="text-[11px] font-semibold text-emerald-700 hover:underline cursor-pointer"
                  >
                    {isCustomBlock ? 'Seleccionar existente' : '+ Crear nuevo'}
                  </button>
                )}
              </div>

              {isCustomBlock ? (
                <input
                  type="text"
                  placeholder="Ej. Manzano 7"
                  value={customBlockName}
                  onChange={(e) => setCustomBlockName(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                />
              ) : (
                <select
                  value={block}
                  disabled={isSoldLocked}
                  onChange={(e) => setBlock(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-medium text-slate-800 disabled:opacity-75"
                >
                  {availableBlocks.filter((b) => b !== 'Todos').length > 0 ? (
                    availableBlocks
                      .filter((b) => b !== 'Todos')
                      .map((b) => (
                        <option key={b} value={b}>
                          {b}
                        </option>
                      ))
                  ) : (
                    <option value="Manzano 1">Manzano 1</option>
                  )}
                </select>
              )}
            </div>
          </div>

          {/* Número de lote y Estado */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100">
            <div>
              <label className="block text-slate-700 font-semibold mb-1">Número de Lote *</label>
              <input
                type="text"
                required
                placeholder="Ej. Lote 21"
                value={lotNumber}
                onChange={(e) => setLotNumber(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              />
            </div>

            <div>
              <label className="block text-slate-700 font-semibold mb-1">Estado del Lote</label>
              <select
                value={status}
                disabled={isSoldLocked}
                onChange={(e) => setStatus(e.target.value as LotStatus)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-800 cursor-pointer disabled:opacity-75"
              >
                <option value="Disponible">Disponible (En venta)</option>
                <option value="Reservado">Reservado</option>
                {isSoldLocked && <option value="Vendido">Vendido (Con venta registrada)</option>}
                {isEditMode && <option value="En Moratoria">En Moratoria (Por revertir)</option>}
              </select>
              {!isEditMode && (
                <p className="text-[10px] text-slate-500 mt-1">
                  El estado Vendido solo se asigna al registrar una venta real.
                </p>
              )}
              {isSoldLocked && (
                <p className="text-[10px] text-amber-700 font-bold mt-1 flex items-center gap-1">
                  <Lock className="w-3 h-3" />
                  Estado bloqueado por venta activa.
                </p>
              )}
            </div>
          </div>

          {status !== 'Disponible' && (
            <div className="p-3 bg-amber-50 rounded-xl border border-amber-200">
              <label className="block text-slate-700 font-semibold mb-1">
                {status === 'En Moratoria'
                  ? 'Nombre del Titular en Mora'
                  : 'Nombre del Titular / Comprador'}
              </label>
              <input
                type="text"
                placeholder="Ej. Patricia Mendoza"
                value={buyerName}
                readOnly={isSoldLocked}
                onChange={(e) => setBuyerName(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-amber-300 rounded-xl text-slate-800"
              />
            </div>
          )}

          {/* Ubicación Vial */}
          <div className="pt-2 p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 font-bold text-slate-900">
                <Navigation className="w-4 h-4 text-emerald-700" />
                <span>Ubicación Vial</span>
              </div>
              <span className="text-[11px] font-semibold text-slate-600">
                {hasAvenueAccess ? 'Con salida directa a Avenida' : 'Calle interna / Pasaje'}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <button
                type="button"
                onClick={() => handleLocationTypeChange('Avenida Principal')}
                className={`p-2 rounded-xl border text-center cursor-pointer ${
                  locationType === 'Avenida Principal'
                    ? 'bg-emerald-100 border-emerald-600 text-emerald-950 font-bold'
                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-100'
                }`}
              >
                <span className="block text-xs">En Avenida</span>
              </button>

              <button
                type="button"
                onClick={() => handleLocationTypeChange('En Esquina')}
                className={`p-2 rounded-xl border text-center cursor-pointer ${
                  locationType === 'En Esquina'
                    ? 'bg-amber-100 border-amber-600 text-amber-950 font-bold'
                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-100'
                }`}
              >
                <span className="block text-xs">En Esquina</span>
              </button>

              <button
                type="button"
                onClick={() => handleLocationTypeChange('En Medio (Calle Interna)')}
                className={`p-2 rounded-xl border text-center cursor-pointer ${
                  locationType === 'En Medio (Calle Interna)'
                    ? 'bg-blue-100 border-blue-600 text-blue-950 font-bold'
                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-100'
                }`}
              >
                <span className="block text-xs">Calle Interna</span>
              </button>

              <button
                type="button"
                onClick={() => handleLocationTypeChange('Sin Salida a Avenida')}
                className={`p-2 rounded-xl border text-center cursor-pointer ${
                  locationType === 'Sin Salida a Avenida' || locationType === 'Pasaje'
                    ? 'bg-orange-100 border-orange-600 text-orange-950 font-bold'
                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-100'
                }`}
              >
                <span className="block text-xs">Pasaje</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  Nombre de Vía o Avenida
                </label>
                <input
                  type="text"
                  value={streetName}
                  onChange={(e) => setStreetName(e.target.value)}
                  placeholder="Ej. Av. Principal o Calle 2"
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-slate-800"
                />
              </div>

              {locationType === 'En Esquina' ? (
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    Intersección (Esquina)
                  </label>
                  <input
                    type="text"
                    value={cornerStreets}
                    onChange={(e) => setCornerStreets(e.target.value)}
                    placeholder="Ej. Av. Principal y Calle 1"
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-slate-800 font-medium"
                  />
                </div>
              ) : (
                <div className="flex items-center gap-2 pt-5">
                  <label className="flex items-center gap-2 cursor-pointer font-bold text-slate-800 text-xs">
                    <input
                      type="checkbox"
                      checked={hasAvenueAccess}
                      onChange={(e) => setHasAvenueAccess(e.target.checked)}
                      className="w-4 h-4 text-emerald-700 rounded border-slate-300 cursor-pointer"
                    />
                    <span>Salida vehicular directa a Avenida</span>
                  </label>
                </div>
              )}
            </div>
          </div>

          {/* Dimensiones */}
          <div className="pt-2 border-t border-slate-100">
            <h3 className="font-bold text-slate-800 uppercase tracking-wider mb-2">
              Dimensiones del Lote
            </h3>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-slate-700 font-semibold mb-1">Superficie (m²) *</label>
                <input
                  type="number"
                  required
                  step="0.1"
                  value={surface}
                  onChange={(e) => setSurface(Number(e.target.value))}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-900 tabular-nums"
                />
              </div>
              <div>
                <label className="block text-slate-700 font-semibold mb-1">Frente (m)</label>
                <input
                  type="number"
                  step="0.1"
                  value={front}
                  onChange={(e) => setFront(Number(e.target.value))}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl tabular-nums"
                />
              </div>
              <div>
                <label className="block text-slate-700 font-semibold mb-1">Fondo (m)</label>
                <input
                  type="number"
                  step="0.1"
                  value={depth}
                  onChange={(e) => setDepth(Number(e.target.value))}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl tabular-nums"
                />
              </div>
            </div>
          </div>

          {/* Precios Individuales con Conversión $us <-> Bs */}
          <div className="pt-2 border-t border-slate-100">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <h3 className="font-bold text-slate-800 uppercase tracking-wider">
                Precio Individual del Lote (T.C. {safeRate.toFixed(2)})
              </h3>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value as Currency)}
                className="px-2.5 py-1 bg-slate-100 border border-slate-300 rounded-lg font-bold text-slate-800"
              >
                <option value="$us.">Moneda base: $us.</option>
                <option value="Bs.">Moneda base: Bs.</option>
              </select>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  Precio en Dólares ($us.)
                </label>
                <input
                  type="number"
                  min="0"
                  step="10"
                  value={priceUsd}
                  onChange={(e) => handlePriceUsdChange(Number(e.target.value))}
                  className="w-full px-3 py-2 bg-emerald-50/70 border border-emerald-300 rounded-xl font-black text-emerald-950 tabular-nums"
                />
              </div>
              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  Precio en Bolivianos (Bs.) *
                </label>
                <input
                  type="number"
                  required
                  min="0"
                  step="50"
                  value={priceBs}
                  onChange={(e) => handlePriceBsChange(Number(e.target.value))}
                  className="w-full px-3 py-2 bg-amber-50/70 border border-amber-300 rounded-xl font-extrabold text-slate-900 tabular-nums"
                />
              </div>
            </div>
          </div>

          {/* GPS + Mapa Interactivo */}
          <div className="pt-2 bg-emerald-50/50 p-3.5 rounded-xl border border-emerald-100 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <h3 className="font-bold text-slate-900 flex items-center gap-1.5 text-xs">
                <Compass className="w-4 h-4 text-emerald-800" />
                Coordenadas Geográficas del Lote (Latitud / Longitud)
              </h3>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleUseUrbCoords}
                  className="px-2.5 py-1 bg-white hover:bg-slate-50 text-slate-700 font-semibold rounded-lg border border-slate-200 text-[11px] cursor-pointer"
                >
                  Usar centro urbanización
                </button>
                <button
                  type="button"
                  onClick={handleGetGps}
                  disabled={isDetectingGps}
                  className="px-2.5 py-1 bg-emerald-800 hover:bg-emerald-900 text-white font-semibold rounded-lg text-[11px] flex items-center gap-1 cursor-pointer"
                >
                  <Sparkles className="w-3 h-3 text-amber-300" />
                  <span>{isDetectingGps ? 'Detectando...' : 'GPS actual'}</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-700 font-semibold mb-1">Latitud</label>
                <input
                  type="text"
                  value={latitude}
                  onChange={(e) => setLatitude(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl font-mono text-slate-900 text-xs tabular-nums"
                />
              </div>
              <div>
                <label className="block text-slate-700 font-semibold mb-1">Longitud</label>
                <input
                  type="text"
                  value={longitude}
                  onChange={(e) => setLongitude(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl font-mono text-slate-900 text-xs tabular-nums"
                />
              </div>
            </div>

            {(() => {
              const pLat = parseFloat(latitude);
              const pLng = parseFloat(longitude);
              const safeLat = Number.isFinite(pLat) ? pLat : currentUrb?.latitude ?? -17.3935;
              const safeLng = Number.isFinite(pLng) ? pLng : currentUrb?.longitude ?? -66.157;
              const halfF = metersToLngDeg((Number(front) || 10) / 2, safeLat);
              const halfD = metersToLatDeg((Number(depth) || 25) / 2);
              return (
                <FreeSubdivisionMap
                  center={[safeLat, safeLng]}
                  urbanizationName={currentUrb?.name || 'Urbanización'}
                  lots={[
                    {
                      id: editingLot?.id || 'NEW-LOT',
                      lotNumber: lotNumber.trim() || 'Lote Nuevo',
                      block: isCustomBlock && customBlockName.trim() ? customBlockName.trim() : block,
                      surface: Number(surface) || 300,
                      priceLabel:
                        currency === '$us.'
                          ? `$us. ${priceUsd.toLocaleString('es-BO')}`
                          : `Bs. ${priceBs.toLocaleString('es-BO')}`,
                      status,
                      center: [safeLat, safeLng],
                      polygon: [
                        [safeLat + halfD, safeLng - halfF],
                        [safeLat + halfD, safeLng + halfF],
                        [safeLat - halfD, safeLng + halfF],
                        [safeLat - halfD, safeLng - halfF],
                      ],
                    },
                  ]}
                  selectedLotId={editingLot?.id || 'NEW-LOT'}
                  onMapClick={(nextLat, nextLng) => {
                    setLatitude(nextLat.toFixed(6));
                    setLongitude(nextLng.toFixed(6));
                  }}
                  clickHint="Haz clic en el mapa para fijar Latitud y Longitud del lote"
                  heightClass="h-[210px]"
                  zoom={18}
                />
              );
            })()}
          </div>

          {/* Botones */}
          <div className="pt-3 border-t border-slate-100 flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={onClose}
              className="w-full sm:w-auto px-4 py-2.5 border border-slate-200 rounded-xl font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer text-center"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="w-full sm:w-auto px-5 py-2.5 bg-[#0d3f2b] hover:bg-[#072a1c] text-white font-bold rounded-xl shadow-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Check className="w-4 h-4 text-amber-300" />
              <span>{isEditMode ? 'Guardar Cambios' : 'Guardar Lote'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
