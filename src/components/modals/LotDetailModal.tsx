import React, { useMemo } from 'react';
import {
  X,
  MapPin,
  User,
  CreditCard,
  ShoppingBag,
  Edit3,
  RotateCcw,
  Landmark,
  CheckCircle2,
  Clock,
  Phone,
  Mail,
  FileText,
  Calendar,
  Coins,
  MessageCircle,
} from 'lucide-react';
import { Lot, Urbanization, Sale, Client, Payment } from '../../types';

interface LotDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  lot: Lot | null;
  urbanization: Urbanization;
  sales: Sale[];
  clients: Client[];
  payments: Payment[];
  exchangeRate?: number;
  canCreateSales?: boolean;
  canManageUrbanizations?: boolean;
  onSelectForSale?: (lot: Lot, urb: Urbanization) => void;
  onEditLot?: (lot: Lot) => void;
  onRevertLot?: (lot: Lot) => void;
  onOpenPaymentPlan?: (sale: Sale) => void;
}

const normalizeLotNum = (val: string) =>
  val.trim().toLowerCase().replace(/^lote\s+/i, '');

export const LotDetailModal: React.FC<LotDetailModalProps> = ({
  isOpen,
  onClose,
  lot,
  urbanization,
  sales,
  clients,
  payments,
  exchangeRate = 6.96,
  canCreateSales = true,
  canManageUrbanizations = true,
  onSelectForSale,
  onEditLot,
  onRevertLot,
  onOpenPaymentPlan,
}) => {
  const safeRate = exchangeRate > 0 ? exchangeRate : 6.96;

  const matchedSale = useMemo(() => {
    if (!lot) return null;
    const activeSales = sales.filter((s) => s.status !== 'Cancelada');
    const byLotId = activeSales.find((s) => s.lotId && s.lotId === lot.id);
    if (byLotId) return byLotId;

    const targetNum = normalizeLotNum(lot.lotNumber);
    const targetBlock = (lot.block || '').trim().toLowerCase();
    const targetUrb = (urbanization?.name || lot.urbanizationName || '').trim().toLowerCase();

    return (
      activeSales.find((s) => {
        const sameUrb = s.urbanization.trim().toLowerCase() === targetUrb;
        const sameNum = normalizeLotNum(s.lot) === targetNum;
        const sameBlock = !s.block || s.block.trim().toLowerCase() === targetBlock;
        return sameUrb && sameNum && sameBlock;
      }) || null
    );
  }, [lot, urbanization, sales]);

  const matchedClient = useMemo(() => {
    if (!lot) return null;
    if (matchedSale) {
      return (
        clients.find(
          (c) =>
            (matchedSale.clientId && c.id === matchedSale.clientId) ||
            (matchedSale.clientCI && c.ci.toLowerCase() === matchedSale.clientCI.toLowerCase()) ||
            c.name.toLowerCase() === matchedSale.clientName.toLowerCase()
        ) || null
      );
    }
    if (lot.buyerName) {
      return (
        clients.find((c) => c.name.toLowerCase() === lot.buyerName?.toLowerCase()) || null
      );
    }
    return null;
  }, [lot, matchedSale, clients]);

  const lotPayments = useMemo(() => {
    if (!matchedSale) return [];
    return payments.filter(
      (p) =>
        p.saleId === matchedSale.id ||
        (p.urbanization.toLowerCase() === matchedSale.urbanization.toLowerCase() &&
          normalizeLotNum(p.lot) === normalizeLotNum(matchedSale.lot) &&
          p.clientName.toLowerCase() === matchedSale.clientName.toLowerCase())
    );
  }, [matchedSale, payments]);

  const financialSummary = useMemo(() => {
    if (!matchedSale) return null;
    const cur = matchedSale.currency === '$us.' ? '$us.' : 'Bs.';
    const histRate =
      matchedSale.exchangeRate && matchedSale.exchangeRate > 0 ? matchedSale.exchangeRate : safeRate;
    const totalPrice = matchedSale.amount || 0;
    const totalPaid = matchedSale.totalPaid || 0;
    const pendingBalance = Math.max(0, matchedSale.pendingBalance ?? totalPrice - totalPaid);
    const initialPayment =
      matchedSale.initialPayment !== undefined
        ? matchedSale.initialPayment
        : matchedSale.modality === 'Contado'
          ? totalPrice
          : Math.min(totalPaid, Math.round(totalPrice * 0.2));

    let totalInstallments = 1;
    let paidInstallments = 0;
    let pendingInstallments = 0;

    if (matchedSale.modality === 'Contado') {
      totalInstallments = 1;
      paidInstallments = pendingBalance === 0 ? 1 : 0;
      pendingInstallments = pendingBalance === 0 ? 0 : 1;
    } else if (matchedSale.installments && matchedSale.installments.length > 0) {
      totalInstallments = matchedSale.installments.length;
      paidInstallments = matchedSale.installments.filter((i) => i.status === 'Pagado').length;
      pendingInstallments = Math.max(0, totalInstallments - paidInstallments);
    } else {
      totalInstallments = matchedSale.installmentsCount || 12;
      const financed = Math.max(0, totalPrice - initialPayment);
      const paidAfterInitial = Math.max(0, totalPaid - initialPayment);
      const avgQuota = totalInstallments > 0 ? financed / totalInstallments : financed;
      paidInstallments =
        avgQuota > 0
          ? Math.min(totalInstallments, Math.floor((paidAfterInitial + 0.01) / avgQuota))
          : totalInstallments;
      pendingInstallments = Math.max(0, totalInstallments - paidInstallments);
    }

    const planStatus =
      pendingBalance === 0
        ? 'Cancelado'
        : lot?.status === 'En Moratoria'
          ? 'En Moratoria'
          : 'En curso';

    return {
      cur,
      histRate,
      totalPrice,
      initialPayment,
      totalPaid,
      pendingBalance,
      totalInstallments,
      paidInstallments,
      pendingInstallments,
      planStatus,
    };
  }, [matchedSale, lot?.status, safeRate]);

  if (!isOpen || !lot) return null;

  const lotCurrency = lot.currency || 'Bs.';
  const lotPriceUsd = lot.priceUsd > 0 ? lot.priceUsd : Math.round((lot.priceBs || 0) / safeRate);
  const lotPriceBs = lot.priceBs > 0 ? lot.priceBs : Math.round(lotPriceUsd * safeRate);

  const buyerName = matchedSale?.clientName || matchedClient?.name || lot.buyerName || '';
  const buyerCI = matchedSale?.clientCI || matchedClient?.ci || '';
  const buyerPhone = matchedSale?.clientPhone || matchedClient?.phone || '';
  const cleanPhone = buyerPhone.replace(/\D/g, '');
  const waBuyerHref = cleanPhone
    ? `https://wa.me/${cleanPhone.startsWith('591') ? cleanPhone : `591${cleanPhone}`}`
    : '';

  const shareText = `📍 *Ficha Técnica de Terreno*\n🏡 *Urbanización:* ${urbanization.name}\n📐 *Ubicación:* ${lot.block} • ${lot.lotNumber}\n📏 *Superficie:* ${lot.surface} m² (${lot.front}m × ${lot.depth}m)\n💰 *Precio:* Bs. ${lotPriceBs.toLocaleString('es-BO')} ($us. ${lotPriceUsd.toLocaleString('es-BO')})\n📌 *Estado:* ${lot.status}`;
  const waShareHref = `https://wa.me/?text=${encodeURIComponent(shareText)}`;

  const statusBadgeClass =
    lot.status === 'Disponible'
      ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
      : lot.status === 'Reservado'
        ? 'bg-amber-100 text-amber-900 border-amber-300'
        : lot.status === 'En Moratoria'
          ? 'bg-rose-100 text-rose-900 border-rose-300'
          : 'bg-slate-200 text-slate-800 border-slate-300';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/65 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white w-full max-w-4xl rounded-2xl sm:rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="bg-[#072a1b] text-white px-5 py-4 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-amber-400/20 border border-amber-300/40 text-amber-300 flex items-center justify-center shrink-0">
              <MapPin className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base sm:text-lg font-black tracking-tight wrap-anywhere">
                  {lot.lotNumber} &bull; {lot.block}
                </h2>
                <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-black border ${statusBadgeClass}`}>
                  {lot.status}
                </span>
              </div>
              <p className="text-xs text-emerald-200 truncate">
                {urbanization.name} • {urbanization.location}, {urbanization.city}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 text-emerald-100 hover:text-white flex items-center justify-center cursor-pointer shrink-0"
            aria-label="Cerrar detalle"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-5 bg-slate-50 flex-1">
          {/* 1. INFORMACIÓN DEL TERRENO */}
          <section className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
              <h3 className="text-xs font-black uppercase tracking-wider text-slate-900 flex items-center gap-2">
                <FileText className="w-4 h-4 text-emerald-700" />
                <span>1. Información del Terreno</span>
              </h3>
              <span className="text-[11px] font-mono font-bold text-slate-500 bg-slate-100 px-2.5 py-1 rounded-lg">
                Código: {lot.id}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/80">
                <span className="text-[10px] font-bold text-slate-500 uppercase block">Urbanización</span>
                <span className="font-black text-slate-900 mt-0.5 block wrap-anywhere">{urbanization.name}</span>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/80">
                <span className="text-[10px] font-bold text-slate-500 uppercase block">Manzano y Lote</span>
                <span className="font-black text-slate-900 mt-0.5 block wrap-anywhere">
                  {lot.block} • {lot.lotNumber}
                </span>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/80">
                <span className="text-[10px] font-bold text-slate-500 uppercase block">Superficie</span>
                <span className="font-black text-slate-900 mt-0.5 block tabular-nums">
                  {lot.surface > 0 ? `${lot.surface} m²` : 'No registrada'}
                </span>
                {lot.front > 0 && lot.depth > 0 && (
                  <span className="text-[11px] text-slate-500 tabular-nums">
                    {lot.front}m × {lot.depth}m
                  </span>
                )}
              </div>
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/80">
                <span className="text-[10px] font-bold text-slate-500 uppercase block">Estado / Venta</span>
                <span className="font-black text-slate-900 mt-0.5 block">{lot.status}</span>
                {matchedSale && (
                  <span className="text-[11px] text-emerald-700 font-semibold flex items-center gap-1 mt-0.5 tabular-nums">
                    <Calendar className="w-3 h-3 shrink-0" />
                    {matchedSale.date}
                  </span>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200">
                <span className="text-[10px] font-extrabold text-emerald-800 uppercase block">
                  Precio Individual ({lotCurrency})
                </span>
                <span className="text-lg font-black text-emerald-950 block mt-0.5 tabular-nums">
                  {lotCurrency === '$us.'
                    ? `$us. ${lotPriceUsd.toLocaleString('es-BO')}`
                    : `Bs. ${lotPriceBs.toLocaleString('es-BO')}`}
                </span>
                <span className="text-[11px] text-emerald-800 font-semibold tabular-nums">
                  {lotCurrency === '$us.'
                    ? `Equivalente: Bs. ${lotPriceBs.toLocaleString('es-BO')}`
                    : `Equivalente: $us. ${lotPriceUsd.toLocaleString('es-BO')}`}
                </span>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-[10px] font-extrabold text-slate-500 uppercase block">
                  Tipo de Cambio Vigente
                </span>
                <span className="text-base font-black text-slate-900 block mt-0.5 tabular-nums">
                  1 $us. = Bs. {safeRate.toFixed(2)}
                </span>
                <span className="text-[11px] text-slate-500">Moneda base del lote: {lotCurrency}</span>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-[10px] font-extrabold text-slate-500 uppercase block">
                  Ubicación Vial y Coordenadas
                </span>
                <span className="text-sm font-black text-slate-900 block mt-0.5 wrap-anywhere">
                  {lot.locationType || 'En Medio (Calle Interna)'}
                </span>
                <span className="text-[11px] text-slate-500 block wrap-anywhere">
                  {lot.streetName || urbanization.mainAvenueName || 'Vía interna'}
                </span>
                {lot.latitude !== undefined && lot.longitude !== undefined && (
                  <div className="mt-1.5 pt-1.5 border-t border-slate-200 flex items-center justify-between gap-2 text-[10.5px]">
                    <span className="font-mono font-bold text-slate-700 tabular-nums">
                      {lot.latitude.toFixed(5)}, {lot.longitude.toFixed(5)}
                    </span>
                    <a
                      href={`https://www.google.com/maps?q=${lot.latitude},${lot.longitude}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-bold text-emerald-700 hover:underline shrink-0"
                    >
                      Ver mapa
                    </a>
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* 2. INFORMACIÓN DEL COMPRADOR */}
          <section className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
              <h3 className="text-xs font-black uppercase tracking-wider text-slate-900 flex items-center gap-2">
                <User className="w-4 h-4 text-emerald-700" />
                <span>2. Información del Comprador</span>
              </h3>
              {waBuyerHref && (
                <a
                  href={waBuyerHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 bg-[#25D366] hover:bg-[#1ea853] text-white font-black text-xs rounded-xl inline-flex items-center gap-1.5 transition-colors"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>Contactar por WhatsApp</span>
                </a>
              )}
            </div>

            {buyerName ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/80">
                  <span className="text-[10px] font-bold text-slate-500 uppercase block">Nombre Completo</span>
                  <span className="font-black text-slate-900 mt-0.5 block wrap-anywhere">{buyerName}</span>
                </div>
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/80">
                  <span className="text-[10px] font-bold text-slate-500 uppercase block">Carnet de Identidad (CI)</span>
                  <span className="font-black text-slate-900 mt-0.5 block tabular-nums">
                    {buyerCI || 'No registrado'}
                  </span>
                </div>
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/80">
                  <span className="text-[10px] font-bold text-slate-500 uppercase block">WhatsApp / Celular</span>
                  <span className="font-black text-emerald-800 mt-0.5 flex items-center gap-1 tabular-nums">
                    <Phone className="w-3.5 h-3.5 shrink-0" />
                    {buyerPhone || 'No registrado'}
                  </span>
                </div>
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/80">
                  <span className="text-[10px] font-bold text-slate-500 uppercase block">Contacto Adicional</span>
                  <span className="font-semibold text-slate-800 mt-0.5 flex items-center gap-1 wrap-anywhere">
                    <Mail className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                    {matchedClient?.email || matchedClient?.address || 'Sin datos extra'}
                  </span>
                </div>
              </div>
            ) : (
              <div className="p-4 bg-slate-50 rounded-xl border border-dashed border-slate-200 text-xs text-slate-500 font-medium">
                Este terreno se encuentra <strong className="text-emerald-800">{lot.status}</strong> y todavía no tiene un comprador registrado.
              </div>
            )}
          </section>

          {/* 3. INFORMACIÓN FINANCIERA Y PLAN DE PAGOS */}
          <section className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
              <h3 className="text-xs font-black uppercase tracking-wider text-slate-900 flex items-center gap-2">
                <Landmark className="w-4 h-4 text-emerald-700" />
                <span>3. Información Financiera y Plan de Pagos</span>
              </h3>
              {matchedSale && onOpenPaymentPlan && (
                <button
                  type="button"
                  onClick={() => onOpenPaymentPlan(matchedSale)}
                  className="px-3.5 py-2 bg-[#0d3f2b] hover:bg-[#072a1c] text-white font-black text-xs rounded-xl inline-flex items-center gap-1.5 cursor-pointer shadow-xs transition-colors"
                >
                  <CreditCard className="w-3.5 h-3.5 text-amber-300" />
                  <span>Ver Plan de Pagos / Cobrar Cuotas</span>
                </button>
              )}
            </div>

            {matchedSale && financialSummary ? (
              <div className="space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-xs">
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                    <span className="text-[10px] font-bold text-slate-500 uppercase block">Precio Acordado</span>
                    <span className="font-black text-slate-900 mt-0.5 block tabular-nums">
                      {financialSummary.cur} {financialSummary.totalPrice.toLocaleString('es-BO')}
                    </span>
                    <span className="text-[10px] text-slate-500 tabular-nums">
                      T.C. hist. {financialSummary.histRate.toFixed(2)}
                    </span>
                  </div>

                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                    <span className="text-[10px] font-bold text-slate-500 uppercase block">Cuota Inicial</span>
                    <span className="font-black text-slate-900 mt-0.5 block tabular-nums">
                      {financialSummary.cur} {financialSummary.initialPayment.toLocaleString('es-BO')}
                    </span>
                  </div>

                  <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-200">
                    <span className="text-[10px] font-bold text-emerald-800 uppercase block">Total Pagado</span>
                    <span className="font-black text-emerald-900 mt-0.5 block tabular-nums">
                      {financialSummary.cur} {financialSummary.totalPaid.toLocaleString('es-BO')}
                    </span>
                  </div>

                  <div className="p-3 bg-amber-50 rounded-xl border border-amber-200">
                    <span className="text-[10px] font-bold text-amber-900 uppercase block">Saldo Pendiente</span>
                    <span className="font-black text-amber-950 mt-0.5 block tabular-nums">
                      {financialSummary.cur} {financialSummary.pendingBalance.toLocaleString('es-BO')}
                    </span>
                  </div>

                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                    <span className="text-[10px] font-bold text-slate-500 uppercase block">Cuotas (Pag / Pend)</span>
                    <span className="font-black text-slate-900 mt-0.5 block tabular-nums">
                      {financialSummary.paidInstallments} / {financialSummary.totalInstallments}
                    </span>
                    <span className="text-[10px] text-slate-500 tabular-nums">
                      {financialSummary.pendingInstallments} pendientes
                    </span>
                  </div>

                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                    <span className="text-[10px] font-bold text-slate-500 uppercase block">Estado del Plan</span>
                    <span
                      className={`inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded-full text-[10px] font-black border ${
                        financialSummary.planStatus === 'Cancelado'
                          ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
                          : financialSummary.planStatus === 'En Moratoria'
                            ? 'bg-rose-100 text-rose-900 border-rose-300'
                            : 'bg-amber-100 text-amber-900 border-amber-300'
                      }`}
                    >
                      {financialSummary.planStatus === 'Cancelado' ? (
                        <CheckCircle2 className="w-3 h-3" />
                      ) : (
                        <Clock className="w-3 h-3" />
                      )}
                      {financialSummary.planStatus}
                    </span>
                  </div>
                </div>

                {/* Historial Completo de Pagos */}
                <div className="space-y-2">
                  <h4 className="text-xs font-black text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                    <Coins className="w-3.5 h-3.5 text-emerald-700" />
                    <span>Historial Completo de Pagos ({lotPayments.length})</span>
                  </h4>

                  {lotPayments.length > 0 ? (
                    <div className="border border-slate-200 rounded-xl overflow-hidden">
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs border-collapse">
                          <thead>
                            <tr className="bg-slate-50 border-b border-slate-200 text-[10px] font-black text-slate-500 uppercase">
                              <th className="py-2.5 px-3">Recibo</th>
                              <th className="py-2.5 px-3">Fecha</th>
                              <th className="py-2.5 px-3">Concepto</th>
                              <th className="py-2.5 px-3">Método</th>
                              <th className="py-2.5 px-3 text-right">Monto</th>
                              <th className="py-2.5 px-3 text-center">Estado</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {lotPayments.map((p) => (
                              <tr key={p.id} className="hover:bg-slate-50/80">
                                <td className="py-2 px-3 font-mono font-bold text-slate-700">{p.id}</td>
                                <td className="py-2 px-3 tabular-nums text-slate-600">{p.date}</td>
                                <td className="py-2 px-3 text-slate-800 font-medium wrap-anywhere">
                                  {p.concept || 'Abono registrado'}
                                </td>
                                <td className="py-2 px-3 text-slate-600">{p.paymentMethod}</td>
                                <td className="py-2 px-3 text-right font-black text-emerald-900 tabular-nums">
                                  {p.currency} {p.amount.toLocaleString('es-BO')}
                                </td>
                                <td className="py-2 px-3 text-center">
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                                    {p.status}
                                  </span>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500 bg-slate-50 p-3 rounded-xl border border-slate-200">
                      La venta #{matchedSale.id} está registrada ({matchedSale.modality}), aún sin abonos individuales detallados en caja.
                    </p>
                  )}
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                  <span className="text-[10px] font-bold text-slate-500 uppercase block">Contado Referencial</span>
                  <span className="font-black text-slate-900 mt-0.5 block tabular-nums">
                    Bs. {lotPriceBs.toLocaleString('es-BO')} ($us. {lotPriceUsd.toLocaleString('es-BO')})
                  </span>
                </div>
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                  <span className="text-[10px] font-bold text-slate-500 uppercase block">Inicial Sugerida (20%)</span>
                  <span className="font-black text-emerald-800 mt-0.5 block tabular-nums">
                    Bs. {Math.round(lotPriceBs * 0.2).toLocaleString('es-BO')}
                  </span>
                </div>
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                  <span className="text-[10px] font-bold text-slate-500 uppercase block">Plan Referencial 36 Cuotas</span>
                  <span className="font-black text-slate-900 mt-0.5 block tabular-nums">
                    Bs. {Math.round((lotPriceBs * 0.8) / 36).toLocaleString('es-BO')} / mes
                  </span>
                </div>
              </div>
            )}
          </section>
        </div>

        {/* Footer Actions */}
        <div className="p-4 sm:px-6 bg-white border-t border-slate-200 flex flex-wrap items-center justify-between gap-2.5 shrink-0">
          <div className="flex flex-wrap items-center gap-2">
            {lot.status === 'Disponible' && canCreateSales && onSelectForSale && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onSelectForSale(lot, urbanization);
                }}
                className="px-4 py-2.5 bg-[#0e3d2b] hover:bg-[#072a1c] text-white font-black text-xs rounded-xl shadow-xs inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <ShoppingBag className="w-4 h-4 text-amber-300" />
                <span>Registrar Venta</span>
              </button>
            )}

            {canManageUrbanizations && onEditLot && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onEditLot(lot);
                }}
                className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs rounded-xl inline-flex items-center gap-1.5 cursor-pointer transition-colors border border-slate-200"
              >
                <Edit3 className="w-4 h-4 text-emerald-700" />
                <span>Editar Lote / Precio</span>
              </button>
            )}

            {lot.status === 'En Moratoria' && canManageUrbanizations && onRevertLot && (
              <button
                type="button"
                onClick={() => {
                  onRevertLot(lot);
                  onClose();
                }}
                className="px-4 py-2.5 bg-rose-600 hover:bg-rose-700 text-white font-black text-xs rounded-xl inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Revertir a Disponible</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 ml-auto">
            <a
              href={waShareHref}
              target="_blank"
              rel="noopener noreferrer"
              className="px-4 py-2.5 bg-[#25D366] hover:bg-[#1ea853] text-white font-black text-xs rounded-xl inline-flex items-center gap-1.5 transition-colors"
            >
              <MessageCircle className="w-4 h-4" />
              <span>Compartir por WhatsApp</span>
            </a>

            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 border border-slate-200 hover:bg-slate-50 text-slate-700 font-bold text-xs rounded-xl cursor-pointer"
            >
              Cerrar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
