import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Globe, Map as MapIcon, Crosshair } from 'lucide-react';
import { LotStatus } from '../../types';
import { LatLngTuple } from '../../utils/urbanizationGeoLayout';

export interface MapLotItem {
  id: string;
  lotNumber: string;
  block: string;
  surface: number;
  priceLabel: string;
  status: LotStatus;
  center: LatLngTuple;
  polygon?: LatLngTuple[];
  buyerName?: string;
}

export interface MapBlockItem {
  name: string;
  center: LatLngTuple;
  polygon: LatLngTuple[];
}

interface FreeSubdivisionMapProps {
  center: LatLngTuple;
  urbanizationName: string;
  blocks?: MapBlockItem[];
  lots: MapLotItem[];
  selectedLotId?: string;
  selectedBlockName?: string;
  onSelectLot?: (lotId: string) => void;
  onMapClick?: (lat: number, lng: number) => void;
  clickHint?: string;
  heightClass?: string;
  defaultLayer?: 'satellite' | 'streets';
  zoom?: number;
}

const getStatusStyle = (status: LotStatus, isSelected: boolean) => {
  const weight = isSelected ? 3 : 1.5;
  switch (status) {
    case 'Disponible':
      return {
        color: isSelected ? '#0f172a' : '#047857',
        fillColor: '#10b981',
        fillOpacity: isSelected ? 0.65 : 0.42,
        weight,
      };
    case 'Reservado':
      return {
        color: isSelected ? '#0f172a' : '#b45309',
        fillColor: '#f59e0b',
        fillOpacity: isSelected ? 0.7 : 0.48,
        weight,
      };
    case 'En Moratoria':
      return {
        color: isSelected ? '#0f172a' : '#be123c',
        fillColor: '#f43f5e',
        fillOpacity: isSelected ? 0.7 : 0.48,
        weight,
      };
    case 'Vendido':
    default:
      return {
        color: isSelected ? '#0f172a' : '#475569',
        fillColor: '#94a3b8',
        fillOpacity: isSelected ? 0.72 : 0.55,
        weight,
      };
  }
};

export const FreeSubdivisionMap: React.FC<FreeSubdivisionMapProps> = ({
  center,
  urbanizationName,
  blocks = [],
  lots,
  selectedLotId,
  selectedBlockName,
  onSelectLot,
  onMapClick,
  clickHint,
  heightClass = 'h-[420px] sm:h-[500px]',
  defaultLayer = 'satellite',
  zoom = 17,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const labelsLayerRef = useRef<L.TileLayer | null>(null);
  const overlayGroupRef = useRef<L.LayerGroup | null>(null);
  const lastCenteredKeyRef = useRef<string>('');

  const [layerType, setLayerType] = useState<'satellite' | 'streets'>(defaultLayer);

  const onSelectLotRef = useRef(onSelectLot);
  onSelectLotRef.current = onSelectLot;
  const onMapClickRef = useRef(onMapClick);
  onMapClickRef.current = onMapClick;

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center,
      zoom,
      maxZoom: 20,
      minZoom: 4,
      zoomControl: true,
    });

    const overlayGroup = L.layerGroup().addTo(map);
    mapRef.current = map;
    overlayGroupRef.current = overlayGroup;

    map.on('click', (ev: L.LeafletMouseEvent) => {
      if (onMapClickRef.current) {
        onMapClickRef.current(
          Number(ev.latlng.lat.toFixed(6)),
          Number(ev.latlng.lng.toFixed(6))
        );
      }
    });

    return () => {
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
      labelsLayerRef.current = null;
      overlayGroupRef.current = null;
    };
  }, []);

  // Switch tile layers (100% free OSM & Esri Satellite)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
      tileLayerRef.current = null;
    }
    if (labelsLayerRef.current) {
      map.removeLayer(labelsLayerRef.current);
      labelsLayerRef.current = null;
    }

    if (layerType === 'satellite') {
      tileLayerRef.current = L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        {
          attribution: 'Imágenes Satelitales Esri',
          maxZoom: 20,
        }
      ).addTo(map);

      labelsLayerRef.current = L.tileLayer(
        'https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
        {
          maxZoom: 20,
          opacity: 0.8,
        }
      ).addTo(map);
    } else {
      tileLayerRef.current = L.tileLayer(
        'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
        {
          attribution: '&copy; OpenStreetMap',
          maxZoom: 20,
        }
      ).addTo(map);
    }
  }, [layerType]);

  // Recenter smoothly when urbanization center changes meaningfully
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const key = `${center[0].toFixed(5)}_${center[1].toFixed(5)}_${urbanizationName}`;
    if (lastCenteredKeyRef.current !== key) {
      lastCenteredKeyRef.current = key;
      map.setView(center, Math.max(map.getZoom(), zoom), { animate: true });
    }
  }, [center, urbanizationName, zoom]);

  // Draw block outlines, lot parcel polygons, and pins
  useEffect(() => {
    const group = overlayGroupRef.current;
    const map = mapRef.current;
    if (!group || !map) return;

    group.clearLayers();

    // 1. Center urbanization marker
    const centerMarker = L.circleMarker(center, {
      radius: 6,
      color: '#ffffff',
      weight: 2,
      fillColor: '#072a1b',
      fillOpacity: 1,
    });
    centerMarker.bindTooltip(
      `<div style="font-weight:800;font-size:11px;">${urbanizationName}</div><div style="font-size:10px;">${center[0].toFixed(6)}, ${center[1].toFixed(6)}</div>`,
      { direction: 'top' }
    );
    centerMarker.addTo(group);

    // 2. Block (Manzano) frames & floating block label
    blocks.forEach((blk) => {
      const isSelectedBlk = selectedBlockName && blk.name === selectedBlockName;
      L.polygon(blk.polygon, {
        color: isSelectedBlk ? '#fbbf24' : '#ffffff',
        weight: isSelectedBlk ? 2.5 : 1.5,
        dashArray: '5, 5',
        fillColor: '#0f172a',
        fillOpacity: 0.08,
        interactive: false,
      }).addTo(group);

      const blkIcon = L.divIcon({
        className: 'custom-manzano-label',
        html: `<div style="background:${isSelectedBlk ? '#072a1b' : 'rgba(15,23,42,0.86)'};color:#fff;padding:2px 7px;border-radius:6px;font-size:10px;font-weight:800;white-space:nowrap;border:1px solid rgba(255,255,255,0.45);box-shadow:0 2px 6px rgba(0,0,0,0.35);transform:translate(-50%,-50%);">${blk.name}</div>`,
        iconSize: [0, 0],
      });
      L.marker(blk.center, { icon: blkIcon, interactive: false }).addTo(group);
    });

    // 3. Individual Lot polygons + crisp interactive label pins
    lots.forEach((lot) => {
      const isSelected = lot.id === selectedLotId;
      const style = getStatusStyle(lot.status, isSelected);
      const shortNum = lot.lotNumber.replace(/^lote\s+/i, '');

      const tooltipHtml = `
        <div style="font-family:sans-serif;min-width:130px;">
          <div style="font-weight:900;font-size:12px;color:#0f172a;">${lot.lotNumber} &bull; ${lot.block}</div>
          <div style="font-size:11px;color:#334155;">${lot.surface} m² &bull; <strong>${lot.priceLabel}</strong></div>
          <div style="font-size:10px;color:#047857;font-weight:700;">Estado: ${lot.status}</div>
          ${lot.buyerName ? `<div style="font-size:10px;color:#475569;">Titular: ${lot.buyerName}</div>` : ''}
          <div style="font-size:9.5px;color:#64748b;font-family:monospace;margin-top:2px;">Lat ${lot.center[0].toFixed(6)}, Lng ${lot.center[1].toFixed(6)}</div>
        </div>
      `;

      if (lot.polygon && lot.polygon.length >= 3) {
        const poly = L.polygon(lot.polygon, style).addTo(group);
        poly.bindTooltip(tooltipHtml, { sticky: true, direction: 'top' });
        poly.on('click', (ev) => {
          L.DomEvent.stopPropagation(ev);
          onSelectLotRef.current?.(lot.id);
        });
      }

      const pinBg =
        lot.status === 'Disponible'
          ? '#059669'
          : lot.status === 'Reservado'
            ? '#d97706'
            : lot.status === 'En Moratoria'
              ? '#e11d48'
              : '#475569';

      const lotPin = L.divIcon({
        className: 'custom-lot-badge',
        html: `<div style="background:${isSelected ? '#0f172a' : pinBg};color:#fff;padding:1px 5px;border-radius:5px;font-size:10px;font-weight:900;border:${isSelected ? '2px solid #fbbf24' : '1px solid rgba(255,255,255,0.85)'};box-shadow:0 1px 4px rgba(0,0,0,0.4);transform:translate(-50%,-50%);cursor:pointer;white-space:nowrap;">L${shortNum}</div>`,
        iconSize: [0, 0],
      });

      const marker = L.marker(lot.center, { icon: lotPin }).addTo(group);
      marker.bindTooltip(tooltipHtml, { direction: 'top' });
      marker.on('click', (ev) => {
        L.DomEvent.stopPropagation(ev);
        onSelectLotRef.current?.(lot.id);
      });
    });
  }, [center, urbanizationName, blocks, lots, selectedLotId, selectedBlockName]);

  const handleRecenter = () => {
    const map = mapRef.current;
    if (!map) return;
    if (lots.length > 0) {
      const latLngs: LatLngTuple[] = lots.map((l) => l.center);
      map.fitBounds(L.latLngBounds(latLngs), { padding: [45, 45], maxZoom: 18 });
    } else {
      map.setView(center, zoom, { animate: true });
    }
  };

  return (
    <div className="relative rounded-2xl overflow-hidden border border-slate-200 bg-slate-100">
      {/* Top Floating Controls */}
      <div className="absolute top-3 right-3 z-[400] flex flex-wrap items-center gap-1.5">
        <div className="bg-white/95 backdrop-blur-xs rounded-xl p-1 border border-slate-200 shadow-md flex items-center gap-1">
          <button
            type="button"
            onClick={() => setLayerType('satellite')}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors ${
              layerType === 'satellite'
                ? 'bg-[#072a1b] text-white'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            <Globe className="w-3.5 h-3.5" />
            <span>Satélite</span>
          </button>
          <button
            type="button"
            onClick={() => setLayerType('streets')}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors ${
              layerType === 'streets'
                ? 'bg-[#072a1b] text-white'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            <MapIcon className="w-3.5 h-3.5" />
            <span>Calles</span>
          </button>
        </div>

        <button
          type="button"
          onClick={handleRecenter}
          className="px-2.5 py-1.5 bg-white/95 backdrop-blur-xs hover:bg-white text-slate-800 border border-slate-200 rounded-xl shadow-md text-[11px] font-bold flex items-center gap-1 cursor-pointer"
          title="Centrar mapa en los lotes"
        >
          <Crosshair className="w-3.5 h-3.5 text-emerald-700" />
          <span className="hidden sm:inline">Centrar</span>
        </button>
      </div>

      {/* Bottom Coordinates & Click Hint Pill */}
      <div className="absolute bottom-3 left-3 z-[400] max-w-[calc(100%-24px)] bg-white/95 backdrop-blur-xs border border-slate-200 rounded-xl px-3 py-1.5 shadow-md flex flex-wrap items-center gap-2 text-[11px]">
        <span className="font-mono font-bold text-slate-800 tabular-nums">
          Lat: {center[0].toFixed(6)} &bull; Lng: {center[1].toFixed(6)}
        </span>
        {clickHint && (
          <span className="text-emerald-800 font-bold border-l border-slate-300 pl-2">
            {clickHint}
          </span>
        )}
      </div>

      {/* Map Container with explicit non-zero CSS height */}
      <div ref={containerRef} className={`w-full ${heightClass} z-0`} />
    </div>
  );
};
