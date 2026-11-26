/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { Header } from './components/Header';
import { Sidebar } from './components/Sidebar';
import { InicioView } from './components/views/InicioView';
import { VentasView } from './components/views/VentasView';
import { PagosView } from './components/views/PagosView';
import { TerrenosView } from './components/views/TerrenosView';
import { PropiedadesView } from './components/views/PropiedadesView';
import { ClientesView } from './components/views/ClientesView';
import { LoginView } from './components/views/LoginView';
import { UsuariosView } from './components/views/UsuariosView';

import { RegistrarVentaModal } from './components/modals/RegistrarVentaModal';
import { RegistrarPagoModal } from './components/modals/RegistrarPagoModal';
import { ContratoModal } from './components/modals/ContratoModal';
import { PropiedadDetailModal } from './components/modals/PropiedadDetailModal';
import { RegistrarPropiedadModal } from './components/modals/RegistrarPropiedadModal';
import { PlanPagosModal } from './components/modals/PlanPagosModal';

import { 
  initialSales, 
  initialPayments, 
  initialProperties, 
  initialUrbanizations, 
  initialLots, 
  initialClients, 
  initialActivities 
} from './data/initialData';
import { DEFAULT_SYSTEM_USERS } from './data/initialUsers';
import { isSupabaseConfigured } from './lib/supabase';
import {
  loadAllDataFromSupabase,
  fetchUsersFromSupabase,
  authenticateUserInSupabase,
  syncUser,
  removeUserFromDb,
  syncUrbanization,
  syncUrbanizations,
  syncLot,
  syncLots,
  deleteLotsByIds,
  syncProperty,
  syncClient,
  syncSale,
  syncSales,
  syncPayment,
  syncPayments,
  syncActivity,
  syncExchangeRate,
} from './services/database';

import { TabType, Sale, Payment, Property, Urbanization, Lot, Client, SystemUser, ActivityItem } from './types';
import {
  LOGIN_PATH,
  TAB_ROUTES,
  TAB_TITLES,
  normalizePathname,
  parseTabFromPathname,
  canAccessTab,
  getDefaultTabForUser,
} from './utils/routes';

const USERS_STORAGE_KEY = 'nr_system_users_v2';
const SESSION_STORAGE_KEY = 'nr_active_user_id_v2';
const DATA_STORAGE_PREFIX = 'nr_data_v2_';
const ADMIN_PWD_SYNC_KEY = 'nr_admin_pwd_v3_synced';

function cleanupLegacyV1Storage() {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') return;
  try {
    localStorage.removeItem('nr_system_users_v1');
    localStorage.removeItem('nr_active_user_id_v1');
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i += 1) {
      const k = localStorage.key(i);
      if (k && k.startsWith('nr_data_v1_')) {
        keysToRemove.push(k);
      }
    }
    keysToRemove.forEach((k) => localStorage.removeItem(k));
  } catch {
    // Ignore storage access errors
  }
}

cleanupLegacyV1Storage();

function loadLocal<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(`${DATA_STORAGE_PREFIX}${key}`);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function saveLocal<T>(key: string, value: T) {
  try {
    localStorage.setItem(`${DATA_STORAGE_PREFIX}${key}`, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

const loadInitialUsers = (): SystemUser[] => {
  try {
    const raw = localStorage.getItem(USERS_STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(ADMIN_PWD_SYNC_KEY, '1');
      return DEFAULT_SYSTEM_USERS;
    }
    const parsed = JSON.parse(raw) as SystemUser[];
    if (!Array.isArray(parsed) || parsed.length === 0) {
      localStorage.setItem(ADMIN_PWD_SYNC_KEY, '1');
      return DEFAULT_SYSTEM_USERS;
    }
    const hasAdmin = parsed.some((u) => u.id === 'USR-ADMIN' || u.username.toLowerCase() === 'admin');
    let usersList = hasAdmin ? parsed : [DEFAULT_SYSTEM_USERS[0], ...parsed];

    if (!localStorage.getItem(ADMIN_PWD_SYNC_KEY)) {
      usersList = usersList.map((u) =>
        u.id === 'USR-ADMIN' && u.password === 'admin12345'
          ? { ...u, password: DEFAULT_SYSTEM_USERS[0].password }
          : u
      );
      localStorage.setItem(ADMIN_PWD_SYNC_KEY, '1');
    }
    return usersList;
  } catch {
    return DEFAULT_SYSTEM_USERS;
  }
};

const loadInitialSessionUserId = (): string | null => {
  try {
    return localStorage.getItem(SESSION_STORAGE_KEY);
  } catch {
    return null;
  }
};

const reconcileUrbanizationsWithLots = (
  urbs: Urbanization[],
  allLots: Lot[]
): Urbanization[] => {
  return urbs.map((u) => {
    const uLots = allLots.filter((l) => l.urbanizationId === u.id);
    const uniqueBlocks = new Set(uLots.map((l) => l.block).filter(Boolean)).size;
    return {
      ...u,
      totalLots: uLots.length,
      availableLots: uLots.filter((l) => l.status === 'Disponible').length,
      soldLots: uLots.filter((l) => l.status === 'Vendido').length,
      reservedLots: uLots.filter((l) => l.status === 'Reservado').length,
      manzanosCount: uniqueBlocks > 0 ? uniqueBlocks : u.manzanosCount,
    };
  });
};

export default function App() {
  // Authentication & Users State
  const [systemUsers, setSystemUsers] = useState<SystemUser[]>(loadInitialUsers);
  const [activeUserId, setActiveUserId] = useState<string | null>(loadInitialSessionUserId);

  useEffect(() => {
    try {
      localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(systemUsers));
    } catch {
      // Ignore storage quota errors
    }
  }, [systemUsers]);

  const currentUser = systemUsers.find((u) => u.id === activeUserId && u.active) || null;

  // Navigation & URL Routing State
  const intendedTabRef = useRef<TabType | null>(
    typeof window !== 'undefined' ? parseTabFromPathname(window.location.pathname) : null
  );
  const [currentTab, setCurrentTab] = useState<TabType>(() => {
    if (typeof window === 'undefined') return 'inicio';
    return parseTabFromPathname(window.location.pathname) || 'inicio';
  });
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  // Core Data States (con respaldo automático local + sincronización Supabase opcional)
  const [sales, setSales] = useState<Sale[]>(() => loadLocal('sales', initialSales));
  const [payments, setPayments] = useState<Payment[]>(() => loadLocal('payments', initialPayments));
  const [properties, setProperties] = useState<Property[]>(() => loadLocal('properties', initialProperties));
  const [lots, setLots] = useState<Lot[]>(() => loadLocal('lots', initialLots));
  const [urbanizations, setUrbanizations] = useState<Urbanization[]>(() =>
    reconcileUrbanizationsWithLots(
      loadLocal('urbanizations', initialUrbanizations),
      loadLocal('lots', initialLots)
    )
  );
  const [clients, setClients] = useState<Client[]>(() => loadLocal('clients', initialClients));
  const [activities, setActivities] = useState<ActivityItem[]>(() => loadLocal('activities', initialActivities));
  const [exchangeRate, setExchangeRate] = useState<number>(() => loadLocal('exchangeRate', 6.96));

  useEffect(() => { saveLocal('sales', sales); }, [sales]);
  useEffect(() => { saveLocal('payments', payments); }, [payments]);
  useEffect(() => { saveLocal('properties', properties); }, [properties]);
  useEffect(() => { saveLocal('urbanizations', urbanizations); }, [urbanizations]);
  useEffect(() => { saveLocal('lots', lots); }, [lots]);
  useEffect(() => { saveLocal('clients', clients); }, [clients]);
  useEffect(() => { saveLocal('activities', activities); }, [activities]);
  useEffect(() => { saveLocal('exchangeRate', exchangeRate); }, [exchangeRate]);

  // Hydrate from Supabase automatically when configured (Vercel / Production)
  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let isMounted = true;

    fetchUsersFromSupabase().then((res) => {
      if (!isMounted || res.error || res.users.length === 0) return;
      setSystemUsers(res.users);
    });

    loadAllDataFromSupabase().then((data) => {
      if (!isMounted || !data) return;
      setSystemUsers(data.users);
      setLots(data.lots);
      setUrbanizations(reconcileUrbanizationsWithLots(data.urbanizations, data.lots));
      setProperties(data.properties);
      setClients(data.clients);
      setSales(data.sales);
      setPayments(data.payments);
      setActivities(data.activities);
      setExchangeRate(data.exchangeRate);
    });
    return () => {
      isMounted = false;
    };
  }, []);

  // Keep user list fresh from Supabase when opening the Usuarios management view
  useEffect(() => {
    if (!isSupabaseConfigured || !currentUser || currentTab !== 'usuarios') return;
    let isMounted = true;
    fetchUsersFromSupabase().then((res) => {
      if (!isMounted || res.error || res.users.length === 0) return;
      setSystemUsers(res.users);
    });
    return () => {
      isMounted = false;
    };
  }, [currentTab, currentUser?.id]);

  // Modals & Inspection States
  const [isNewSaleModalOpen, setIsNewSaleModalOpen] = useState(false);
  const [isNewPaymentModalOpen, setIsNewPaymentModalOpen] = useState(false);
  const [isNewPropertyModalOpen, setIsNewPropertyModalOpen] = useState(false);
  const [contractSale, setContractSale] = useState<Sale | null>(null);
  const [selectedProperty, setSelectedProperty] = useState<Property | null>(null);
  const [paymentPlanClient, setPaymentPlanClient] = useState<Client | null>(null);
  const [paymentPlanSale, setPaymentPlanSale] = useState<Sale | null>(null);
  const [lotDataForSale, setLotDataForSale] = useState<{
    lotId?: string;
    clientName?: string;
    clientCI?: string;
    clientPhone?: string;
    lotNumber: string;
    block?: string;
    urbanizationName: string;
    priceBs: number;
    surface: number;
    latitude?: number;
    longitude?: number;
  } | undefined>(undefined);

  const syncUrbanizationsFromLots = (updatedLots: Lot[], baseUrbs: Urbanization[] = urbanizations) => {
    const nextUrbs = reconcileUrbanizationsWithLots(baseUrbs, updatedLots);
    setUrbanizations(nextUrbs);
    void syncUrbanizations(nextUrbs);
  };

  // Handlers
  const handleSaveSale = (newSale: Sale, matchedLotId?: string) => {
    const targetUrb = urbanizations.find(
      u => u.name.toLowerCase() === newSale.urbanization.toLowerCase()
    );
    const normalizeNum = (val: string) =>
      val.trim().toLowerCase().replace(/^lote\s+/i, '');
    const targetLotNorm = normalizeNum(newSale.lot);
    const targetBlockNorm = (newSale.block || '').trim().toLowerCase();

    // Prevent duplicate active sale on the exact same lot
    const resolvedLot = matchedLotId
      ? lots.find(l => l.id === matchedLotId)
      : lots.find(l => {
          const sameUrb =
            l.urbanizationId === targetUrb?.id ||
            (l.urbanizationName || '').toLowerCase() === newSale.urbanization.toLowerCase();
          const sameBlock = !targetBlockNorm || l.block.trim().toLowerCase() === targetBlockNorm;
          const sameNum = normalizeNum(l.lotNumber) === targetLotNorm;
          return sameUrb && sameBlock && sameNum;
        });

    if (resolvedLot && resolvedLot.status === 'Vendido') {
      return;
    }

    const saleWithLotId: Sale = {
      ...newSale,
      lotId: newSale.lotId || resolvedLot?.id,
    };

    setSales(prev => [saleWithLotId, ...prev]);
    void syncSale(saleWithLotId);

    // Update ONLY the exact sold lot
    let changedLot: Lot | null = null;
    const nextLots = lots.map(l => {
      if (resolvedLot && l.id === resolvedLot.id) {
        changedLot = { ...l, status: 'Vendido' as const, buyerName: saleWithLotId.clientName };
        return changedLot;
      }
      return l;
    });
    setLots(nextLots);
    if (changedLot) void syncLot(changedLot);
    syncUrbanizationsFromLots(nextLots);

    // Auto-sync client record: create or update purchased lots & investment
    const lotEntry = `${newSale.urbanization} - ${newSale.lot}${newSale.block ? ` (${newSale.block})` : ''}`;
    const existingClient = clients.find(
      c => c.ci === newSale.clientCI || c.name.toLowerCase() === newSale.clientName.toLowerCase()
    );
    if (existingClient) {
      const currentLots = existingClient.purchasedLots || [];
      const updatedClient: Client = {
        ...existingClient,
        phone: newSale.clientPhone || existingClient.phone,
        purchasedLots: currentLots.includes(lotEntry) ? currentLots : [...currentLots, lotEntry],
        totalInvested: (existingClient.totalInvested || 0) + newSale.amount,
      };
      setClients(prev => prev.map(c => (c.id === existingClient.id ? updatedClient : c)));
      void syncClient(updatedClient);
    } else {
      const emailSlug = newSale.clientName.toLowerCase().replace(/[^a-z0-9]/g, '.');
      const newClient: Client = {
        id: newSale.clientId || `C-${Date.now().toString().slice(-4)}`,
        name: newSale.clientName,
        ci: newSale.clientCI,
        phone: newSale.clientPhone || '71234567',
        email: `${emailSlug}@email.com`,
        address: 'Av. Circunvalación #104, Cochabamba',
        birthDate: '1988-03-24',
        occupation: 'Cliente / Propietario',
        civilStatus: 'Casado(a)',
        purchasedLots: [lotEntry],
        totalInvested: newSale.amount,
        status: 'Activo',
        documents: []
      };
      setClients(prev => [newClient, ...prev]);
      void syncClient(newClient);
    }

    // Auto-create initial payment if any
    if (saleWithLotId.totalPaid > 0) {
      const autoPayment: Payment = {
        id: `P-${Math.floor(100 + Math.random() * 900)}`,
        saleId: saleWithLotId.id,
        date: saleWithLotId.date,
        clientName: saleWithLotId.clientName,
        clientCI: saleWithLotId.clientCI,
        urbanization: saleWithLotId.urbanization,
        lot: saleWithLotId.lot,
        amount: saleWithLotId.totalPaid,
        currency: saleWithLotId.currency || 'Bs.',
        paymentMethod: saleWithLotId.modality === 'Contado' ? 'Contado' : 'Transferencia',
        type: 'cliente',
        status: 'Pagado',
        concept: saleWithLotId.modality === 'Contado' ? 'Pago total de contado' : 'Cuota inicial de venta a crédito',
      };
      setPayments(prev => [autoPayment, ...prev]);
      void syncPayment(autoPayment);
    }

    const newAct = {
      id: `act-${Date.now()}`,
      type: 'sale' as const,
      title: 'Se registró una nueva venta',
      description: `${saleWithLotId.lot} (${saleWithLotId.block}) - ${saleWithLotId.urbanization}`,
      time: 'Ahora',
      iconType: 'sale',
    };
    setActivities(prev => [newAct, ...prev]);
    void syncActivity(newAct);
  };

  const handleSavePayment = (newPayment: Payment, installmentNumber?: number) => {
    setPayments(prev => [newPayment, ...prev]);
    void syncPayment(newPayment);

    // Update sale remaining balances (normalizing currency when payment differs from sale currency)
    const matchedSale = sales.find(s => s.id === newPayment.saleId);
    if (matchedSale) {
      const saleRate = matchedSale.exchangeRate && matchedSale.exchangeRate > 0 ? matchedSale.exchangeRate : (exchangeRate > 0 ? exchangeRate : 6.96);
      const saleCur = matchedSale.currency || 'Bs.';
      let convertedAmount = newPayment.amount;
      if (newPayment.currency !== saleCur) {
        convertedAmount =
          saleCur === 'Bs.'
            ? Math.round(newPayment.amount * saleRate)
            : Math.round(newPayment.amount / saleRate);
      }

      const newPaid = matchedSale.totalPaid + convertedAmount;
      const newBalance = Math.max(0, matchedSale.amount - newPaid);

      const updatedInstallments = matchedSale.installments?.map((inst) => {
        if (installmentNumber && inst.number === installmentNumber) {
          return {
            ...inst,
            status: 'Pagado' as const,
            paidDate: newPayment.date,
            receiptNumber: newPayment.id,
          };
        }
        return inst;
      });

      const updatedSale: Sale = {
        ...matchedSale,
        totalPaid: newPaid,
        pendingBalance: newBalance,
        status: newBalance === 0 ? 'Concretada' : matchedSale.status,
        installments: updatedInstallments,
      };
      setSales(prevSales => prevSales.map(s => (s.id === updatedSale.id ? updatedSale : s)));
      void syncSale(updatedSale);
    }

    const newAct = {
      id: `act-${Date.now()}`,
      type: 'payment' as const,
      title: 'Se registró un pago',
      description: `${newPayment.clientName} - ${newPayment.currency} ${newPayment.amount.toLocaleString('es-BO')}`,
      time: 'Ahora',
      iconType: 'payment',
    };
    setActivities(prev => [newAct, ...prev]);
    void syncActivity(newAct);
  };

  const handleSelectLotForSale = (lot: Lot, urb: Urbanization) => {
    setLotDataForSale({
      lotId: lot.id,
      lotNumber: lot.lotNumber,
      block: lot.block,
      urbanizationName: urb.name,
      priceBs: lot.priceBs,
      surface: lot.surface,
      latitude: lot.latitude,
      longitude: lot.longitude,
    });
    setIsNewSaleModalOpen(true);
  };

  const handleAddUrbanization = (newUrb: Urbanization, generatedLots?: Lot[]) => {
    const incomingLots = generatedLots || [];
    const nextLots = [...incomingLots, ...lots];
    const nextUrbs = reconcileUrbanizationsWithLots([newUrb, ...urbanizations], nextLots);
    setLots(nextLots);
    setUrbanizations(nextUrbs);
    void syncUrbanization(nextUrbs.find(u => u.id === newUrb.id) || newUrb);
    if (incomingLots.length > 0) {
      void syncLots(incomingLots);
    }
    const newAct = {
      id: `act-${Date.now()}`,
      type: 'reservation' as const,
      title: 'Nueva urbanización registrada',
      description: `${newUrb.name} (${incomingLots.length} terrenos disponibles)`,
      time: 'Ahora',
      iconType: 'lot',
    };
    setActivities(prev => [newAct, ...prev]);
    void syncActivity(newAct);
  };

  const handleUpdateUrbanization = (updatedUrb: Urbanization) => {
    const nextUrbs = urbanizations.map(u => (u.id === updatedUrb.id ? updatedUrb : u));
    setUrbanizations(nextUrbs);
    void syncUrbanization(updatedUrb);
  };

  const handleUpdateUrbanizationWithLots = (
    updatedUrb: Urbanization,
    nextUrbLots: Lot[],
    removedLotIds: string[]
  ) => {
    const prevUrb = urbanizations.find(u => u.id === updatedUrb.id);
    const removedSet = new Set(removedLotIds);
    const untouchedLots = lots.filter(
      l => l.urbanizationId !== updatedUrb.id && !removedSet.has(l.id)
    );
    const nextLots = [...nextUrbLots, ...untouchedLots];
    setLots(nextLots);
    if (nextUrbLots.length > 0) void syncLots(nextUrbLots);
    if (removedLotIds.length > 0) void deleteLotsByIds(removedLotIds);

    // Cascade renamed urbanization cleanly onto existing sales and payments without altering balances
    if (prevUrb && prevUrb.name !== updatedUrb.name) {
      const oldName = prevUrb.name.toLowerCase();
      const updatedSalesList = sales.map(s =>
        s.urbanization.toLowerCase() === oldName ? { ...s, urbanization: updatedUrb.name } : s
      );
      const changedSales = updatedSalesList.filter((s, idx) => s !== sales[idx]);
      if (changedSales.length > 0) {
        setSales(updatedSalesList);
        void syncSales(changedSales);
      }

      const updatedPaymentsList = payments.map(p =>
        p.urbanization.toLowerCase() === oldName ? { ...p, urbanization: updatedUrb.name } : p
      );
      const changedPayments = updatedPaymentsList.filter((p, idx) => p !== payments[idx]);
      if (changedPayments.length > 0) {
        setPayments(updatedPaymentsList);
        void syncPayments(changedPayments);
      }
    }

    const baseUrbs = urbanizations.map(u => (u.id === updatedUrb.id ? updatedUrb : u));
    const reconciled = reconcileUrbanizationsWithLots(baseUrbs, nextLots);
    setUrbanizations(reconciled);
    const finalUrb = reconciled.find(u => u.id === updatedUrb.id) || updatedUrb;
    void syncUrbanization(finalUrb);
  };

  const handleAddLot = (newLot: Lot) => {
    setLots(prev => {
      const nextLots = [newLot, ...prev];
      syncUrbanizationsFromLots(nextLots);
      return nextLots;
    });
    void syncLot(newLot);
  };

  const handleAddLots = (newLots: Lot[]) => {
    if (newLots.length === 0) return;
    setLots(prev => {
      const nextLots = [...newLots, ...prev];
      syncUrbanizationsFromLots(nextLots);
      return nextLots;
    });
    void syncLots(newLots);
  };

  const handleUpdateLot = (updatedLot: Lot) => {
    const nextLots = lots.map(l => l.id === updatedLot.id ? updatedLot : l);
    setLots(nextLots);
    void syncLot(updatedLot);
    syncUrbanizationsFromLots(nextLots);
  };

  const handleSaveProperty = (newProperty: Property) => {
    setProperties(prev => [newProperty, ...prev]);
    void syncProperty(newProperty);

    // Automáticamente registrar a los propietarios como Clientes del sistema
    if (newProperty.ownerNames && newProperty.ownerNames.length > 0) {
      const lotEntry = `${newProperty.urbanizationName} - ${newProperty.propertyName || newProperty.title}`;
      const amountInBs = newProperty.currency === '$us.' ? Math.round(newProperty.price * exchangeRate) : newProperty.price;

      newProperty.ownerNames.forEach((ownerName, idx) => {
        const cleanName = ownerName.trim();
        if (!cleanName) return;

        const existing = clients.find(c => c.name.toLowerCase() === cleanName.toLowerCase());
        if (existing) {
          const currentLots = existing.purchasedLots || [];
          const updatedClient: Client = {
            ...existing,
            purchasedLots: currentLots.includes(lotEntry) ? currentLots : [...currentLots, lotEntry],
            totalInvested: (existing.totalInvested || 0) + amountInBs,
          };
          setClients(prevClients => prevClients.map(c => (c.id === existing.id ? updatedClient : c)));
          void syncClient(updatedClient);
          return;
        }

        const fallbackCI = newProperty.ownerCI 
          ? (idx === 0 ? newProperty.ownerCI : `${Math.floor(2000000 + Math.random() * 7000000)} CB`) 
          : `${Math.floor(2000000 + Math.random() * 7000000)} CB`;
        const fallbackPhone = newProperty.ownerPhone || '71234567';
        const emailSlug = cleanName.toLowerCase().replace(/[^a-z0-9]/g, '.');

        const newClient: Client = {
          id: `C-${Date.now().toString().slice(-4)}${idx}`,
          name: cleanName,
          ci: fallbackCI,
          phone: fallbackPhone,
          email: `${emailSlug}@email.com`,
          address: newProperty.location || `${newProperty.city || 'Cochabamba'}, Bolivia`,
          birthDate: '1984-06-15',
          occupation: 'Propietario / Inversionista',
          civilStatus: 'Casado(a)',
          status: 'Activo',
          purchasedLots: [lotEntry],
          totalInvested: amountInBs,
          documents: []
        };

        setClients(prevClients => [newClient, ...prevClients]);
        void syncClient(newClient);
      });
    }
  };

  const handleOpenSaleForProperty = (prop: Property) => {
    const primaryOwner = prop.ownerNames && prop.ownerNames.length > 0 ? prop.ownerNames[0].trim() : '';
    const lotLabel = `${prop.urbanizationName || 'Urbanización'} - ${prop.propertyName || prop.title}`;
    const totalBs = prop.currency === '$us.' ? Math.round(prop.price * exchangeRate) : prop.price;

    let targetCI = prop.ownerCI || `${Math.floor(3000000 + Math.random() * 6000000)} CB`;
    let targetPhone = prop.ownerPhone || '71234567';

    // Asegurar que el propietario aparezca en automático en Clientes
    if (primaryOwner) {
      const existing = clients.find(c => c.name.toLowerCase() === primaryOwner.toLowerCase());
      if (existing) {
        targetCI = existing.ci;
        targetPhone = existing.phone;
        const currentLots = existing.purchasedLots || [];
        const updatedClient: Client = {
          ...existing,
          purchasedLots: currentLots.includes(lotLabel) ? currentLots : [...currentLots, lotLabel],
        };
        setClients(prev => prev.map(c => (c.id === existing.id ? updatedClient : c)));
        void syncClient(updatedClient);
      } else {
        const emailSlug = primaryOwner.toLowerCase().replace(/[^a-z0-9]/g, '.');
        const autoClient: Client = {
          id: `C-${Date.now().toString().slice(-4)}`,
          name: primaryOwner,
          ci: targetCI,
          phone: targetPhone,
          email: `${emailSlug}@email.com`,
          address: prop.location || 'Cochabamba, Bolivia',
          birthDate: '1985-05-10',
          occupation: 'Propietario / Titular',
          civilStatus: 'Casado(a)',
          status: 'Activo',
          purchasedLots: [lotLabel],
          totalInvested: totalBs,
          documents: []
        };
        setClients(prev => [autoClient, ...prev]);
        void syncClient(autoClient);
      }
    }

    setLotDataForSale({
      clientName: primaryOwner,
      clientCI: targetCI,
      clientPhone: targetPhone,
      lotNumber: prop.propertyName || prop.title,
      urbanizationName: prop.urbanizationName || 'Villa Bonita',
      priceBs: totalBs,
      surface: prop.area,
      latitude: -17.543740,
      longitude: -65.986330,
    });
    setIsNewSaleModalOpen(true);
  };

  const handleUpdateClient = (updatedClient: Client) => {
    setClients(prev => prev.map(c => c.id === updatedClient.id ? updatedClient : c));
    void syncClient(updatedClient);
  };

  const handleChangeExchangeRate = (nextRate: number) => {
    setExchangeRate(nextRate);
    void syncExchangeRate(nextRate);
  };

  // Synchronize URL pathname and browser title with auth + permissions + active tab
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const currentPath = normalizePathname(window.location.pathname);

    if (!currentUser) {
      if (currentPath !== LOGIN_PATH) {
        window.history.replaceState({ auth: false }, '', LOGIN_PATH);
      }
      document.title = 'Iniciar Sesión | Inmobiliaria Nuevas Raíces';
      return;
    }

    const validTab = canAccessTab(currentTab, currentUser)
      ? currentTab
      : getDefaultTabForUser(currentUser);

    if (validTab !== currentTab) {
      setCurrentTab(validTab);
    }

    const expectedPath = TAB_ROUTES[validTab];
    if (currentPath !== expectedPath) {
      window.history.replaceState({ tab: validTab }, '', expectedPath);
    }
    document.title = `${TAB_TITLES[validTab]} | Inmobiliaria Nuevas Raíces`;
  }, [currentUser, currentTab]);

  // Support browser Back / Forward buttons with auth & permission checks
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handlePopState = () => {
      if (!currentUser) {
        if (normalizePathname(window.location.pathname) !== LOGIN_PATH) {
          window.history.replaceState({ auth: false }, '', LOGIN_PATH);
        }
        return;
      }

      const parsedTab = parseTabFromPathname(window.location.pathname);
      if (parsedTab && canAccessTab(parsedTab, currentUser)) {
        setCurrentTab(parsedTab);
      } else {
        const fallback = getDefaultTabForUser(currentUser);
        setCurrentTab(fallback);
        window.history.replaceState({ tab: fallback }, '', TAB_ROUTES[fallback]);
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [currentUser]);

  const handleAuthenticate = async (
    username: string,
    password: string
  ): Promise<{ user: SystemUser | null; error?: string }> => {
    const cleanUsername = username.trim().toLowerCase();
    const cleanPassword = password.trim();

    if (isSupabaseConfigured) {
      const res = await authenticateUserInSupabase(cleanUsername, cleanPassword);
      if (res.allUsers.length > 0) {
        setSystemUsers(res.allUsers);
      }

      if (res.error) {
        return {
          user: null,
          error: `Error al consultar Supabase (${res.error}). Verifica que ejecutaste supabase/schema.sql y configuraste las variables de entorno en Vercel.`,
        };
      }

      if (!res.user) {
        return {
          user: null,
          error: 'Usuario o contraseña incorrectos. Verifica tus credenciales.',
        };
      }

      if (!res.user.active) {
        return {
          user: null,
          error: 'Esta cuenta se encuentra desactivada. Contacta al administrador.',
        };
      }

      return { user: res.user };
    }

    const foundLocal =
      systemUsers.find(
        (u) =>
          u.username.trim().toLowerCase() === cleanUsername &&
          u.password.trim() === cleanPassword
      ) || null;

    if (!foundLocal) {
      return {
        user: null,
        error: 'Usuario o contraseña incorrectos. Verifica tus credenciales.',
      };
    }

    if (!foundLocal.active) {
      return {
        user: null,
        error: 'Esta cuenta se encuentra desactivada. Contacta al administrador.',
      };
    }

    return { user: foundLocal };
  };

  const handleLoginSuccess = (user: SystemUser) => {
    const intended = intendedTabRef.current;
    const targetTab =
      intended && canAccessTab(intended, user) ? intended : getDefaultTabForUser(user);
    intendedTabRef.current = null;

    setSystemUsers((prev) =>
      prev.some((u) => u.id === user.id)
        ? prev.map((u) => (u.id === user.id ? user : u))
        : [user, ...prev]
    );
    setActiveUserId(user.id);
    setCurrentTab(targetTab);
    try {
      localStorage.setItem(SESSION_STORAGE_KEY, user.id);
    } catch {
      // Ignore storage error
    }
    if (typeof window !== 'undefined') {
      window.history.pushState({ tab: targetTab }, '', TAB_ROUTES[targetTab]);
    }
  };

  const handleLogout = () => {
    intendedTabRef.current = null;
    setActiveUserId(null);
    setCurrentTab('inicio');
    setIsMobileMenuOpen(false);
    setIsNewSaleModalOpen(false);
    setIsNewPaymentModalOpen(false);
    setIsNewPropertyModalOpen(false);
    setContractSale(null);
    setSelectedProperty(null);
    setPaymentPlanClient(null);
    setPaymentPlanSale(null);
    try {
      localStorage.removeItem(SESSION_STORAGE_KEY);
    } catch {
      // Ignore storage error
    }
    if (typeof window !== 'undefined') {
      window.history.pushState({ auth: false }, '', LOGIN_PATH);
    }
  };

  const handleAddUser = async (newUser: SystemUser) => {
    setSystemUsers((prev) => [newUser, ...prev]);
    if (!isSupabaseConfigured) {
      return { syncedToCloud: false };
    }
    const res = await syncUser(newUser);
    return { syncedToCloud: res.ok, error: res.error };
  };

  const handleUpdateUser = async (updatedUser: SystemUser) => {
    setSystemUsers((prev) => prev.map((u) => (u.id === updatedUser.id ? updatedUser : u)));
    if (!isSupabaseConfigured) {
      return { syncedToCloud: false };
    }
    const res = await syncUser(updatedUser);
    return { syncedToCloud: res.ok, error: res.error };
  };

  const handleDeleteUser = async (userId: string) => {
    if (userId === 'USR-ADMIN' || userId === activeUserId) {
      return { syncedToCloud: false };
    }
    setSystemUsers((prev) => prev.filter((u) => u.id !== userId));
    if (!isSupabaseConfigured) {
      return { syncedToCloud: false };
    }
    const res = await removeUserFromDb(userId);
    return { syncedToCloud: res.ok, error: res.error };
  };

  const handleSelectTab = (tab: TabType) => {
    if (!currentUser) return;
    const targetTab = canAccessTab(tab, currentUser)
      ? tab
      : getDefaultTabForUser(currentUser);
    setCurrentTab(targetTab);

    if (typeof window !== 'undefined') {
      const targetPath = TAB_ROUTES[targetTab];
      if (normalizePathname(window.location.pathname) !== targetPath) {
        window.history.pushState({ tab: targetTab }, '', targetPath);
      }
    }
  };

  if (!currentUser) {
    return (
      <LoginView
        users={systemUsers}
        onLoginSuccess={handleLoginSuccess}
        onAuthenticate={handleAuthenticate}
      />
    );
  }

  const perms = currentUser.permissions;
  const effectiveTab: TabType = canAccessTab(currentTab, currentUser)
    ? currentTab
    : getDefaultTabForUser(currentUser);

  return (
    <div className="min-h-screen bg-[#f8faf9] flex flex-col font-sans text-slate-800">
      {/* Top Header */}
      <Header
        currentUser={currentUser}
        onNavigate={handleSelectTab}
        onLogout={handleLogout}
        onOpenMenu={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
      />

      {/* Main Container */}
      <div className="flex-1 flex overflow-hidden">
        {/* Sidebar Navigation */}
        <Sidebar
          currentTab={effectiveTab}
          onSelectTab={(tab) => {
            handleSelectTab(tab);
            setIsMobileMenuOpen(false);
          }}
          onLogout={handleLogout}
          isMobileOpen={isMobileMenuOpen}
          onCloseMobile={() => setIsMobileMenuOpen(false)}
          permissions={perms}
          userRole={currentUser.role}
        />

        {/* View Routing Surface */}
        <main className="flex-1 overflow-y-auto min-h-[calc(100vh-68px)]">
          {effectiveTab === 'inicio' && (
            <InicioView
              onNavigate={handleSelectTab}
              properties={properties}
              activities={activities}
              clients={clients}
              sales={sales}
              payments={payments}
              lots={lots}
              urbanizations={urbanizations}
              exchangeRate={exchangeRate}
              currentUser={currentUser}
              onSelectProperty={setSelectedProperty}
              onOpenNewSale={() => {
                if (!perms.createSales) return;
                setLotDataForSale(undefined);
                setIsNewSaleModalOpen(true);
              }}
              onOpenNewPayment={() => {
                if (!perms.createPayments) return;
                setIsNewPaymentModalOpen(true);
              }}
            />
          )}

          {effectiveTab === 'ventas' && (
            <VentasView
              sales={sales}
              urbanizations={urbanizations}
              exchangeRate={exchangeRate}
              onOpenContract={(sale) => setContractSale(sale)}
              onOpenClientProfile={() => {
                handleSelectTab('clientes');
              }}
              onOpenNewSale={() => {
                if (!perms.createSales) return;
                setLotDataForSale(undefined);
                setIsNewSaleModalOpen(true);
              }}
              onOpenPaymentPlan={(sale) => {
                setPaymentPlanClient(null);
                setPaymentPlanSale(sale);
              }}
              canCreateSales={perms.createSales}
            />
          )}

          {effectiveTab === 'pagos' && (
            <PagosView
              payments={payments}
              sales={sales}
              lots={lots}
              urbanizations={urbanizations}
              exchangeRate={exchangeRate}
              onChangeExchangeRate={perms.manageExchangeRate ? handleChangeExchangeRate : undefined}
              onOpenNewPayment={() => {
                if (!perms.createPayments) return;
                setIsNewPaymentModalOpen(true);
              }}
              onOpenContract={(sale) => setContractSale(sale)}
              onOpenPaymentPlan={(sale) => {
                setPaymentPlanClient(null);
                setPaymentPlanSale(sale);
              }}
              canCreatePayments={perms.createPayments}
              canManageExchangeRate={perms.manageExchangeRate}
            />
          )}

          {effectiveTab === 'terrenos' && (
            <TerrenosView
              lots={lots}
              urbanizations={urbanizations}
              sales={sales}
              clients={clients}
              payments={payments}
              exchangeRate={exchangeRate}
              canManageExchangeRate={perms.manageExchangeRate}
              onChangeExchangeRate={perms.manageExchangeRate ? handleChangeExchangeRate : undefined}
              onSelectLotForSale={handleSelectLotForSale}
              onAddUrbanization={handleAddUrbanization}
              onUpdateUrbanization={handleUpdateUrbanization}
              onUpdateUrbanizationWithLots={handleUpdateUrbanizationWithLots}
              onAddLot={handleAddLot}
              onAddLots={handleAddLots}
              onUpdateLot={handleUpdateLot}
              onOpenPaymentPlan={(sale) => {
                setPaymentPlanClient(null);
                setPaymentPlanSale(sale);
              }}
              canManageUrbanizations={perms.manageUrbanizations}
              canCreateSales={perms.createSales}
            />
          )}

          {effectiveTab === 'propiedades' && (
            <PropiedadesView
              properties={properties}
              onSelectProperty={setSelectedProperty}
              onOpenNewProperty={() => setIsNewPropertyModalOpen(true)}
              onSellProperty={handleOpenSaleForProperty}
              canManageProperties={perms.manageProperties}
              canCreateSales={perms.createSales}
            />
          )}

          {effectiveTab === 'clientes' && (
            <ClientesView
              clients={clients}
              onUpdateClient={handleUpdateClient}
              onOpenPaymentPlan={(client) => {
                setPaymentPlanSale(null);
                setPaymentPlanClient(client);
              }}
            />
          )}

          {effectiveTab === 'usuarios' && perms.manageUsers && (
            <UsuariosView
              users={systemUsers}
              currentUser={currentUser}
              onAddUser={handleAddUser}
              onUpdateUser={handleUpdateUser}
              onDeleteUser={handleDeleteUser}
            />
          )}
        </main>
      </div>

      {/* Modals */}
      <RegistrarVentaModal
        isOpen={isNewSaleModalOpen}
        onClose={() => {
          setIsNewSaleModalOpen(false);
          setLotDataForSale(undefined);
        }}
        urbanizations={urbanizations}
        clients={clients}
        properties={properties}
        lots={lots}
        sales={sales}
        exchangeRate={exchangeRate}
        onSaveSale={handleSaveSale}
        initialLotData={lotDataForSale}
      />

      <RegistrarPagoModal
        isOpen={isNewPaymentModalOpen}
        onClose={() => setIsNewPaymentModalOpen(false)}
        sales={sales}
        exchangeRate={exchangeRate}
        onSavePayment={handleSavePayment}
      />

      <RegistrarPropiedadModal
        isOpen={isNewPropertyModalOpen}
        onClose={() => setIsNewPropertyModalOpen(false)}
        onSaveProperty={handleSaveProperty}
        urbanizations={urbanizations}
      />

      <ContratoModal
        isOpen={!!contractSale}
        onClose={() => setContractSale(null)}
        sale={contractSale}
      />

      <PlanPagosModal
        isOpen={!!paymentPlanClient || !!paymentPlanSale}
        onClose={() => {
          setPaymentPlanClient(null);
          setPaymentPlanSale(null);
        }}
        client={paymentPlanClient}
        sale={paymentPlanSale}
        sales={sales}
        payments={payments}
        exchangeRate={exchangeRate}
        onRegisterInstallmentPayment={(saleId, installmentNumber, amount, clientName, urbanization, lot, currency) => {
          const matched = sales.find(s => s.id === saleId);
          const today = new Date();
          const dateStr = `${today.getDate().toString().padStart(2, '0')}/${(today.getMonth() + 1).toString().padStart(2, '0')}/${today.getFullYear()}`;
          const newPayment: Payment = {
            id: `P-${Math.floor(100 + Math.random() * 900)}`,
            saleId,
            date: dateStr,
            clientName,
            clientCI: matched?.clientCI,
            urbanization,
            lot,
            amount,
            currency: currency || matched?.currency || 'Bs.',
            paymentMethod: 'Transferencia',
            type: 'cliente',
            status: 'Pagado',
            concept: `Pago de Cuota N° ${installmentNumber}`,
          };
          handleSavePayment(newPayment, installmentNumber);
        }}
      />

      <PropiedadDetailModal
        isOpen={!!selectedProperty}
        onClose={() => setSelectedProperty(null)}
        property={selectedProperty}
        onOpenSaleModal={
          perms.createSales
            ? (prop) => {
                if (prop) {
                  handleOpenSaleForProperty(prop);
                } else {
                  setLotDataForSale(undefined);
                  setIsNewSaleModalOpen(true);
                }
              }
            : undefined
        }
      />
    </div>
  );
}
