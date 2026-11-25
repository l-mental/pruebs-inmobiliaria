import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  X,
  Tag,
  MapPin,
  Building2,
  ChevronLeft,
  ChevronRight,
  Check,
  Maximize2,
  ArrowLeftRight,
  ArrowUpDown,
  Upload,
  FileImage,
  Trash2,
  AlertCircle,
  Lock,
  Layers,
  DollarSign,
  Globe,
  LayoutGrid,
  Compass,
  Sparkles,
  Grid3X3,
} from 'lucide-react';
import { Urbanization, Lot, LotStatus, Currency } from '../../types';
import {
  buildHorizontalSubdivisionLayout,
  BlockLayoutInput,
} from '../../utils/urbanizationGeoLayout';
import { FreeSubdivisionMap, MapBlockItem, MapLotItem } from '../maps/FreeSubdivisionMap';
import {
  HorizontalMasterplanView,
  HorizontalPlanBlock,
} from '../maps/HorizontalMasterplanView';

interface CrearCondominioModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaveUrbanization: (urb: Urbanization, generatedLots?: Lot[]) => void;
  editingUrbanization?: Urbanization | null;
  existingLots?: Lot[];
  onUpdateUrbanizationWithLots?: (
    urb: Urbanization,
    updatedLots: Lot[],
    removedLotIds: string[]
  ) => void;
  exchangeRate?: number;
}

export interface ManzanoConfig {
  id: string;
  name: string;
  lotsCount: number;
  minLockedLots: number;
  latitude?: number;
  longitude?: number;
}

export interface LotDetail {
  id?: string;
  key: string;
  lotNumber: string;
  blockName: string;
  area: number;
  front: number;
  depth: number;
  status: LotStatus;
  buyerName?: string;
  priceBs: number;
  priceUsd: number;
  currency: Currency;
  latitude?: number;
  longitude?: number;
  existingLot?: Lot;
}

const normalizeLotNum = (lotNum: string, fallbackIndex: number): number => {
  const digits = lotNum.replace(/\D/g, '');
  const parsed = digits ? parseInt(digits, 10) : NaN;
  return !isNaN(parsed) && parsed > 0 ? parsed : fallbackIndex;
};

export const CrearCondominioModal: React.FC<CrearCondominioModalProps> = ({
  isOpen,
  onClose,
  onSaveUrbanization,
  editingUrbanization = null,
  existingLots = [],
  onUpdateUrbanizationWithLots,
  exchangeRate = 6.96,
}) => {
  const isEditMode = Boolean(editingUrbanization);
  const safeRate = exchangeRate > 0 ? exchangeRate : 6.96;
  const planFileInputRef = useRef<HTMLInputElement | null>(null);

  // Basic info & Urbanization Geo Coordinates
  const [name, setName] = useState('');
  const [location, setLocation] = useState('');
  const [city, setCity] = useState('Cochabamba');
  const [mainAvenueName, setMainAvenueName] = useState('Av. Principal');
  const [description, setDescription] = useState('');
  const [priceM2Optional, setPriceM2Optional] = useState<string>('');
  const [urbLat, setUrbLat] = useState<number>(-17.3935);
  const [urbLng, setUrbLng] = useState<number>(-66.157);
  const [columnsPerRow, setColumnsPerRow] = useState<number>(3);
  const [streetWidthMeters, setStreetWidthMeters] = useState<number>(14);
  const [isDetectingGps, setIsDetectingGps] = useState(false);

  const [cadastralPlanImage, setCadastralPlanImage] = useState<string | undefined>(undefined);
  const [cadastralPlanName, setCadastralPlanName] = useState<string | undefined>(undefined);

  // Manzanos configuration
  const [manzanosCount, setManzanosCount] = useState<number>(2);
  const [manzanosList, setManzanosList] = useState<ManzanoConfig[]>([
    { id: 'mza-1', name: 'Manzano 1', lotsCount: 10, minLockedLots: 0 },
    { id: 'mza-2', name: 'Manzano 2', lotsCount: 10, minLockedLots: 0 },
  ]);

  // Individual Lots State Map
  const [lotDetailsMap, setLotDetailsMap] = useState<Record<string, LotDetail>>({});

  // Modeler workspace view controls
  const [modelerTab, setModelerTab] = useState<'horizontal' | 'satelite' | 'grid'>('horizontal');
  const [mapClickTarget, setMapClickTarget] = useState<'urb' | 'manzano' | 'lot'>('urb');
  const [currentMzaIndex, setCurrentMzaIndex] = useState<number>(0);
  const [selectedLotNum, setSelectedLotNum] = useState<number>(1);

  // Active lot inputs
  const [editArea, setEditArea] = useState<number>(250);
  const [editFront, setEditFront] = useState<number>(10);
  const [editDepth, setEditDepth] = useState<number>(25);
  const [editCurrency, setEditCurrency] = useState<Currency>('$us.');
  const [editPriceUsd, setEditPriceUsd] = useState<number>(0);
  const [editPriceBs, setEditPriceBs] = useState<number>(0);
  const [editLotLat, setEditLotLat] = useState<string>('-17.393500');
  const [editLotLng, setEditLotLng] = useState<string>('-66.157000');

  const [formError, setFormError] = useState<string | null>(null);
  const [saveToast, setSaveToast] = useState<string | null>(null);

  // Initialize state cleanly whenever modal opens or mode changes
  useEffect(() => {
    if (!isOpen) return;
    setFormError(null);
    setSaveToast(null);
    setModelerTab('horizontal');
    setMapClickTarget('urb');
    setCurrentMzaIndex(0);
    setSelectedLotNum(1);

    if (editingUrbanization) {
      setName(editingUrbanization.name || '');
      setLocation(editingUrbanization.location || '');
      setCity(editingUrbanization.city || 'Cochabamba');
      setMainAvenueName(editingUrbanization.mainAvenueName || 'Av. Principal');
      setDescription(editingUrbanization.description || '');
      setPriceM2Optional(
        editingUrbanization.pricePerM2 ? String(editingUrbanization.pricePerM2) : ''
      );
      setUrbLat(editingUrbanization.latitude ?? -17.3935);
      setUrbLng(editingUrbanization.longitude ?? -66.157);
      setCadastralPlanImage(editingUrbanization.cadastralPlanImage);
      setCadastralPlanName(editingUrbanization.cadastralPlanName);

      const urbLots = existingLots.filter(
        (l) => l.urbanizationId === editingUrbanization.id
      );

      if (urbLots.length > 0) {
        const blocksMap = new Map<string, Lot[]>();
        urbLots.forEach((l) => {
          const blk = l.block || 'Manzano 1';
          if (!blocksMap.has(blk)) blocksMap.set(blk, []);
          blocksMap.get(blk)!.push(l);
        });

        const builtManzanos: ManzanoConfig[] = [];
        const builtMap: Record<string, LotDetail> = {};

        let mIdx = 0;
        blocksMap.forEach((bLots, blockName) => {
          const sorted = [...bLots].sort(
            (a, b) => normalizeLotNum(a.lotNumber, 999) - normalizeLotNum(b.lotNumber, 999)
          );

          let maxOccupiedIndex = 0;
          let sumLat = 0;
          let sumLng = 0;
          let coordCount = 0;

          sorted.forEach((lot, idx) => {
            const slotNum = idx + 1;
            const key = `${blockName}::${slotNum}`;
            if (lot.status !== 'Disponible' && slotNum > maxOccupiedIndex) {
              maxOccupiedIndex = slotNum;
            }
            const usdVal =
              lot.priceUsd && lot.priceUsd > 0
                ? lot.priceUsd
                : Math.round((lot.priceBs || 0) / safeRate);
            const bsVal =
              lot.priceBs && lot.priceBs > 0
                ? lot.priceBs
                : Math.round(usdVal * safeRate);

            if (lot.latitude !== undefined && lot.longitude !== undefined) {
              sumLat += lot.latitude;
              sumLng += lot.longitude;
              coordCount++;
            }

            builtMap[key] = {
              id: lot.id,
              key,
              lotNumber: lot.lotNumber,
              blockName,
              area: lot.surface || 250,
              front: lot.front || 10,
              depth: lot.depth || 25,
              status: lot.status,
              buyerName: lot.buyerName,
              priceUsd: usdVal,
              priceBs: bsVal,
              currency: lot.currency || '$us.',
              latitude: lot.latitude,
              longitude: lot.longitude,
              existingLot: lot,
            };
          });

          builtManzanos.push({
            id: `mza-${mIdx + 1}`,
            name: blockName,
            lotsCount: sorted.length,
            minLockedLots: maxOccupiedIndex,
            latitude: coordCount > 0 ? Number((sumLat / coordCount).toFixed(6)) : undefined,
            longitude: coordCount > 0 ? Number((sumLng / coordCount).toFixed(6)) : undefined,
          });
          mIdx++;
        });

        setManzanosCount(builtManzanos.length);
        setColumnsPerRow(builtManzanos.length <= 2 ? builtManzanos.length : 3);
        setManzanosList(builtManzanos);
        setLotDetailsMap(builtMap);
      } else {
        const count = Math.max(1, editingUrbanization.manzanosCount || 2);
        const list: ManzanoConfig[] = Array.from({ length: count }, (_, i) => ({
          id: `mza-${i + 1}`,
          name: `Manzano ${i + 1}`,
          lotsCount: 10,
          minLockedLots: 0,
        }));
        setManzanosCount(count);
        setColumnsPerRow(count <= 2 ? count : 3);
        setManzanosList(list);
        setLotDetailsMap({});
      }
    } else {
      // Fresh blank Create Mode
      setName('');
      setLocation('');
      setCity('Cochabamba');
      setMainAvenueName('Av. Principal');
      setDescription('');
      setPriceM2Optional('');
      setUrbLat(-17.3935);
      setUrbLng(-66.157);
      setColumnsPerRow(2);
      setStreetWidthMeters(14);
      setCadastralPlanImage(undefined);
      setCadastralPlanName(undefined);
      setManzanosCount(2);
      setManzanosList([
        { id: 'mza-1', name: 'Manzano 1', lotsCount: 10, minLockedLots: 0 },
        { id: 'mza-2', name: 'Manzano 2', lotsCount: 10, minLockedLots: 0 },
      ]);
      setLotDetailsMap({});
    }
  }, [isOpen, editingUrbanization]);

  const activeManzano =
    manzanosList[currentMzaIndex] ||
    manzanosList[0] || { id: 'mza-1', name: 'Manzano 1', lotsCount: 10, minLockedLots: 0 };

  const getLotDetail = (blockName: string, slotNum: number): LotDetail => {
    const key = `${blockName}::${slotNum}`;
    if (lotDetailsMap[key]) {
      return lotDetailsMap[key];
    }
    const refPrice = parseFloat(priceM2Optional);
    const defaultArea = 250;
    const defaultUsd = !isNaN(refPrice) && refPrice > 0 ? Math.round(defaultArea * refPrice) : 0;
    return {
      key,
      lotNumber: `Lote ${slotNum}`,
      blockName,
      area: defaultArea,
      front: 10,
      depth: 25,
      status: 'Disponible',
      priceUsd: defaultUsd,
      priceBs: Math.round(defaultUsd * safeRate),
      currency: '$us.',
    };
  };

  // Compute live horizontal + georeferenced layout for ALL configured manzanos & lots
  const modeledLayout = useMemo(() => {
    const blockInputs: BlockLayoutInput[] = manzanosList.map((mza) => ({
      name: mza.name.trim() || 'Manzano',
      centerLat: mza.latitude,
      centerLng: mza.longitude,
      lots: Array.from({ length: mza.lotsCount }, (_, idx) => {
        const slotNum = idx + 1;
        const d = getLotDetail(mza.name, slotNum);
        return {
          key: d.key,
          id: d.key,
          lotNumber: d.lotNumber,
          front: d.front,
          depth: d.depth,
          surface: d.area,
          latitude: d.latitude,
          longitude: d.longitude,
        };
      }),
    }));

    return buildHorizontalSubdivisionLayout(urbLat, urbLng, blockInputs, {
      columnsCount: columnsPerRow,
      streetWidthMeters,
      avenueWidthMeters: streetWidthMeters + 4,
    });
  }, [manzanosList, lotDetailsMap, urbLat, urbLng, columnsPerRow, streetWidthMeters, priceM2Optional, safeRate]);

  // Lookup modeled coordinates by lotKey & blockName
  const modeledCoordsLookup = useMemo(() => {
    const lotMap = new Map<string, { lat: number; lng: number }>();
    const blockMap = new Map<string, { lat: number; lng: number }>();
    modeledLayout.blocks.forEach((b) => {
      blockMap.set(b.blockName, { lat: b.center[0], lng: b.center[1] });
      b.lots.forEach((l) => {
        lotMap.set(l.lotKey, { lat: l.center[0], lng: l.center[1] });
      });
    });
    return { lotMap, blockMap };
  }, [modeledLayout]);

  // Sync lot editor fields whenever active manzano or selected lot changes
  useEffect(() => {
    if (!isOpen) return;
    const detail = getLotDetail(activeManzano.name, selectedLotNum);
    const modeledCoord = modeledCoordsLookup.lotMap.get(detail.key);
    setEditArea(detail.area);
    setEditFront(detail.front);
    setEditDepth(detail.depth);
    setEditCurrency(detail.currency || '$us.');
    setEditPriceUsd(detail.priceUsd);
    setEditPriceBs(detail.priceBs);
    const lat = detail.latitude ?? modeledCoord?.lat ?? urbLat;
    const lng = detail.longitude ?? modeledCoord?.lng ?? urbLng;
    setEditLotLat(lat.toFixed(6));
    setEditLotLng(lng.toFixed(6));
  }, [isOpen, selectedLotNum, activeManzano.name, lotDetailsMap, modeledCoordsLookup]);

  const handleManzanosCountChange = (newCount: number) => {
    const minRequired = isEditMode
      ? manzanosList.filter((m) => m.minLockedLots > 0).length
      : 1;
    const validCount = Math.max(Math.max(1, minRequired), Math.min(80, newCount || 1));
    setManzanosCount(validCount);

    setManzanosList((prev) => {
      const nextList: ManzanoConfig[] = [];
      for (let i = 0; i < validCount; i++) {
        if (prev[i]) {
          nextList.push(prev[i]);
        } else {
          nextList.push({
            id: `mza-${i + 1}`,
            name: `Manzano ${i + 1}`,
            lotsCount: 10,
            minLockedLots: 0,
          });
        }
      }
      return nextList;
    });

    if (currentMzaIndex >= validCount) {
      setCurrentMzaIndex(Math.max(0, validCount - 1));
      setSelectedLotNum(1);
    }
  };

  const handleRenameManzano = (mzaIndex: number, newName: string) => {
    const oldName = manzanosList[mzaIndex]?.name;
    setManzanosList((prev) =>
      prev.map((m, idx) => (idx === mzaIndex ? { ...m, name: newName } : m))
    );
    if (oldName && oldName !== newName) {
      setLotDetailsMap((prev) => {
        const next: Record<string, LotDetail> = {};
        Object.entries(prev).forEach(([k, val]) => {
          if (val.blockName === oldName) {
            const slotPart = k.split('::')[1] || '1';
            const nextKey = `${newName}::${slotPart}`;
            next[nextKey] = { ...val, key: nextKey, blockName: newName };
          } else {
            next[k] = val;
          }
        });
        return next;
      });
    }
  };

  const handleUpdateLotCountForManzano = (mzaIndex: number, newLots: number) => {
    const target = manzanosList[mzaIndex];
    const minAllowed = Math.max(1, target?.minLockedLots || 0);
    const validLots = Math.max(minAllowed, Math.min(80, newLots || 1));
    setManzanosList((prev) =>
      prev.map((m, idx) => (idx === mzaIndex ? { ...m, lotsCount: validLots } : m))
    );
    if (mzaIndex === currentMzaIndex && selectedLotNum > validLots) {
      setSelectedLotNum(validLots);
    }
  };

  const totalLotesAsignados = useMemo(
    () => manzanosList.reduce((acc, m) => acc + m.lotsCount, 0),
    [manzanosList]
  );

  const currentDetail = getLotDetail(activeManzano.name, selectedLotNum);
  const isCurrentLotLocked =
    isEditMode && Boolean(currentDetail.existingLot && currentDetail.status !== 'Disponible');

  const persistCurrentLotPatch = (patch: Partial<LotDetail>) => {
    const key = `${activeManzano.name}::${selectedLotNum}`;
    const existing = getLotDetail(activeManzano.name, selectedLotNum);

    setLotDetailsMap((prev) => ({
      ...prev,
      [key]: {
        ...existing,
        area: Number(patch.area ?? editArea) || 250,
        front: Number(patch.front ?? editFront) || 10,
        depth: Number(patch.depth ?? editDepth) || 25,
        currency: patch.currency ?? editCurrency,
        priceUsd: Math.max(0, Number(patch.priceUsd ?? editPriceUsd) || 0),
        priceBs: Math.max(0, Number(patch.priceBs ?? editPriceBs) || 0),
        latitude: patch.latitude !== undefined ? patch.latitude : existing.latitude,
        longitude: patch.longitude !== undefined ? patch.longitude : existing.longitude,
        status: existing.existingLot && existing.status !== 'Disponible' ? existing.status : existing.status,
      },
    }));
  };

  const handlePriceUsdChange = (newUsd: number) => {
    const cleanUsd = Math.max(0, newUsd);
    const syncedBs = Math.round(cleanUsd * safeRate);
    setEditPriceUsd(cleanUsd);
    setEditPriceBs(syncedBs);
    setEditCurrency('$us.');
    persistCurrentLotPatch({ priceUsd: cleanUsd, priceBs: syncedBs, currency: '$us.' });
  };

  const handlePriceBsChange = (newBs: number) => {
    const cleanBs = Math.max(0, newBs);
    const syncedUsd = safeRate > 0 ? Math.round(cleanBs / safeRate) : 0;
    setEditPriceBs(cleanBs);
    setEditPriceUsd(syncedUsd);
    setEditCurrency('Bs.');
    persistCurrentLotPatch({ priceUsd: syncedUsd, priceBs: cleanBs, currency: 'Bs.' });
  };

  const handleApplyBlockPrice = () => {
    const usd = Math.max(0, Number(editPriceUsd) || 0);
    const bs = Math.max(0, Number(editPriceBs) || 0);
    setLotDetailsMap((prev) => {
      const next = { ...prev };
      for (let i = 1; i <= activeManzano.lotsCount; i++) {
        const key = `${activeManzano.name}::${i}`;
        const existing = next[key] || getLotDetail(activeManzano.name, i);
        if (existing.status === 'Disponible') {
          next[key] = {
            ...existing,
            priceUsd: usd,
            priceBs: bs,
            currency: editCurrency,
          };
        }
      }
      return next;
    });
    setSaveToast(`Precio aplicado a todos los lotes disponibles de ${activeManzano.name}`);
    setTimeout(() => setSaveToast(null), 3000);
  };

  const handleRecalculateAllCoordinates = (nextLat: number, nextLng: number) => {
    setUrbLat(nextLat);
    setUrbLng(nextLng);
    setManzanosList((prev) =>
      prev.map((m) => ({ ...m, latitude: undefined, longitude: undefined }))
    );
    setLotDetailsMap((prev) => {
      const next: Record<string, LotDetail> = {};
      Object.entries(prev).forEach(([k, val]) => {
        next[k] = { ...val, latitude: undefined, longitude: undefined };
      });
      return next;
    });
  };

  const handleMapClickInModeler = (lat: number, lng: number) => {
    if (mapClickTarget === 'urb') {
      handleRecalculateAllCoordinates(lat, lng);
      setSaveToast(`Urbanización reubicada en ${lat.toFixed(5)}, ${lng.toFixed(5)}`);
      setTimeout(() => setSaveToast(null), 2500);
    } else if (mapClickTarget === 'manzano') {
      setManzanosList((prev) =>
        prev.map((m, idx) =>
          idx === currentMzaIndex ? { ...m, latitude: lat, longitude: lng } : m
        )
      );
      // Clear custom lot overrides inside this manzano so lots follow the new manzano center cleanly
      setLotDetailsMap((prev) => {
        const next: Record<string, LotDetail> = {};
        Object.entries(prev).forEach(([k, val]) => {
          if (val.blockName === activeManzano.name) {
            next[k] = { ...val, latitude: undefined, longitude: undefined };
          } else {
            next[k] = val;
          }
        });
        return next;
      });
      setSaveToast(`${activeManzano.name} ubicado en ${lat.toFixed(5)}, ${lng.toFixed(5)}`);
      setTimeout(() => setSaveToast(null), 2500);
    } else {
      setEditLotLat(lat.toFixed(6));
      setEditLotLng(lng.toFixed(6));
      persistCurrentLotPatch({ latitude: lat, longitude: lng });
      setSaveToast(
        `${currentDetail.lotNumber} (${activeManzano.name}) ubicado en ${lat.toFixed(5)}, ${lng.toFixed(5)}`
      );
      setTimeout(() => setSaveToast(null), 2500);
    }
  };

  const handleDetectGps = () => {
    if (!('geolocation' in navigator)) return;
    setIsDetectingGps(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        handleRecalculateAllCoordinates(lat, lng);
        setIsDetectingGps(false);
        setSaveToast(`Coordenadas GPS detectadas: ${lat}, ${lng}`);
        setTimeout(() => setSaveToast(null), 3000);
      },
      () => {
        setIsDetectingGps(false);
      },
      { timeout: 7000 }
    );
  };

  const handleUploadPlanFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (result) {
        setCadastralPlanImage(result);
        setCadastralPlanName(file.name);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handlePrevMza = () => {
    setCurrentMzaIndex((prev) => (prev > 0 ? prev - 1 : manzanosList.length - 1));
    setSelectedLotNum(1);
  };

  const handleNextMza = () => {
    setCurrentMzaIndex((prev) => (prev < manzanosList.length - 1 ? prev + 1 : 0));
    setSelectedLotNum(1);
  };

  // Build Horizontal Masterplan & Map previews dynamically from the modeled layout
  const horizontalPreviewBlocks: HorizontalPlanBlock[] = useMemo(() => {
    return manzanosList.map((mza) => {
      const blockGeo = modeledLayout.blocks.find((b) => b.blockName === mza.name);
      return {
        blockName: mza.name,
        latitude: blockGeo?.center[0] ?? mza.latitude,
        longitude: blockGeo?.center[1] ?? mza.longitude,
        lots: Array.from({ length: mza.lotsCount }, (_, idx) => {
          const slotNum = idx + 1;
          const d = getLotDetail(mza.name, slotNum);
          const geoLot = blockGeo?.lots[idx];
          const priceLabel =
            d.priceUsd > 0
              ? `$us.${d.priceUsd.toLocaleString('es-BO')}`
              : d.priceBs > 0
                ? `Bs.${d.priceBs.toLocaleString('es-BO')}`
                : 'S/P';
          return {
            id: d.key,
            lotNumber: d.lotNumber,
            blockName: mza.name,
            surface: d.area,
            priceLabel,
            status: d.status,
            latitude: d.latitude ?? geoLot?.center[0],
            longitude: d.longitude ?? geoLot?.center[1],
            buyerName: d.buyerName,
          };
        }),
      };
    });
  }, [manzanosList, lotDetailsMap, modeledLayout, priceM2Optional, safeRate]);

  const mapPreviewBlocks: MapBlockItem[] = useMemo(() => {
    return modeledLayout.blocks.map((b) => ({
      name: b.blockName,
      center: b.center,
      polygon: b.polygon,
    }));
  }, [modeledLayout]);

  const mapPreviewLots: MapLotItem[] = useMemo(() => {
    const items: MapLotItem[] = [];
    modeledLayout.blocks.forEach((b) => {
      b.lots.forEach((geoLot, idx) => {
        const d = getLotDetail(b.blockName, idx + 1);
        const priceLabel =
          d.currency === '$us.'
            ? `$us. ${d.priceUsd.toLocaleString('es-BO')}`
            : `Bs. ${d.priceBs.toLocaleString('es-BO')}`;
        items.push({
          id: d.key,
          lotNumber: d.lotNumber,
          block: b.blockName,
          surface: d.area,
          priceLabel,
          status: d.status,
          center: geoLot.center,
          polygon: geoLot.polygon,
          buyerName: d.buyerName,
        });
      });
    });
    return items;
  }, [modeledLayout, lotDetailsMap, priceM2Optional, safeRate]);

  const handleSelectLotFromPreview = (lotKey: string) => {
    const [blkName, slotStr] = lotKey.split('::');
    const mIdx = manzanosList.findIndex((m) => m.name === blkName);
    if (mIdx >= 0) {
      setCurrentMzaIndex(mIdx);
    }
    const slotNum = parseInt(slotStr || '1', 10);
    if (!isNaN(slotNum) && slotNum > 0) {
      setSelectedLotNum(slotNum);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!name.trim() || !location.trim()) {
      setFormError('Completa el nombre y la ubicación de la urbanización.');
      return;
    }

    const parsedRefM2 = parseFloat(priceM2Optional);
    const validRefM2 = !isNaN(parsedRefM2) && parsedRefM2 > 0 ? parsedRefM2 : 0;

    const urbId = editingUrbanization
      ? editingUrbanization.id
      : `URB-${Date.now().toString().slice(-4)}`;

    const builtLots: Lot[] = [];
    const retainedLotIds = new Set<string>();

    manzanosList.forEach((mza, mzaIdx) => {
      const cleanBlock = mza.name.trim() || `Manzano ${mzaIdx + 1}`;
      const blockGeo = modeledLayout.blocks[mzaIdx];

      for (let l = 1; l <= mza.lotsCount; l++) {
        const detail = getLotDetail(mza.name, l);
        const existingLot = detail.existingLot;
        const surf = Number(detail.area) || 250;
        const frontVal = Number(detail.front) || 10;
        const depthVal = Number(detail.depth) || 25;

        const priceUsd = Math.max(0, Math.round(detail.priceUsd || 0));
        const priceBs = Math.max(0, Math.round(detail.priceBs || priceUsd * safeRate));

        // CRITICAL: On creation, ALL lots MUST start strictly as 'Disponible'.
        const safeStatus: LotStatus =
          isEditMode && existingLot ? existingLot.status : 'Disponible';
        const safeBuyerName =
          isEditMode && existingLot && existingLot.status !== 'Disponible'
            ? existingLot.buyerName
            : undefined;

        const lotId = existingLot
          ? existingLot.id
          : `L-${urbId}-${cleanBlock.replace(/\s+/g, '')}-${l}-${Date.now().toString().slice(-3)}`;

        if (existingLot) {
          retainedLotIds.add(existingLot.id);
        }

        const geoLot = blockGeo?.lots[l - 1];
        const finalLat = detail.latitude ?? geoLot?.center[0] ?? urbLat;
        const finalLng = detail.longitude ?? geoLot?.center[1] ?? urbLng;

        builtLots.push({
          ...(existingLot || {}),
          id: lotId,
          lotNumber: existingLot?.lotNumber || `Lote ${l}`,
          block: cleanBlock,
          urbanizationId: urbId,
          urbanizationName: name.trim(),
          surface: surf,
          front: frontVal,
          depth: depthVal,
          priceBs,
          priceUsd,
          currency: detail.currency || '$us.',
          status: safeStatus,
          buyerName: safeBuyerName,
          latitude: Number(finalLat.toFixed(6)),
          longitude: Number(finalLng.toFixed(6)),
          streetName: existingLot?.streetName || mainAvenueName.trim() || 'Calle Interna',
          cadastralCode:
            existingLot?.cadastralCode ||
            `CAT-${cleanBlock.replace(/\s+/g, '')}-${String(l).padStart(3, '0')}`,
          zone: existingLot?.zone || 'Residencial',
          observations:
            existingLot?.observations ||
            `Lote ${l} (${cleanBlock}). Frente ${frontVal}m, Fondo ${depthVal}m.`,
        });
      }
    });

    const availCount = builtLots.filter((l) => l.status === 'Disponible').length;
    const soldCount = builtLots.filter((l) => l.status === 'Vendido').length;
    const reservedCount = builtLots.filter((l) => l.status === 'Reservado').length;

    const urbPayload: Urbanization = {
      ...(editingUrbanization || {}),
      id: urbId,
      name: name.trim(),
      city: city.trim() || 'Cochabamba',
      location: location.trim(),
      mainAvenueName: mainAvenueName.trim() || 'Av. Principal',
      totalLots: builtLots.length,
      availableLots: availCount,
      soldLots: soldCount,
      reservedLots: reservedCount,
      pricePerM2: validRefM2,
      basePricePerM2: validRefM2,
      latitude: Number(urbLat.toFixed(6)),
      longitude: Number(urbLng.toFixed(6)),
      description:
        description.trim() ||
        `Urbanización ${name.trim()} ubicada en ${location.trim()}, ${city.trim()}. Con ${manzanosList.length} manzanos y ${builtLots.length} lotes.`,
      amenities: editingUrbanization?.amenities || [
        'Agua Potable',
        'Energía Eléctrica',
        'Vías Pavimentadas',
        'Áreas Verdes',
      ],
      features: editingUrbanization?.features || [
        'Agua Potable',
        'Energía Eléctrica',
        'Vías Pavimentadas',
        'Áreas Verdes',
      ],
      image:
        editingUrbanization?.image ||
        'https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=1200&q=80',
      images: editingUrbanization?.images || [
        'https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=1200&q=80',
      ],
      manzanosCount: manzanosList.length,
      hasCadastralPlan: Boolean(cadastralPlanImage),
      cadastralPlanImage,
      cadastralPlanName,
    };

    if (isEditMode && onUpdateUrbanizationWithLots) {
      const removedIds = existingLots
        .filter(
          (l) =>
            l.urbanizationId === urbId &&
            !retainedLotIds.has(l.id) &&
            l.status === 'Disponible'
        )
        .map((l) => l.id);
      onUpdateUrbanizationWithLots(urbPayload, builtLots, removedIds);
    } else {
      onSaveUrbanization(urbPayload, builtLots);
    }

    onClose();
  };

  if (!isOpen) return null;

  const activeBlockCenter = modeledCoordsLookup.blockMap.get(activeManzano.name);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/60 backdrop-blur-xs overflow-y-auto">
      <div className="relative w-full max-w-7xl bg-white rounded-2xl sm:rounded-3xl shadow-2xl border border-slate-200 overflow-hidden my-auto text-slate-800 max-h-[96vh] flex flex-col">
        <input
          ref={planFileInputRef}
          type="file"
          accept="image/*"
          onChange={handleUploadPlanFile}
          className="hidden"
        />

        {/* Header */}
        <div className="bg-[#072a1b] text-white px-4 sm:px-6 py-4 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center text-amber-300 shrink-0">
              <Building2 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-black tracking-tight truncate">
                {isEditMode
                  ? `Editar y Modelar Urbanización: ${editingUrbanization?.name}`
                  : 'Modelar y Registrar Nueva Urbanización'}
              </h2>
              <p className="text-xs text-emerald-200/85 truncate">
                Diseña el plano horizontal, ubica la urbanización, manzanos y lotes por Latitud/Longitud y asigna precios individuales.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-xl text-emerald-200 hover:text-white hover:bg-white/10 flex items-center justify-center cursor-pointer shrink-0"
            title="Cerrar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5 bg-slate-50/50">
          {formError && (
            <div className="p-3 bg-rose-50 border border-rose-300 rounded-xl text-xs font-bold text-rose-800 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
            {/* LEFT COLUMN: Basic Info + Geo Location + Manzanos Builder */}
            <div className="xl:col-span-5 space-y-4">
              {/* 1. Información General & Coordenadas de la Urbanización */}
              <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-2xs space-y-3">
                <h3 className="font-black text-slate-900 text-xs uppercase tracking-wider flex items-center gap-2 border-b border-slate-100 pb-2">
                  <Tag className="w-4 h-4 text-emerald-700" />
                  <span>1. Datos y Ubicación Geográfica (Lat/Lng)</span>
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                  <div className="min-w-0">
                    <label className="block font-bold text-slate-700 mb-1">Nombre *</label>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Ej. Jardines del Sur"
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                    />
                  </div>
                  <div className="min-w-0">
                    <label className="block font-bold text-slate-700 mb-1">Ubicación / Zona *</label>
                    <input
                      type="text"
                      required
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      placeholder="Ej. Sacaba Km 7"
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                    />
                  </div>
                  <div className="min-w-0">
                    <label className="block font-bold text-slate-700 mb-1">Ciudad</label>
                    <input
                      type="text"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="Cochabamba"
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-semibold text-slate-900"
                    />
                  </div>
                  <div className="min-w-0">
                    <label className="block font-bold text-slate-700 mb-1">Avenida Principal</label>
                    <input
                      type="text"
                      value={mainAvenueName}
                      onChange={(e) => setMainAvenueName(e.target.value)}
                      placeholder="Ej. Av. Las Palmeras"
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-semibold text-slate-900"
                    />
                  </div>
                </div>

                {/* Urbanization Lat/Lng */}
                <div className="p-3 bg-emerald-50/70 border border-emerald-200 rounded-xl space-y-2 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-black text-emerald-950 flex items-center gap-1.5">
                      <Compass className="w-3.5 h-3.5 text-emerald-700" />
                      Centro de la Urbanización
                    </span>
                    <button
                      type="button"
                      onClick={handleDetectGps}
                      disabled={isDetectingGps}
                      className="px-2.5 py-1 bg-[#072a1b] hover:bg-[#0d3f2b] text-white rounded-lg text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Sparkles className="w-3 h-3 text-amber-300" />
                      <span>{isDetectingGps ? 'Detectando...' : 'Mi GPS'}</span>
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                        Latitud
                      </label>
                      <input
                        type="number"
                        step="0.00001"
                        value={urbLat}
                        onChange={(e) => {
                          const v = parseFloat(e.target.value);
                          if (!isNaN(v)) handleRecalculateAllCoordinates(v, urbLng);
                        }}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-mono text-xs font-bold text-slate-900 tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                        Longitud
                      </label>
                      <input
                        type="number"
                        step="0.00001"
                        value={urbLng}
                        onChange={(e) => {
                          const v = parseFloat(e.target.value);
                          if (!isNaN(v)) handleRecalculateAllCoordinates(urbLat, v);
                        }}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-mono text-xs font-bold text-slate-900 tabular-nums"
                      />
                    </div>
                  </div>
                </div>

                {/* Layout Distribution Modeling Controls */}
                <div className="grid grid-cols-3 gap-2 text-xs">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Manz. por Fila</label>
                    <select
                      value={columnsPerRow}
                      onChange={(e) => setColumnsPerRow(Number(e.target.value))}
                      className="w-full px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-xl font-black text-slate-900 cursor-pointer"
                    >
                      <option value={1}>1 col</option>
                      <option value={2}>2 cols</option>
                      <option value={3}>3 cols</option>
                      <option value={4}>4 cols</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Ancho Calle (m)</label>
                    <input
                      type="number"
                      min={8}
                      max={40}
                      value={streetWidthMeters}
                      onChange={(e) => setStreetWidthMeters(Number(e.target.value) || 14)}
                      className="w-full px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-900 tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Ref. m² ($us.)</label>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      value={priceM2Optional}
                      onChange={(e) => setPriceM2Optional(e.target.value)}
                      placeholder="Opcional"
                      className="w-full px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-xl font-semibold text-slate-900 tabular-nums"
                    />
                  </div>
                </div>

                {/* Optional uploaded plan image */}
                <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <FileImage className="w-4 h-4 text-emerald-700 shrink-0" />
                    <span className="font-bold text-slate-700 truncate">
                      {cadastralPlanImage
                        ? `Imagen: ${cadastralPlanName || 'Cargada'}`
                        : 'Plano modelado automáticamente'}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => planFileInputRef.current?.click()}
                      className="px-2.5 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-200 rounded-lg font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>{cadastralPlanImage ? 'Cambiar' : 'Subir Imagen'}</span>
                    </button>
                    {cadastralPlanImage && (
                      <button
                        type="button"
                        onClick={() => {
                          setCadastralPlanImage(undefined);
                          setCadastralPlanName(undefined);
                        }}
                        className="p-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-lg cursor-pointer"
                        title="Quitar imagen adjunta"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* 2. Estructura de Manzanos */}
              <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-2xs space-y-3">
                <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2">
                  <h3 className="font-black text-slate-900 text-xs uppercase tracking-wider flex items-center gap-2">
                    <Layers className="w-4 h-4 text-emerald-700" />
                    <span>2. Manzanos y Lotes</span>
                  </h3>
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-bold text-slate-600">Manzanos:</span>
                    <input
                      type="number"
                      min={1}
                      max={80}
                      value={manzanosCount}
                      onChange={(e) => handleManzanosCountChange(parseInt(e.target.value, 10) || 1)}
                      className="w-16 text-center font-black bg-slate-50 border border-slate-300 rounded-lg py-1 text-slate-900 tabular-nums"
                    />
                  </div>
                </div>

                <div className="border border-slate-200 rounded-xl overflow-hidden">
                  <div className="grid grid-cols-12 bg-slate-100 text-[11px] font-black text-slate-700 py-2 px-3 border-b border-slate-200">
                    <span className="col-span-7">Nombre del Manzano</span>
                    <span className="col-span-5 text-right">Cant. Lotes</span>
                  </div>
                  <div className="max-h-48 overflow-y-auto divide-y divide-slate-100 text-xs bg-white">
                    {manzanosList.map((mza, idx) => (
                      <div
                        key={mza.id}
                        onClick={() => {
                          setCurrentMzaIndex(idx);
                          setSelectedLotNum(1);
                        }}
                        className={`grid grid-cols-12 items-center gap-2 py-1.5 px-3 cursor-pointer transition-colors ${
                          idx === currentMzaIndex ? 'bg-emerald-50/90' : 'hover:bg-slate-50'
                        }`}
                      >
                        <div className="col-span-7 flex items-center gap-1.5 min-w-0">
                          <input
                            type="text"
                            value={mza.name}
                            onClick={(e) => e.stopPropagation()}
                            onChange={(e) => handleRenameManzano(idx, e.target.value)}
                            disabled={mza.minLockedLots > 0}
                            className="w-full bg-transparent border border-transparent focus:border-emerald-400 focus:bg-white rounded px-1.5 py-0.5 font-bold text-slate-800 truncate disabled:opacity-80"
                          />
                        </div>
                        <div className="col-span-5 flex items-center justify-end gap-1.5">
                          {mza.minLockedLots > 0 && (
                            <span className="text-[10px] font-bold text-amber-700">
                              min {mza.minLockedLots}
                            </span>
                          )}
                          <input
                            type="number"
                            min={Math.max(1, mza.minLockedLots)}
                            max={80}
                            value={mza.lotsCount}
                            onClick={(e) => e.stopPropagation()}
                            onChange={(e) =>
                              handleUpdateLotCountForManzano(idx, parseInt(e.target.value, 10) || 1)
                            }
                            className="w-16 text-right bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 text-xs font-black text-slate-900 tabular-nums"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Active Manzano Coordinates Box */}
                <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-[11px] space-y-1.5">
                  <div className="flex items-center justify-between font-bold text-slate-800">
                    <span>Coordenadas de {activeManzano.name}:</span>
                    <span className="font-mono text-emerald-800 tabular-nums">
                      {(activeManzano.latitude ?? activeBlockCenter?.lat ?? urbLat).toFixed(5)},{' '}
                      {(activeManzano.longitude ?? activeBlockCenter?.lng ?? urbLng).toFixed(5)}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="number"
                      step="0.00001"
                      value={Number((activeManzano.latitude ?? activeBlockCenter?.lat ?? urbLat).toFixed(6))}
                      onChange={(e) => {
                        const v = parseFloat(e.target.value);
                        if (!isNaN(v)) {
                          setManzanosList((prev) =>
                            prev.map((m, i) => (i === currentMzaIndex ? { ...m, latitude: v } : m))
                          );
                        }
                      }}
                      className="px-2 py-1 bg-white border border-slate-300 rounded-lg font-mono text-[11px] tabular-nums"
                      aria-label="Latitud del manzano"
                    />
                    <input
                      type="number"
                      step="0.00001"
                      value={Number((activeManzano.longitude ?? activeBlockCenter?.lng ?? urbLng).toFixed(6))}
                      onChange={(e) => {
                        const v = parseFloat(e.target.value);
                        if (!isNaN(v)) {
                          setManzanosList((prev) =>
                            prev.map((m, i) => (i === currentMzaIndex ? { ...m, longitude: v } : m))
                          );
                        }
                      }}
                      className="px-2 py-1 bg-white border border-slate-300 rounded-lg font-mono text-[11px] tabular-nums"
                      aria-label="Longitud del manzano"
                    />
                  </div>
                </div>

                <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 flex items-center justify-between">
                  <div>
                    <span className="text-[11px] font-black uppercase text-emerald-900 block">
                      Total de Lotes Modelados
                    </span>
                    <span className="text-[11px] text-emerald-800">
                      {isEditMode
                        ? 'Ventas y clientes actuales se mantienen intactos.'
                        : 'Todos los lotes inician DISPONIBLES.'}
                    </span>
                  </div>
                  <span className="text-2xl font-black text-[#072a1b] tabular-nums">
                    {totalLotesAsignados}
                  </span>
                </div>
              </div>
            </div>

            {/* RIGHT COLUMN: LIVE HORIZONTAL & SATELLITE MODELER + INDIVIDUAL LOT EDITOR */}
            <div className="xl:col-span-7 bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 shadow-2xs space-y-4">
              {/* Top Modeler View Switcher */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <h3 className="font-black text-slate-900 text-xs sm:text-sm uppercase tracking-wide">
                    Modelador Interactivo del Plano y Coordenadas
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Haz clic en cualquier lote para editar su precio ($us. / Bs.), dimensiones o ubicación.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200">
                  <button
                    type="button"
                    onClick={() => setModelerTab('horizontal')}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold inline-flex items-center gap-1 cursor-pointer ${
                      modelerTab === 'horizontal'
                        ? 'bg-[#072a1b] text-white'
                        : 'text-slate-700 hover:bg-white'
                    }`}
                  >
                    <LayoutGrid className="w-3.5 h-3.5" />
                    <span>Plano Horizontal</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setModelerTab('satelite')}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold inline-flex items-center gap-1 cursor-pointer ${
                      modelerTab === 'satelite'
                        ? 'bg-[#072a1b] text-white'
                        : 'text-slate-700 hover:bg-white'
                    }`}
                  >
                    <Globe className="w-3.5 h-3.5" />
                    <span>Mapa Satelital</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setModelerTab('grid')}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold inline-flex items-center gap-1 cursor-pointer ${
                      modelerTab === 'grid'
                        ? 'bg-[#072a1b] text-white'
                        : 'text-slate-700 hover:bg-white'
                    }`}
                  >
                    <Grid3X3 className="w-3.5 h-3.5" />
                    <span>Cuadrícula</span>
                  </button>
                </div>
              </div>

              {/* Navigation between Manzanos */}
              <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 p-2 rounded-xl border border-slate-200">
                <button
                  type="button"
                  onClick={handlePrevMza}
                  className="px-2.5 py-1 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg text-xs font-bold text-slate-700 flex items-center gap-1 cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Anterior</span>
                </button>

                <select
                  value={currentMzaIndex}
                  onChange={(e) => {
                    setCurrentMzaIndex(Number(e.target.value));
                    setSelectedLotNum(1);
                  }}
                  className="bg-white border border-slate-300 rounded-lg px-3 py-1 text-xs font-black text-slate-900 cursor-pointer"
                >
                  {manzanosList.map((mza, idx) => (
                    <option key={mza.id} value={idx}>
                      {mza.name} ({mza.lotsCount} lotes)
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={handleNextMza}
                  className="px-2.5 py-1 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg text-xs font-bold text-slate-700 flex items-center gap-1 cursor-pointer"
                >
                  <span className="hidden sm:inline">Siguiente</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Live Visual Preview Surface */}
              {modelerTab === 'horizontal' ? (
                <HorizontalMasterplanView
                  urbanizationName={name.trim() || 'Nueva Urbanización'}
                  mainAvenueName={mainAvenueName}
                  blocks={horizontalPreviewBlocks}
                  selectedLotId={`${activeManzano.name}::${selectedLotNum}`}
                  selectedBlockName={activeManzano.name}
                  onSelectLot={(lot) => handleSelectLotFromPreview(lot.id)}
                  columnsPerRow={columnsPerRow}
                  compact
                />
              ) : modelerTab === 'satelite' ? (
                <div className="space-y-2">
                  {/* Click Target Selector */}
                  <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-emerald-50 border border-emerald-200 rounded-xl text-xs">
                    <span className="font-bold text-emerald-950 flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-emerald-700" />
                      Al hacer clic en el mapa:
                    </span>
                    <div className="flex flex-wrap items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setMapClickTarget('urb')}
                        className={`px-2.5 py-1 rounded-lg font-bold cursor-pointer ${
                          mapClickTarget === 'urb'
                            ? 'bg-[#072a1b] text-white'
                            : 'bg-white text-slate-700 border border-slate-200'
                        }`}
                      >
                        Mover Urbanización
                      </button>
                      <button
                        type="button"
                        onClick={() => setMapClickTarget('manzano')}
                        className={`px-2.5 py-1 rounded-lg font-bold cursor-pointer ${
                          mapClickTarget === 'manzano'
                            ? 'bg-[#072a1b] text-white'
                            : 'bg-white text-slate-700 border border-slate-200'
                        }`}
                      >
                        Ubicar {activeManzano.name}
                      </button>
                      <button
                        type="button"
                        onClick={() => setMapClickTarget('lot')}
                        className={`px-2.5 py-1 rounded-lg font-bold cursor-pointer ${
                          mapClickTarget === 'lot'
                            ? 'bg-[#072a1b] text-white'
                            : 'bg-white text-slate-700 border border-slate-200'
                        }`}
                      >
                        Ubicar {currentDetail.lotNumber}
                      </button>
                    </div>
                  </div>

                  <FreeSubdivisionMap
                    center={[urbLat, urbLng]}
                    urbanizationName={name.trim() || 'Nueva Urbanización'}
                    blocks={mapPreviewBlocks}
                    lots={mapPreviewLots}
                    selectedLotId={`${activeManzano.name}::${selectedLotNum}`}
                    selectedBlockName={activeManzano.name}
                    onSelectLot={handleSelectLotFromPreview}
                    onMapClick={handleMapClickInModeler}
                    clickHint={
                      mapClickTarget === 'urb'
                        ? 'Haz clic para mover toda la urbanización'
                        : mapClickTarget === 'manzano'
                          ? `Haz clic para ubicar ${activeManzano.name}`
                          : `Haz clic para ubicar ${currentDetail.lotNumber}`
                    }
                    heightClass="h-[320px] sm:h-[360px]"
                  />
                </div>
              ) : (
                <div className="bg-white rounded-2xl p-3 border border-slate-200 max-h-60 overflow-y-auto">
                  <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                    {Array.from({ length: activeManzano.lotsCount }, (_, idx) => {
                      const lotNum = idx + 1;
                      const detail = getLotDetail(activeManzano.name, lotNum);
                      const isSelected = selectedLotNum === lotNum;
                      const isSold = detail.status === 'Vendido';
                      const isReserved = detail.status === 'Reservado';
                      const isMoratoria = detail.status === 'En Moratoria';

                      return (
                        <button
                          key={lotNum}
                          type="button"
                          onClick={() => setSelectedLotNum(lotNum)}
                          className={`p-2 rounded-xl border-2 text-left cursor-pointer transition-all ${
                            isSelected
                              ? 'border-[#072a1b] bg-emerald-50 ring-2 ring-emerald-600/25'
                              : isSold
                                ? 'border-slate-300 bg-slate-100 text-slate-600'
                                : isReserved
                                  ? 'border-amber-300 bg-amber-50'
                                  : isMoratoria
                                    ? 'border-rose-300 bg-rose-50'
                                    : 'border-emerald-200 bg-white hover:bg-emerald-50/40'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-black text-xs text-slate-900 truncate">
                              {detail.lotNumber}
                            </span>
                            {detail.status !== 'Disponible' && (
                              <Lock className="w-3 h-3 text-slate-500 shrink-0" />
                            )}
                          </div>
                          <div className="text-[10px] font-bold text-emerald-800 tabular-nums truncate mt-0.5">
                            {detail.priceUsd > 0
                              ? `$us. ${detail.priceUsd.toLocaleString('es-BO')}`
                              : detail.priceBs > 0
                                ? `Bs. ${detail.priceBs.toLocaleString('es-BO')}`
                                : 'Sin precio'}
                          </div>
                          <div className="text-[9.5px] text-slate-500 tabular-nums">
                            {detail.area} m²
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Selected Lot Editor (Dimensions + Individual Pricing + Exact Lat/Lng) */}
              <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-black text-slate-900 uppercase">
                    Editando: {currentDetail.lotNumber} ({activeManzano.name})
                  </span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-black border ${
                      currentDetail.status === 'Disponible'
                        ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
                        : currentDetail.status === 'Reservado'
                          ? 'bg-amber-100 text-amber-900 border-amber-300'
                          : 'bg-slate-200 text-slate-800 border-slate-300'
                    }`}
                  >
                    Estado: {currentDetail.status}
                  </span>
                </div>

                {isCurrentLotLocked && (
                  <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-xl text-[11px] font-bold text-amber-900 flex items-center gap-2">
                    <Lock className="w-4 h-4 text-amber-700 shrink-0" />
                    <span>
                      Este lote tiene una operación registrada ({currentDetail.status}
                      {currentDetail.buyerName ? ` — ${currentDetail.buyerName}` : ''}). Su venta y estado se conservan intactos.
                    </span>
                  </div>
                )}

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Superficie (m²)</label>
                    <div className="flex items-center gap-1 bg-white border border-slate-300 rounded-xl px-2 py-1.5">
                      <Maximize2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <input
                        type="number"
                        step="0.1"
                        value={editArea}
                        onChange={(e) => {
                          const val = parseFloat(e.target.value) || 0;
                          setEditArea(val);
                          persistCurrentLotPatch({ area: val });
                        }}
                        className="w-full min-w-0 bg-transparent font-black text-slate-900 tabular-nums focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Frente (m)</label>
                    <div className="flex items-center gap-1 bg-white border border-slate-300 rounded-xl px-2 py-1.5">
                      <ArrowLeftRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <input
                        type="number"
                        step="0.1"
                        value={editFront}
                        onChange={(e) => {
                          const val = parseFloat(e.target.value) || 0;
                          setEditFront(val);
                          persistCurrentLotPatch({ front: val });
                        }}
                        className="w-full min-w-0 bg-transparent font-black text-slate-900 tabular-nums focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Fondo (m)</label>
                    <div className="flex items-center gap-1 bg-white border border-slate-300 rounded-xl px-2 py-1.5">
                      <ArrowUpDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <input
                        type="number"
                        step="0.1"
                        value={editDepth}
                        onChange={(e) => {
                          const val = parseFloat(e.target.value) || 0;
                          setEditDepth(val);
                          persistCurrentLotPatch({ depth: val });
                        }}
                        className="w-full min-w-0 bg-transparent font-black text-slate-900 tabular-nums focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Moneda Base</label>
                    <select
                      value={editCurrency}
                      onChange={(e) => {
                        const c = e.target.value as Currency;
                        setEditCurrency(c);
                        persistCurrentLotPatch({ currency: c });
                      }}
                      className="w-full bg-white border border-slate-300 rounded-xl px-2 py-1.5 font-black text-slate-900 cursor-pointer"
                    >
                      <option value="$us.">Dólares ($us.)</option>
                      <option value="Bs.">Bolivianos (Bs.)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block font-bold text-emerald-900 mb-1">Precio ($us.)</label>
                    <div className="flex items-center gap-1 bg-emerald-50/70 border border-emerald-300 rounded-xl px-2 py-1.5">
                      <DollarSign className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                      <input
                        type="number"
                        min="0"
                        step="10"
                        value={editPriceUsd}
                        onChange={(e) => handlePriceUsdChange(parseFloat(e.target.value) || 0)}
                        className="w-full min-w-0 bg-transparent font-black text-emerald-950 tabular-nums focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block font-bold text-amber-900 mb-1">Precio (Bs.)</label>
                    <div className="flex items-center gap-1 bg-amber-50/70 border border-amber-300 rounded-xl px-2 py-1.5">
                      <span className="text-[11px] font-black text-amber-800 shrink-0">Bs.</span>
                      <input
                        type="number"
                        min="0"
                        step="50"
                        value={editPriceBs}
                        onChange={(e) => handlePriceBsChange(parseFloat(e.target.value) || 0)}
                        className="w-full min-w-0 bg-transparent font-black text-slate-900 tabular-nums focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Latitud Lote</label>
                    <input
                      type="text"
                      value={editLotLat}
                      onChange={(e) => {
                        setEditLotLat(e.target.value);
                        const num = parseFloat(e.target.value);
                        if (!isNaN(num)) persistCurrentLotPatch({ latitude: num });
                      }}
                      className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded-xl font-mono text-[11px] font-bold text-slate-900 tabular-nums"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Longitud Lote</label>
                    <input
                      type="text"
                      value={editLotLng}
                      onChange={(e) => {
                        setEditLotLng(e.target.value);
                        const num = parseFloat(e.target.value);
                        if (!isNaN(num)) persistCurrentLotPatch({ longitude: num });
                      }}
                      className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded-xl font-mono text-[11px] font-bold text-slate-900 tabular-nums"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200">
                  {saveToast ? (
                    <span className="text-xs font-bold text-emerald-700">{saveToast}</span>
                  ) : (
                    <span className="text-[11px] text-slate-600 font-semibold tabular-nums">
                      T.C. {safeRate.toFixed(2)}: <strong>$us. {editPriceUsd.toLocaleString('es-BO')}</strong> ={' '}
                      <strong className="text-emerald-800">Bs. {editPriceBs.toLocaleString('es-BO')}</strong>
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={handleApplyBlockPrice}
                    className="px-3 py-1.5 bg-white hover:bg-emerald-50 border border-emerald-300 text-emerald-900 rounded-xl text-[11px] font-bold cursor-pointer transition-colors"
                  >
                    Aplicar precio a disponibles de {activeManzano.name}
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Footer Actions */}
          <div className="pt-3 border-t border-slate-200 flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 bg-white border border-slate-300 hover:bg-slate-50 rounded-xl font-bold text-slate-700 text-xs flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <X className="w-4 h-4" />
              <span>Cancelar</span>
            </button>

            <button
              type="submit"
              className="px-6 py-2.5 bg-[#072a1b] hover:bg-[#0d3f2b] text-white font-black rounded-xl text-xs flex items-center justify-center gap-2 shadow-sm cursor-pointer"
            >
              <Check className="w-4 h-4 text-amber-300" />
              <span>
                {isEditMode
                  ? `Guardar Cambios (${totalLotesAsignados} Lotes)`
                  : `Crear Urbanización (${totalLotesAsignados} Lotes Disponibles)`}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
