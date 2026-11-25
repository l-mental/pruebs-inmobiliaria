import React, { useState, useEffect, useMemo } from 'react';
import { X, FilePlus, Check, Sparkles, Compass, AlertCircle } from 'lucide-react';
import { Sale, Urbanization, PaymentModality, Client, Property, Lot, Currency, Installment } from '../../types';

interface RegistrarVentaModalProps {
  isOpen: boolean;
  onClose: () => void;
  urbanizations: Urbanization[];
  onSaveSale: (sale: Sale, matchedLotId?: string) => void;
  clients?: Client[];
  properties?: Property[];
  lots?: Lot[];
  sales?: Sale[];
  exchangeRate?: number;
  initialLotData?: {
    lotId?: string;
    clientName?: string;
    clientCI?: string;
    clientPhone?: string;
    lotNumber: string;
    block?: string;
    urbanizationName: string;
    priceBs: number;
    priceUsd?: number;
    currency?: Currency;
    surface: number;
    latitude?: number;
    longitude?: number;
  };
}

export const RegistrarVentaModal: React.FC<RegistrarVentaModalProps> = ({
  isOpen,
  onClose,
  urbanizations,
  onSaveSale,
  clients = [],
  properties = [],
  lots = [],
  sales = [],
  exchangeRate = 6.96,
  initialLotData,
}) => {
  const safeGlobalRate = exchangeRate > 0 ? exchangeRate : 6.96;

  const [selectedLotId, setSelectedLotId] = useState<string | undefined>(initialLotData?.lotId);
  const [clientName, setClientName] = useState(initialLotData?.clientName || '');
  const [clientCI, setClientCI] = useState(initialLotData?.clientCI || '');
  const [clientPhone, setClientPhone] = useState(initialLotData?.clientPhone || '');
  const [urbanization, setUrbanization] = useState(
    initialLotData?.urbanizationName || urbanizations[0]?.name || ''
  );
  const [lot, setLot] = useState(initialLotData?.lotNumber || '');
  const [block, setBlock] = useState(initialLotData?.block || 'Manzano 1');
  const [surface, setSurface] = useState(
    initialLotData?.surface ? `${initialLotData.surface} m²` : '300 m²'
  );
  const [modality, setModality] = useState<PaymentModality>('Contado');
  const [currency, setCurrency] = useState<Currency>('Bs.');
  const [saleExchangeRate, setSaleExchangeRate] = useState<number>(safeGlobalRate);
  const [amount, setAmount] = useState<number>(initialLotData?.priceBs || 45000);
  const [initialPayment, setInitialPayment] = useState<number>(9000);
  const [installmentsCount, setInstallmentsCount] = useState<number>(12);
  const [sellerName, setSellerName] = useState('Carlos Ruiz');
  const [observations, setObservations] = useState('');
  const [latitude, setLatitude] = useState<string>(
    initialLotData?.latitude?.toString() || '-17.543740'
  );
  const [longitude, setLongitude] = useState<string>(
    initialLotData?.longitude?.toString() || '-65.986330'
  );
  const [isDetectingGps, setIsDetectingGps] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const availableLotsForUrb = useMemo(() => {
    const matchedUrb = urbanizations.find((u) => u.name === urbanization);
    return lots.filter(
      (l) =>
        (l.status === 'Disponible' || l.status === 'Reservado') &&
        (l.urbanizationName === urbanization ||
          (matchedUrb && l.urbanizationId === matchedUrb.id))
    );
  }, [lots, urbanization, urbanizations]);

  useEffect(() => {
    if (!isOpen) return;
    setFormError(null);
    setSaleExchangeRate(safeGlobalRate);

    if (initialLotData) {
      setSelectedLotId(initialLotData.lotId);
      setClientName(initialLotData.clientName || '');
      setClientCI(initialLotData.clientCI || '');
      setClientPhone(initialLotData.clientPhone || '');
      if (initialLotData.urbanizationName) setUrbanization(initialLotData.urbanizationName);
      if (initialLotData.lotNumber) setLot(initialLotData.lotNumber);
      if (initialLotData.block) setBlock(initialLotData.block);
      const initCurr = initialLotData.currency || 'Bs.';
      setCurrency(initCurr);
      const initAmt =
        initCurr === '$us.'
          ? initialLotData.priceUsd || Math.round(initialLotData.priceBs / safeGlobalRate)
          : initialLotData.priceBs;
      setAmount(initAmt || 0);
      setInitialPayment(Math.round((initAmt || 0) * 0.2));
      if (initialLotData.surface) setSurface(`${initialLotData.surface} m²`);
      if (initialLotData.latitude) setLatitude(initialLotData.latitude.toString());
      if (initialLotData.longitude) setLongitude(initialLotData.longitude.toString());
    } else {
      const defaultUrbName = urbanizations[0]?.name || '';
      setUrbanization(defaultUrbName);
      const defaultUrb = urbanizations[0];
      const firstAvail = lots.find(
        (l) =>
          (l.status === 'Disponible' || l.status === 'Reservado') &&
          (l.urbanizationId === defaultUrb?.id || l.urbanizationName === defaultUrbName)
      );
      if (firstAvail) {
        setSelectedLotId(firstAvail.id);
        setLot(firstAvail.lotNumber);
        setBlock(firstAvail.block);
        setSurface(`${firstAvail.surface} m²`);
        const curr = firstAvail.currency || 'Bs.';
        setCurrency(curr);
        const amt =
          curr === '$us.'
            ? firstAvail.priceUsd || Math.round(firstAvail.priceBs / safeGlobalRate)
            : firstAvail.priceBs;
        setAmount(amt);
        setInitialPayment(Math.round(amt * 0.2));
        if (firstAvail.latitude) setLatitude(firstAvail.latitude.toString());
        if (firstAvail.longitude) setLongitude(firstAvail.longitude.toString());
      } else {
        setSelectedLotId(undefined);
        setLot('');
        setBlock('Manzano 1');
        setCurrency('Bs.');
        setAmount(45000);
        setInitialPayment(9000);
        if (defaultUrb?.latitude && defaultUrb?.longitude) {
          setLatitude(defaultUrb.latitude.toString());
          setLongitude(defaultUrb.longitude.toString());
        }
      }
      setClientName('');
      setClientCI('');
      setClientPhone('');
      setObservations('');
    }
  }, [initialLotData, isOpen]);

  if (!isOpen) return null;

  const activeRate = saleExchangeRate > 0 ? saleExchangeRate : safeGlobalRate;
  const equivalentAmount =
    currency === 'Bs.'
      ? Math.round(amount / activeRate)
      : Math.round(amount * activeRate);

  const handleCurrencySwitch = (nextCurrency: Currency) => {
    if (nextCurrency === currency) return;
    const convertedAmount =
      nextCurrency === 'Bs.'
        ? Math.round(amount * activeRate)
        : Math.round(amount / activeRate);
    const convertedInitial =
      nextCurrency === 'Bs.'
        ? Math.round(initialPayment * activeRate)
        : Math.round(initialPayment / activeRate);
    setCurrency(nextCurrency);
    setAmount(convertedAmount);
    setInitialPayment(convertedInitial);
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
          const currentU = urbanizations.find((u) => u.name === urbanization) || urbanizations[0];
          if (currentU?.latitude && currentU?.longitude) {
            setLatitude(currentU.latitude.toString());
            setLongitude(currentU.longitude.toString());
          }
        },
        { timeout: 7000 }
      );
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!clientName.trim() || !clientCI.trim()) {
      setFormError('Por favor completa el nombre completo y el Carnet de Identidad (CI) del comprador.');
      return;
    }

    if (!lot.trim() || !urbanization.trim()) {
      setFormError('Selecciona una urbanización y especifica el lote a vender.');
      return;
    }

    if (Number(amount) <= 0) {
      setFormError('El precio total acordado debe ser mayor a 0.');
      return;
    }

    // Check duplicate active sale or already-sold lot
    const norm = (val: string) => val.trim().toLowerCase().replace(/^lote\s+/i, '');
    const targetUrb = urbanizations.find(
      (u) => u.name.toLowerCase() === urbanization.toLowerCase()
    );
    const matchedLotObj = selectedLotId
      ? lots.find((l) => l.id === selectedLotId)
      : lots.find(
          (l) =>
            (l.urbanizationId === targetUrb?.id ||
              (l.urbanizationName || '').toLowerCase() === urbanization.toLowerCase()) &&
            (!block.trim() || l.block.trim().toLowerCase() === block.trim().toLowerCase()) &&
            norm(l.lotNumber) === norm(lot)
        );

    if (matchedLotObj && matchedLotObj.status === 'Vendido') {
      setFormError(
        `El terreno ${matchedLotObj.lotNumber} (${matchedLotObj.block}) ya figura como VENDIDO y no puede venderse nuevamente.`
      );
      return;
    }

    const duplicateSale = sales.find((s) => {
      if (s.status === 'Cancelada') return false;
      if (matchedLotObj && s.lotId && s.lotId === matchedLotObj.id) return true;
      return (
        s.urbanization.trim().toLowerCase() === urbanization.trim().toLowerCase() &&
        (s.block || '').trim().toLowerCase() === block.trim().toLowerCase() &&
        norm(s.lot) === norm(lot)
      );
    });

    if (duplicateSale) {
      setFormError(
        `Ya existe una venta activa (${duplicateSale.id}) para ${lot} en ${urbanization}.`
      );
      return;
    }

    const newSaleId = `V-${Date.now().toString().slice(-4)}`;
    const today = new Date();
    const formattedDate = `${today.getDate().toString().padStart(2, '0')}/${(today.getMonth() + 1)
      .toString()
      .padStart(2, '0')}/${today.getFullYear()}`;

    const totalNum = Math.round(Number(amount));
    const safeInitial =
      modality === 'Contado'
        ? totalNum
        : Math.min(totalNum, Math.max(0, Math.round(Number(initialPayment) || 0)));
    const safePlazo =
      modality === 'Contado' ? 1 : Math.max(1, Math.round(Number(installmentsCount) || 12));
    const financed = Math.max(0, totalNum - safeInitial);

    let generatedInstallments: Installment[] | undefined = undefined;
    if (modality === 'Crédito') {
      const monthly = safePlazo > 0 ? Math.round(financed / safePlazo) : financed;
      let remaining = financed;
      generatedInstallments = Array.from({ length: safePlazo }, (_, idx) => {
        const num = idx + 1;
        const dueDateObj = new Date(today.getFullYear(), today.getMonth() + num, 10);
        const dueStr = `${dueDateObj.getDate().toString().padStart(2, '0')}/${(
          dueDateObj.getMonth() + 1
        )
          .toString()
          .padStart(2, '0')}/${dueDateObj.getFullYear()}`;
        const cuotaAmt = num === safePlazo ? remaining : Math.min(remaining, monthly);
        remaining = Math.max(0, remaining - cuotaAmt);
        return {
          id: `${newSaleId}-C${num}`,
          number: num,
          dueDate: dueStr,
          amount: cuotaAmt,
          status: 'Pendiente' as const,
        };
      });
    }

    const priceUsdSnapshot =
      currency === '$us.' ? totalNum : Math.round(totalNum / activeRate);

    const newSale: Sale = {
      id: newSaleId,
      date: formattedDate,
      clientId: `C-${Date.now().toString().slice(-4)}`,
      clientName: clientName.trim(),
      clientCI: clientCI.trim(),
      clientPhone: clientPhone.trim() || '71234567',
      urbanization: urbanization.trim(),
      lot: lot.trim(),
      lotId: matchedLotObj?.id || selectedLotId,
      block: block.trim() || 'Manzano 1',
      surface: surface.trim() || '300 m²',
      modality,
      amount: totalNum,
      currency,
      exchangeRate: activeRate,
      priceUsd: priceUsdSnapshot,
      initialPayment: safeInitial,
      installmentsCount: safePlazo,
      status: modality === 'Contado' ? 'Concretada' : 'En proceso',
      sellerId: 'S-001',
      sellerName,
      observations: observations || `Venta registrada bajo modalidad ${modality}.`,
      image:
        targetUrb?.image ||
        'https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=600&q=80',
      totalPaid: safeInitial,
      pendingBalance: financed,
      installments: generatedInstallments,
      latitude: parseFloat(latitude) || -17.54374,
      longitude: parseFloat(longitude) || -65.98633,
    };

    onSaveSale(newSale, matchedLotObj?.id || selectedLotId);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/60 backdrop-blur-xs">
      <div className="bg-white w-full max-w-2xl rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[92vh]">
        {/* Modal Header */}
        <div className="bg-[#072a1b] text-white p-4 sm:p-5 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center text-amber-300 shrink-0">
              <FilePlus className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold truncate">Registrar Nueva Venta</h2>
              <p className="text-xs text-emerald-200/80 truncate">
                Precio acordado, moneda, tipo de cambio histórico y plan de pagos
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

        {/* Modal Body */}
        <form onSubmit={handleSubmit} className="p-4 sm:p-6 overflow-y-auto space-y-4 text-xs">
          {formError && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl font-bold text-rose-800 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          {/* AUTOCOMPLETAR CLIENTE / PROPIEDAD */}
          <div className="p-3 bg-emerald-50/70 rounded-xl border border-emerald-200/80 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-extrabold text-emerald-950 text-xs">
                Carga rápida de Comprador / Propiedad
              </span>
            </div>

            {clientName && (
              <div className="flex items-center gap-2 px-3 py-1.5 bg-emerald-100 border border-emerald-300 rounded-lg text-emerald-900 font-extrabold text-[11px]">
                <Check className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                <span className="truncate">
                  Comprador: <strong>{clientName}</strong> {clientCI ? `(CI: ${clientCI})` : ''}
                </span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {clients.length > 0 && (
                <div>
                  <label className="block text-[10.5px] font-bold text-slate-700 mb-0.5">
                    Seleccionar Cliente Existente:
                  </label>
                  <select
                    onChange={(e) => {
                      const selected = clients.find((c) => c.id === e.target.value);
                      if (selected) {
                        setClientName(selected.name);
                        setClientCI(selected.ci);
                        setClientPhone(selected.phone);
                      }
                    }}
                    defaultValue=""
                    className="w-full px-3 py-1.5 bg-white border border-emerald-300 rounded-lg font-bold text-slate-800 text-xs cursor-pointer"
                  >
                    <option value="" disabled>
                      -- Elegir Cliente registrado --
                    </option>
                    {clients.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} (CI: {c.ci})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {properties.length > 0 && (
                <div>
                  <label className="block text-[10.5px] font-bold text-slate-700 mb-0.5">
                    O Cargar desde Propiedad:
                  </label>
                  <select
                    onChange={(e) => {
                      const selected = properties.find((p) => p.id === e.target.value);
                      if (selected) {
                        if (selected.ownerNames && selected.ownerNames.length > 0) {
                          const firstOwner = selected.ownerNames[0];
                          setClientName(firstOwner);
                          const matchingClient = clients.find(
                            (c) => c.name.toLowerCase() === firstOwner.toLowerCase()
                          );
                          if (matchingClient) {
                            setClientCI(matchingClient.ci);
                            setClientPhone(matchingClient.phone);
                          } else {
                            if (selected.ownerCI) setClientCI(selected.ownerCI);
                            if (selected.ownerPhone) setClientPhone(selected.ownerPhone);
                          }
                        }
                        if (selected.urbanizationName) setUrbanization(selected.urbanizationName);
                        if (selected.propertyName || selected.title)
                          setLot(selected.propertyName || selected.title);
                        if (selected.price) {
                          setCurrency(selected.currency === '$us.' ? '$us.' : 'Bs.');
                          setAmount(selected.price);
                          setInitialPayment(Math.round(selected.price * 0.2));
                        }
                        if (selected.area) setSurface(`${selected.area} m²`);
                      }
                    }}
                    defaultValue=""
                    className="w-full px-3 py-1.5 bg-white border border-emerald-300 rounded-lg font-bold text-slate-800 text-xs cursor-pointer"
                  >
                    <option value="" disabled>
                      -- Cargar Propiedad --
                    </option>
                    {properties.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.propertyName || p.title} ({p.ownerNames?.join(', ') || 'Sin titular'})
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          </div>

          {/* Cliente */}
          <div>
            <h3 className="font-bold text-slate-800 uppercase tracking-wider mb-2">
              Datos del Comprador
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-slate-600 font-semibold mb-1">
                  Nombre Completo *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ej. Juan Pérez"
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                />
              </div>
              <div>
                <label className="block text-slate-600 font-semibold mb-1">
                  Carnet de Identidad (CI) *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ej. 1234567 CB"
                  value={clientCI}
                  onChange={(e) => setClientCI(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                />
              </div>
              <div>
                <label className="block text-slate-600 font-semibold mb-1">
                  WhatsApp / Celular
                </label>
                <input
                  type="text"
                  placeholder="Ej. 71234567"
                  value={clientPhone}
                  onChange={(e) => setClientPhone(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                />
              </div>
            </div>
          </div>

          {/* Inmueble */}
          <div className="pt-2 border-t border-slate-100 space-y-2.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <h3 className="font-bold text-slate-800 uppercase tracking-wider">
                Datos del Terreno / Lote
              </h3>
              {availableLotsForUrb.length > 0 && (
                <select
                  value={selectedLotId || ''}
                  onChange={(e) => {
                    const chosen = availableLotsForUrb.find((l) => l.id === e.target.value);
                    if (chosen) {
                      setSelectedLotId(chosen.id);
                      setLot(chosen.lotNumber);
                      setBlock(chosen.block);
                      setSurface(`${chosen.surface} m²`);
                      const lotCurrency = chosen.currency || 'Bs.';
                      setCurrency(lotCurrency);
                      const chosenAmount =
                        lotCurrency === '$us.'
                          ? chosen.priceUsd || Math.round(chosen.priceBs / activeRate)
                          : chosen.priceBs;
                      setAmount(chosenAmount);
                      setInitialPayment(Math.round(chosenAmount * 0.2));
                      if (chosen.latitude) setLatitude(chosen.latitude.toString());
                      if (chosen.longitude) setLongitude(chosen.longitude.toString());
                    }
                  }}
                  className="px-2.5 py-1.5 bg-emerald-50 border border-emerald-300 rounded-lg text-[11px] font-bold text-emerald-950 cursor-pointer"
                >
                  <option value="">
                    -- Elegir lote disponible de {urbanization} ({availableLotsForUrb.length}) --
                  </option>
                  {availableLotsForUrb.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.block} • {l.lotNumber} ({l.surface} m² - $us.{' '}
                      {(l.priceUsd || Math.round(l.priceBs / activeRate)).toLocaleString('es-BO')} / Bs.{' '}
                      {l.priceBs.toLocaleString('es-BO')})
                    </option>
                  ))}
                </select>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-slate-600 font-semibold mb-1">Urbanización</label>
                <select
                  value={urbanization}
                  onChange={(e) => {
                    setUrbanization(e.target.value);
                    setSelectedLotId(undefined);
                    const found = urbanizations.find((u) => u.name === e.target.value);
                    if (found?.latitude && found?.longitude) {
                      setLatitude(found.latitude.toString());
                      setLongitude(found.longitude.toString());
                    }
                  }}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-medium"
                >
                  {urbanizations.map((u) => (
                    <option key={u.id} value={u.name}>
                      {u.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-slate-600 font-semibold mb-1">Lote *</label>
                <input
                  type="text"
                  required
                  value={lot}
                  onChange={(e) => {
                    setLot(e.target.value);
                    setSelectedLotId(undefined);
                  }}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                />
              </div>
              <div>
                <label className="block text-slate-600 font-semibold mb-1">Manzano</label>
                <input
                  type="text"
                  value={block}
                  onChange={(e) => {
                    setBlock(e.target.value);
                    setSelectedLotId(undefined);
                  }}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-semibold"
                />
              </div>
              <div>
                <label className="block text-slate-600 font-semibold mb-1">Superficie</label>
                <input
                  type="text"
                  value={surface}
                  onChange={(e) => setSurface(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>
            </div>
          </div>

          {/* Condiciones Económicas + Moneda + T.C. Histórico */}
          <div className="pt-2 border-t border-slate-100 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-bold text-slate-800 uppercase tracking-wider">
                Condiciones Económicas y Tipo de Cambio
              </h3>
              <span className="text-[11px] font-bold text-emerald-800 bg-emerald-50 px-2.5 py-0.5 rounded-lg border border-emerald-200 tabular-nums">
                Equivalente: {currency === 'Bs.' ? `$us. ${equivalentAmount.toLocaleString('es-BO')}` : `Bs. ${equivalentAmount.toLocaleString('es-BO')}`}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-slate-600 font-semibold mb-1">Modalidad</label>
                <select
                  value={modality}
                  onChange={(e) => setModality(e.target.value as PaymentModality)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-800"
                >
                  <option value="Contado">Contado</option>
                  <option value="Crédito">Crédito Directo</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-600 font-semibold mb-1">Moneda de Venta</label>
                <select
                  value={currency}
                  onChange={(e) => handleCurrencySwitch(e.target.value as Currency)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-800"
                >
                  <option value="Bs.">Bolivianos (Bs.)</option>
                  <option value="$us.">Dólares ($us.)</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-600 font-semibold mb-1">
                  Precio Acordado ({currency})
                </label>
                <input
                  type="number"
                  min="0"
                  value={amount}
                  onChange={(e) => {
                    const nextVal = Math.max(0, Number(e.target.value) || 0);
                    setAmount(nextVal);
                  }}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-900 tabular-nums"
                />
              </div>

              <div>
                <label className="block text-slate-600 font-semibold mb-1">
                  T.C. Venta (Bs./$us.)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="1"
                  value={saleExchangeRate}
                  onChange={(e) =>
                    setSaleExchangeRate(Math.max(1, parseFloat(e.target.value) || safeGlobalRate))
                  }
                  className="w-full px-3 py-2 bg-amber-50/60 border border-amber-300 rounded-xl font-black text-slate-900 tabular-nums"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-slate-600 font-semibold mb-1">Asesor Responsable</label>
                <select
                  value={sellerName}
                  onChange={(e) => setSellerName(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                >
                  <option value="Carlos Ruiz">Carlos Ruiz</option>
                  <option value="Ana Morales">Ana Morales</option>
                  <option value="Roberto Gómez">Roberto Gómez</option>
                </select>
              </div>

              {modality === 'Crédito' && (
                <>
                  <div>
                    <label className="block text-slate-600 font-semibold mb-1">
                      Cuota Inicial ({currency})
                    </label>
                    <input
                      type="number"
                      min="0"
                      max={amount}
                      value={initialPayment}
                      onChange={(e) => setInitialPayment(Math.max(0, Number(e.target.value) || 0))}
                      className="w-full px-3 py-2 bg-amber-50/70 border border-amber-300 rounded-xl font-bold tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-600 font-semibold mb-1">
                      Cantidad de Cuotas (meses)
                    </label>
                    <input
                      type="number"
                      min="1"
                      max="120"
                      value={installmentsCount}
                      onChange={(e) =>
                        setInstallmentsCount(Math.max(1, Number(e.target.value) || 12))
                      }
                      className="w-full px-3 py-2 bg-amber-50/70 border border-amber-300 rounded-xl font-bold tabular-nums"
                    />
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Coordenadas GPS */}
          <div className="pt-2 bg-emerald-50/40 p-3.5 rounded-xl border border-emerald-100">
            <div className="flex items-center justify-between mb-2">
              <h3 className="font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                <Compass className="w-3.5 h-3.5 text-emerald-700" />
                Coordenadas Referenciales
              </h3>
              <button
                type="button"
                onClick={handleGetGps}
                disabled={isDetectingGps}
                className="text-[11px] font-semibold text-emerald-800 bg-white hover:bg-slate-50 px-2.5 py-1 rounded-lg border border-slate-200 flex items-center gap-1 cursor-pointer"
              >
                <Sparkles className="w-3 h-3 text-amber-500" />
                <span>{isDetectingGps ? 'Detectando...' : 'Detectar GPS'}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-700 font-semibold mb-1">Latitud</label>
                <input
                  type="text"
                  value={latitude}
                  onChange={(e) => setLatitude(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl font-mono text-slate-900"
                />
              </div>
              <div>
                <label className="block text-slate-700 font-semibold mb-1">Longitud</label>
                <input
                  type="text"
                  value={longitude}
                  onChange={(e) => setLongitude(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl font-mono text-slate-900"
                />
              </div>
            </div>
          </div>

          {/* Observaciones */}
          <div>
            <label className="block text-slate-600 font-semibold mb-1">Observaciones</label>
            <textarea
              rows={2}
              value={observations}
              onChange={(e) => setObservations(e.target.value)}
              placeholder="Notas adicionales o condiciones acordadas..."
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
            />
          </div>

          <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-3">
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
              <span>Guardar Venta</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
