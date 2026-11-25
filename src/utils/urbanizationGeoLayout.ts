import { Lot, Urbanization } from '../types';

export type LatLngTuple = [number, number];

export interface ModeledLotGeometry {
  lotKey: string;
  lotId?: string;
  lotNumber: string;
  blockName: string;
  center: LatLngTuple;
  polygon: LatLngTuple[];
  rowIndex: number; // 0 = top row of block, 1 = bottom row of block
  colIndex: number;
  front: number;
  depth: number;
  surface: number;
}

export interface ModeledBlockGeometry {
  blockName: string;
  blockIndex: number;
  gridCol: number;
  gridRow: number;
  center: LatLngTuple;
  polygon: LatLngTuple[];
  colsPerRow: number;
  rowsCount: number;
  lots: ModeledLotGeometry[];
}

export interface ModeledSubdivisionLayout {
  center: LatLngTuple;
  blocks: ModeledBlockGeometry[];
  allBounds: [LatLngTuple, LatLngTuple];
}

// Meters to degrees conversion helpers at a reference latitude (Cochabamba / Bolivia ~ -17.4 deg)
export const metersToLatDeg = (meters: number): number => meters / 111320;

export const metersToLngDeg = (meters: number, refLat: number): number => {
  const cosLat = Math.max(0.2, Math.cos((refLat * Math.PI) / 180));
  return meters / (111320 * cosLat);
};

export interface BlockLayoutInput {
  name: string;
  centerLat?: number;
  centerLng?: number;
  lots: Array<{
    id?: string;
    key?: string;
    lotNumber: string;
    front?: number;
    depth?: number;
    surface?: number;
    latitude?: number;
    longitude?: number;
  }>;
}

/**
 * Generates a clean horizontal architectural & georeferenced subdivision layout
 * centered at (baseLat, baseLng) with ordered blocks separated by avenues/streets.
 */
export function buildHorizontalSubdivisionLayout(
  baseLat: number,
  baseLng: number,
  blocks: BlockLayoutInput[],
  options?: {
    columnsCount?: number;
    streetWidthMeters?: number;
    avenueWidthMeters?: number;
  }
): ModeledSubdivisionLayout {
  const safeLat = Number.isFinite(baseLat) ? baseLat : -17.3935;
  const safeLng = Number.isFinite(baseLng) ? baseLng : -66.157;

  const streetW = Math.max(8, options?.streetWidthMeters ?? 14);
  const avenueW = Math.max(12, options?.avenueWidthMeters ?? 18);
  const blockCount = Math.max(1, blocks.length);
  const columnsCount =
    options?.columnsCount && options.columnsCount > 0
      ? options.columnsCount
      : blockCount <= 2
        ? blockCount
        : blockCount <= 6
          ? 3
          : 4;

  // Estimate maximum block dimensions for clean horizontal alignment
  const computedBlocksMeta = blocks.map((blk) => {
    const lotCount = Math.max(1, blk.lots.length);
    const rowsCount = lotCount > 4 ? 2 : 1;
    const colsPerRow = Math.ceil(lotCount / rowsCount);
    const avgFront =
      blk.lots.reduce((sum, l) => sum + (l.front && l.front > 0 ? l.front : 10), 0) /
      lotCount;
    const avgDepth =
      blk.lots.reduce((sum, l) => sum + (l.depth && l.depth > 0 ? l.depth : 25), 0) /
      lotCount;
    const widthM = colsPerRow * avgFront;
    const heightM = rowsCount * avgDepth;
    return { blk, rowsCount, colsPerRow, avgFront, avgDepth, widthM, heightM };
  });

  const maxBlockWidthM = Math.max(40, ...computedBlocksMeta.map((b) => b.widthM));
  const maxBlockHeightM = Math.max(30, ...computedBlocksMeta.map((b) => b.heightM));

  const gridRowsTotal = Math.ceil(blocks.length / columnsCount);
  const totalSpanWidthM =
    columnsCount * maxBlockWidthM + Math.max(0, columnsCount - 1) * streetW;
  const totalSpanHeightM =
    gridRowsTotal * maxBlockHeightM + Math.max(0, gridRowsTotal - 1) * avenueW;

  const modeledBlocks: ModeledBlockGeometry[] = [];
  let minLat = safeLat;
  let maxLat = safeLat;
  let minLng = safeLng;
  let maxLng = safeLng;
  let hasPoints = false;

  const expandBounds = (lat: number, lng: number) => {
    if (!hasPoints) {
      minLat = lat;
      maxLat = lat;
      minLng = lng;
      maxLng = lng;
      hasPoints = true;
    } else {
      minLat = Math.min(minLat, lat);
      maxLat = Math.max(maxLat, lat);
      minLng = Math.min(minLng, lng);
      maxLng = Math.max(maxLng, lng);
    }
  };

  computedBlocksMeta.forEach((meta, bIdx) => {
    const gridCol = bIdx % columnsCount;
    const gridRow = Math.floor(bIdx / columnsCount);

    // Offset in meters from subdivision center (North = +Y, East = +X)
    const defaultOriginXM =
      -totalSpanWidthM / 2 + gridCol * (maxBlockWidthM + streetW) + meta.widthM / 2;
    const defaultOriginYM =
      totalSpanHeightM / 2 - gridRow * (maxBlockHeightM + avenueW) - meta.heightM / 2;

    const blockCenterLat =
      meta.blk.centerLat !== undefined && Number.isFinite(meta.blk.centerLat)
        ? meta.blk.centerLat
        : safeLat + metersToLatDeg(defaultOriginYM);
    const blockCenterLng =
      meta.blk.centerLng !== undefined && Number.isFinite(meta.blk.centerLng)
        ? meta.blk.centerLng
        : safeLng + metersToLngDeg(defaultOriginXM, safeLat);

    const halfBW = metersToLngDeg(meta.widthM / 2, blockCenterLat);
    const halfBH = metersToLatDeg(meta.heightM / 2);

    const blockPoly: LatLngTuple[] = [
      [blockCenterLat + halfBH, blockCenterLng - halfBW],
      [blockCenterLat + halfBH, blockCenterLng + halfBW],
      [blockCenterLat - halfBH, blockCenterLng + halfBW],
      [blockCenterLat - halfBH, blockCenterLng - halfBW],
    ];
    blockPoly.forEach(([la, ln]) => expandBounds(la, ln));

    const lotGeos: ModeledLotGeometry[] = meta.blk.lots.map((l, lIdx) => {
      const f = l.front && l.front > 0 ? l.front : meta.avgFront;
      const d = l.depth && l.depth > 0 ? l.depth : meta.avgDepth;
      const surf = l.surface && l.surface > 0 ? l.surface : Math.round(f * d);

      const rowIndex = meta.rowsCount === 2 ? (lIdx < meta.colsPerRow ? 0 : 1) : 0;
      const colIndex = rowIndex === 0 ? lIdx : lIdx - meta.colsPerRow;

      // Local offset relative to block center
      const localXM = -meta.widthM / 2 + (colIndex + 0.5) * meta.avgFront;
      const localYM =
        meta.rowsCount === 2
          ? rowIndex === 0
            ? meta.avgDepth / 2
            : -meta.avgDepth / 2
          : 0;

      const calcLat = blockCenterLat + metersToLatDeg(localYM);
      const calcLng = blockCenterLng + metersToLngDeg(localXM, blockCenterLat);

      // Use explicit lot coordinates only when they differ reasonably from dummy fallback
      const useCustom =
        l.latitude !== undefined &&
        l.longitude !== undefined &&
        Number.isFinite(l.latitude) &&
        Number.isFinite(l.longitude);

      const lotCenterLat = useCustom ? (l.latitude as number) : calcLat;
      const lotCenterLng = useCustom ? (l.longitude as number) : calcLng;

      const halfLF = metersToLngDeg((f * 0.94) / 2, lotCenterLat);
      const halfLD = metersToLatDeg((d * 0.94) / 2);

      const lotPoly: LatLngTuple[] = [
        [lotCenterLat + halfLD, lotCenterLng - halfLF],
        [lotCenterLat + halfLD, lotCenterLng + halfLF],
        [lotCenterLat - halfLD, lotCenterLng + halfLF],
        [lotCenterLat - halfLD, lotCenterLng - halfLF],
      ];
      lotPoly.forEach(([la, ln]) => expandBounds(la, ln));

      return {
        lotKey: l.key || l.id || `${meta.blk.name}::${l.lotNumber}`,
        lotId: l.id,
        lotNumber: l.lotNumber,
        blockName: meta.blk.name,
        center: [Number(lotCenterLat.toFixed(6)), Number(lotCenterLng.toFixed(6))],
        polygon: lotPoly,
        rowIndex,
        colIndex,
        front: f,
        depth: d,
        surface: surf,
      };
    });

    modeledBlocks.push({
      blockName: meta.blk.name,
      blockIndex: bIdx,
      gridCol,
      gridRow,
      center: [Number(blockCenterLat.toFixed(6)), Number(blockCenterLng.toFixed(6))],
      polygon: blockPoly,
      colsPerRow: meta.colsPerRow,
      rowsCount: meta.rowsCount,
      lots: lotGeos,
    });
  });

  if (!hasPoints) {
    expandBounds(safeLat - 0.001, safeLng - 0.001);
    expandBounds(safeLat + 0.001, safeLng + 0.001);
  }

  return {
    center: [safeLat, safeLng],
    blocks: modeledBlocks,
    allBounds: [
      [minLat, minLng],
      [maxLat, maxLng],
    ],
  };
}

/**
 * Helper to generate modeled coordinates for existing Lots of an Urbanization.
 */
export function buildLayoutFromUrbanizationLots(
  urbanization: Urbanization,
  lots: Lot[]
): ModeledSubdivisionLayout {
  const baseLat = urbanization.latitude ?? -17.3935;
  const baseLng = urbanization.longitude ?? -66.157;
  const naturalSort = (a: string, b: string) =>
    a.localeCompare(b, 'es', { numeric: true, sensitivity: 'base' });

  const grouped: Record<string, Lot[]> = {};
  lots.forEach((l) => {
    const blk = (l.block || 'Manzano 1').trim();
    if (!grouped[blk]) grouped[blk] = [];
    grouped[blk].push(l);
  });

  const blockInputs: BlockLayoutInput[] = Object.entries(grouped)
    .sort(([a], [b]) => naturalSort(a, b))
    .map(([blockName, bLots]) => {
      const sorted = [...bLots].sort((a, b) => naturalSort(a.lotNumber, b.lotNumber));
      return {
        name: blockName,
        lots: sorted.map((l) => ({
          id: l.id,
          key: l.id,
          lotNumber: l.lotNumber,
          front: l.front,
          depth: l.depth,
          surface: l.surface,
          latitude: l.latitude,
          longitude: l.longitude,
        })),
      };
    });

  return buildHorizontalSubdivisionLayout(baseLat, baseLng, blockInputs);
}
