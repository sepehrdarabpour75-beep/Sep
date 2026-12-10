/**
 * Single Source of Truth — Architectural 2D Floor Plan Geometry (Metric: cm)
 * Coordinate System: Architectural Cartesian (X right, Y up)
 * Origin (0, 0): Bottom-left outer corner of bounding envelope (Grid 1 outer face / Grid E outer face)
 * Upper Envelope: X = [0, 511] (interior clear width = 471 cm), Y = [0, 1082] (overall length = 1082 cm)
 * Lower Wing (Bedroom 2): X = [186, 511] (interior clear width = 285 cm), Y = [0, 457] (clear = 437 cm)
 * Balcony removed per client revision.
 */

export type LabelLanguage = 'fa' | 'en' | 'bilingual';

export type LayerKey =
  | 'walls'
  | 'columns'
  | 'grids'
  | 'doors'
  | 'windows'
  | 'furniture'
  | 'sanitary'
  | 'hatches'
  | 'dimensions'
  | 'annotations';

export interface RectCm {
  id: string;
  label: string;
  x: number; // left edge (cm)
  y: number; // bottom edge (cm)
  w: number; // width (cm)
  h: number; // height (cm)
  category: 'exterior-wall' | 'interior-wall' | 'column';
  revitType: string;
}

export interface GridLineCm {
  id: string;
  label: string;
  axis: 'vertical' | 'horizontal';
  pos: number; // X for vertical, Y for horizontal (cm)
  start: number;
  end: number;
  bubblePos: number;
}

export interface DoorCm {
  id: string;
  tag: string;
  name: string;
  nameFa: string;
  hingeX: number;
  hingeY: number;
  width: number; // leaf length in cm
  closedAngleDeg: number; // 0 = +X, 90 = +Y, 180 = -X, 270 = -Y
  openAngleDeg: number;
  sweepCCW: boolean; // counter-clockwise in Y-up Cartesian
  wallThickness: number;
  tagX: number;
  tagY: number;
  revitFamily: string;
  notes: string;
}

export interface WindowCm {
  id: string;
  tag: string;
  name: string;
  x: number; // start X (cm)
  y: number; // bottom Y of wall (cm)
  w: number; // width (cm)
  h: number; // wall thickness (cm)
  tagX: number;
  tagY: number;
  sillHeightCm: number;
  windowHeightCm: number;
  revitFamily: string;
}

export interface RoomSpec {
  id: string;
  code: string;
  nameFa: string;
  nameEn: string;
  areaLabel?: string;
  areaSqm: number;
  finish: 'wood' | 'tile' | 'exterior' | 'closet';
  labelX: number;
  labelY: number;
  bounds: { x: number; y: number; w: number; h: number };
  dimensionsText: string;
}

export interface DimensionSpec {
  id: string;
  orientation: 'horizontal' | 'vertical';
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  offset: number; // perpendicular offset for dim line (+ right/up, - left/down)
  displayValue: string;
  measuredCm: number;
  isInterior?: boolean;
}

export const PLAN_CONSTANTS = {
  outerWidth: 511,
  innerWidthUpper: 471,
  outerLength: 1082,
  extWall: 20,
  intWall: 10,
  bed2InnerWidth: 285,
  bed2OuterLeft: 186,
  bed2InnerLeft: 206,
  rightInnerFace: 491,
  leftInnerFace: 20,
  scaleRatio: 50,
} as const;

export const ARCHITECTURAL_SCALES = [20, 25, 50, 75, 100, 200] as const;

export function toPersianDigits(value: number | string): string {
  const persianDigits = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
  return String(value).replace(/\d/g, (d) => persianDigits[Number(d)]);
}

export function formatScaleLabel(scaleRatio: number, lang: LabelLanguage): string {
  const safeScale = Math.max(1, Math.round(scaleRatio));
  return lang === 'en'
    ? `Scale 1:${safeScale}`
    : `مقیاس ۱:${toPersianDigits(safeScale)}`;
}

export const LAYER_DEFINITIONS: {
  key: LayerKey;
  name: string;
  revitCategory: string;
  lineWeightMm: string;
  swatch: string;
}[] = [
  {
    key: 'walls',
    name: 'Exterior & Interior Walls',
    revitCategory: 'Filled Region + Detail Lines',
    lineWeightMm: '0.50 mm',
    swatch: '#444444',
  },
  {
    key: 'columns',
    name: 'Structural Columns',
    revitCategory: 'Filled Region (Solid Black)',
    lineWeightMm: '0.60 mm',
    swatch: '#000000',
  },
  {
    key: 'grids',
    name: 'Structural Grid Lines',
    revitCategory: 'Detail Lines (Centerline)',
    lineWeightMm: '0.13 mm',
    swatch: '#94A3B8',
  },
  {
    key: 'doors',
    name: 'Doors & Swing Arcs',
    revitCategory: 'Detail Lines + Arcs + Tags',
    lineWeightMm: '0.25 mm',
    swatch: '#1E293B',
  },
  {
    key: 'windows',
    name: 'Windows & Glazing',
    revitCategory: 'Detail Lines + Tags',
    lineWeightMm: '0.25 mm',
    swatch: '#334155',
  },
  {
    key: 'furniture',
    name: 'Furniture & Built-ins',
    revitCategory: 'Detail Components / Lines',
    lineWeightMm: '0.18 mm',
    swatch: '#64748B',
  },
  {
    key: 'sanitary',
    name: 'Bathroom & WC Fixtures',
    revitCategory: 'Detail Components (Plumbing)',
    lineWeightMm: '0.18 mm',
    swatch: '#475569',
  },
  {
    key: 'hatches',
    name: 'Floor Patterns (Wood & Tile)',
    revitCategory: 'Filled Regions (Drafting)',
    lineWeightMm: '0.10 mm',
    swatch: '#CBD5E1',
  },
  {
    key: 'dimensions',
    name: 'Metric Dimensions (cm)',
    revitCategory: 'Aligned Dimensions (2D)',
    lineWeightMm: '0.15 mm',
    swatch: '#0F172A',
  },
  {
    key: 'annotations',
    name: 'Room Labels & Title Block',
    revitCategory: 'Text Notes + Scale + North',
    lineWeightMm: '0.25 mm',
    swatch: '#0F52BA',
  },
];

// ============================================================================
// 1. STRUCTURAL GRIDS (1, 2, 3 & A, B, C, D, E)
// ============================================================================
export const GRIDS: GridLineCm[] = [
  // Vertical grids (top bubbles)
  { id: 'G1', label: '1', axis: 'vertical', pos: 10, start: 1082, end: 1138, bubblePos: 1158 },
  { id: 'G2', label: '2', axis: 'vertical', pos: 255.5, start: 1082, end: 1138, bubblePos: 1158 },
  { id: 'G3', label: '3', axis: 'vertical', pos: 501, start: 1082, end: 1138, bubblePos: 1158 },
  // Horizontal grids (left bubbles)
  { id: 'GA', label: 'A', axis: 'horizontal', pos: 1072, start: -38, end: 0, bubblePos: -58 },
  { id: 'GB', label: 'B', axis: 'horizontal', pos: 775, start: -38, end: 0, bubblePos: -58 },
  { id: 'GC', label: 'C', axis: 'horizontal', pos: 457, start: -38, end: 0, bubblePos: -58 },
  { id: 'GD', label: 'D', axis: 'horizontal', pos: 365, start: -38, end: 0, bubblePos: -58 },
  { id: 'GE', label: 'E', axis: 'horizontal', pos: 10, start: -38, end: 186, bubblePos: -58 },
];

// ============================================================================
// 2. STRUCTURAL COLUMNS (9 Flush 20×32 cm Cut Columns Aligned with 20 cm Walls)
// ============================================================================
export const COLUMNS: RectCm[] = [
  { id: 'COL-A1', label: 'Column A1 (20×32 cm)', x: 0, y: 1050, w: 20, h: 32, category: 'column', revitType: '2D Column Cut - 200×320mm' },
  { id: 'COL-A2', label: 'Column A2 (32×20 cm)', x: 239.5, y: 1062, w: 32, h: 20, category: 'column', revitType: '2D Column Cut - 320×200mm' },
  { id: 'COL-A3', label: 'Column A3 (20×32 cm)', x: 491, y: 1050, w: 20, h: 32, category: 'column', revitType: '2D Column Cut - 200×320mm' },
  { id: 'COL-B1', label: 'Column B1 (20×32 cm)', x: 0, y: 759, w: 20, h: 32, category: 'column', revitType: '2D Column Cut - 200×320mm' },
  { id: 'COL-WC3', label: 'Column Right-WC (20×32 cm)', x: 491, y: 720, w: 20, h: 32, category: 'column', revitType: '2D Column Cut - 200×320mm' },
  { id: 'COL-D1', label: 'Column D1 (20×32 cm)', x: 0, y: 355, w: 20, h: 32, category: 'column', revitType: '2D Column Cut - 200×320mm' },
  { id: 'COL-D3', label: 'Column D3 (20×32 cm)', x: 491, y: 355, w: 20, h: 32, category: 'column', revitType: '2D Column Cut - 200×320mm' },
  { id: 'COL-E2', label: 'Column E-Left (20×32 cm)', x: 186, y: 0, w: 20, h: 32, category: 'column', revitType: '2D Column Cut - 200×320mm' },
  { id: 'COL-E3', label: 'Column E3 (20×32 cm)', x: 491, y: 0, w: 20, h: 32, category: 'column', revitType: '2D Column Cut - 200×320mm' },
];

// ============================================================================
// 3. WALL SEGMENTS (Uniform Exterior = 20 cm, Uniform Interior = 10 cm)
// ============================================================================
export const WALLS: RectCm[] = [
  // --- North Exterior Wall (Y = 1062..1082, 20 cm) broken for W1-L & W1-R ---
  { id: 'W-TOP-1', label: 'North Wall (Left)', x: 0, y: 1062, w: 70, h: 20, category: 'exterior-wall', revitType: '2D Exterior Wall - 200mm' },
  { id: 'W-TOP-2', label: 'North Wall (Center)', x: 200, y: 1062, w: 111, h: 20, category: 'exterior-wall', revitType: '2D Exterior Wall - 200mm' },
  { id: 'W-TOP-4', label: 'North Wall (Right)', x: 441, y: 1062, w: 70, h: 20, category: 'exterior-wall', revitType: '2D Exterior Wall - 200mm' },

  // --- West Exterior Wall (X = 0..20, 20 cm) continuous from Grid D to Grid A ---
  { id: 'W-LEFT-FULL', label: 'West Exterior Wall', x: 0, y: 355, w: 20, h: 727, category: 'exterior-wall', revitType: '2D Exterior Wall - 200mm' },

  // --- East Exterior Wall (X = 491..511, 20 cm) continuous full length ---
  { id: 'W-RIGHT-FULL', label: 'East Exterior Wall', x: 491, y: 0, w: 20, h: 1082, category: 'exterior-wall', revitType: '2D Exterior Wall - 200mm' },

  // --- Entrance Exterior Wall (Y = 355..375, 20 cm) broken for D4 (X=80..155) ---
  { id: 'W-ENT-L', label: 'Entry Wall (Under Shaft)', x: 0, y: 355, w: 80, h: 20, category: 'exterior-wall', revitType: '2D Exterior Wall - 200mm' },
  { id: 'W-ENT-R', label: 'Entry Wall (Right of D4)', x: 155, y: 355, w: 51, h: 20, category: 'exterior-wall', revitType: '2D Exterior Wall - 200mm' },

  // --- Bedroom 2 West Exterior Wall (X = 186..206, 20 cm -> 285 cm clear interior) ---
  { id: 'W-BED2-L', label: 'Bedroom 2 West Exterior Wall', x: 186, y: 0, w: 20, h: 467, category: 'exterior-wall', revitType: '2D Exterior Wall - 200mm' },

  // --- South Exterior Wall (Y = 0..20, 20 cm) continuous (bottom window removed) ---
  { id: 'W-BOT-FULL', label: 'South Exterior Wall', x: 186, y: 0, w: 325, h: 20, category: 'exterior-wall', revitType: '2D Exterior Wall - 200mm' },

  // --- Interior Partitions (ALL strictly uniform 10 cm thickness) ---
  { id: 'P-BED1-L', label: 'Partition Bed 1 / Living', x: 20, y: 770, w: 234, h: 10, category: 'interior-wall', revitType: '2D Interior Partition - 100mm' },
  { id: 'P-BED1-R', label: 'Partition Bed 1 Jamb Right', x: 334, y: 770, w: 10, h: 10, category: 'interior-wall', revitType: '2D Interior Partition - 100mm' },
  { id: 'P-BATH-V', label: 'Partition Corridor / Wet Core', x: 344, y: 457, w: 10, h: 350, category: 'interior-wall', revitType: '2D Interior Partition - 100mm' },
  { id: 'P-BATH-TL', label: 'Partition WC Top Left Jamb', x: 354, y: 797, w: 10, h: 10, category: 'interior-wall', revitType: '2D Interior Partition - 100mm' },
  { id: 'P-BATH-TR', label: 'Partition WC Top Right', x: 434, y: 797, w: 57, h: 10, category: 'interior-wall', revitType: '2D Interior Partition - 100mm' },
  { id: 'P-CLST-T', label: 'Partition Shower / Built-in Closet', x: 354, y: 522, w: 137, h: 10, category: 'interior-wall', revitType: '2D Interior Partition - 100mm' },
  { id: 'P-BED2-TR', label: 'Partition Bed 2 Entry Return', x: 291, y: 457, w: 53, h: 10, category: 'interior-wall', revitType: '2D Interior Partition - 100mm' },
  { id: 'P-SHFT-T', label: 'Shaft Top Partition', x: 20, y: 447, w: 60, h: 10, category: 'interior-wall', revitType: '2D Shaft Wall - 100mm' },
  { id: 'P-SHFT-R', label: 'Shaft Right Partition', x: 70, y: 375, w: 10, h: 72, category: 'interior-wall', revitType: '2D Shaft Wall - 100mm' },
];

export const WALLS_NO_COLUMNS: RectCm[] = WALLS;

export interface LineSegmentCm {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

/**
 * Extracts clean joined 2D boundary line segments from touching/overlapping wall
 * rectangles, eliminating internal seam lines at every L-corner and T-junction.
 */
export function extractCleanWallBoundaryLines(rects: RectCm[]): LineSegmentCm[] {
  const EPS = 0.05;
  const isInsideAny = (px: number, py: number) =>
    rects.some((r) => px > r.x + EPS && px < r.x + r.w - EPS && py > r.y + EPS && py < r.y + r.h - EPS);

  const horizMap = new Map<string, Array<[number, number]>>();
  const vertMap = new Map<string, Array<[number, number]>>();

  const addSeg = (map: Map<string, Array<[number, number]>>, key: string, a: number, b: number) => {
    if (b - a < 0.1) return;
    const arr = map.get(key) ?? [];
    arr.push([a, b]);
    map.set(key, arr);
  };

  for (const r of rects) {
    // Bottom edge (outward = -Y) & Top edge (outward = +Y)
    const hEdges: Array<{ y: number; out: number }> = [
      { y: r.y, out: -1 },
      { y: r.y + r.h, out: 1 },
    ];
    for (const edge of hEdges) {
      const xs = new Set<number>([r.x, r.x + r.w]);
      for (const o of rects) {
        if (o.y <= edge.y + EPS && o.y + o.h >= edge.y - EPS) {
          if (o.x > r.x && o.x < r.x + r.w) xs.add(o.x);
          if (o.x + o.w > r.x && o.x + o.w < r.x + r.w) xs.add(o.x + o.w);
        }
      }
      const sorted = Array.from(xs).sort((a, b) => a - b);
      for (let i = 0; i < sorted.length - 1; i++) {
        const midX = (sorted[i] + sorted[i + 1]) / 2;
        if (!isInsideAny(midX, edge.y + edge.out * 0.2)) {
          addSeg(horizMap, edge.y.toFixed(2), sorted[i], sorted[i + 1]);
        }
      }
    }

    // Left edge (outward = -X) & Right edge (outward = +X)
    const vEdges: Array<{ x: number; out: number }> = [
      { x: r.x, out: -1 },
      { x: r.x + r.w, out: 1 },
    ];
    for (const edge of vEdges) {
      const ys = new Set<number>([r.y, r.y + r.h]);
      for (const o of rects) {
        if (o.x <= edge.x + EPS && o.x + o.w >= edge.x - EPS) {
          if (o.y > r.y && o.y < r.y + r.h) ys.add(o.y);
          if (o.y + o.h > r.y && o.y + o.h < r.y + r.h) ys.add(o.y + o.h);
        }
      }
      const sorted = Array.from(ys).sort((a, b) => a - b);
      for (let i = 0; i < sorted.length - 1; i++) {
        const midY = (sorted[i] + sorted[i + 1]) / 2;
        if (!isInsideAny(edge.x + edge.out * 0.2, midY)) {
          addSeg(vertMap, edge.x.toFixed(2), sorted[i], sorted[i + 1]);
        }
      }
    }
  }

  const mergeIntervals = (intervals: Array<[number, number]>): Array<[number, number]> => {
    const sorted = [...intervals].sort((a, b) => a[0] - b[0]);
    const merged: Array<[number, number]> = [];
    for (const [s, e] of sorted) {
      if (merged.length === 0 || s > merged[merged.length - 1][1] + 0.05) {
        merged.push([s, e]);
      } else {
        merged[merged.length - 1][1] = Math.max(merged[merged.length - 1][1], e);
      }
    }
    return merged;
  };

  const result: LineSegmentCm[] = [];
  for (const [yKey, intervals] of horizMap.entries()) {
    const y = parseFloat(yKey);
    for (const [x1, x2] of mergeIntervals(intervals)) {
      result.push({ x1, y1: y, x2, y2: y });
    }
  }
  for (const [xKey, intervals] of vertMap.entries()) {
    const x = parseFloat(xKey);
    for (const [y1, y2] of mergeIntervals(intervals)) {
      result.push({ x1: x, y1, x2: x, y2 });
    }
  }
  return result;
}

// ============================================================================
// 4. WINDOWS (W1 Left & W1 Right — South Bedroom 2 window removed)
// ============================================================================
export const WINDOWS: WindowCm[] = [
  {
    id: 'WIN-W1-L',
    tag: 'W1',
    name: 'North Bedroom 1 Window (West)',
    x: 70,
    y: 1062,
    w: 130,
    h: 20,
    tagX: 135,
    tagY: 1040,
    sillHeightCm: 90,
    windowHeightCm: 150,
    revitFamily: '2D Window Detail - 1300×200mm Double Glazed',
  },
  {
    id: 'WIN-W1-R',
    tag: 'W1',
    name: 'North Bedroom 1 Window (East)',
    x: 311,
    y: 1062,
    w: 130,
    h: 20,
    tagX: 376,
    tagY: 1040,
    sillHeightCm: 90,
    windowHeightCm: 150,
    revitFamily: '2D Window Detail - 1300×200mm Double Glazed',
  },
];

// ============================================================================
// 5. DOORS (D1, D2, D3, D4 with Zero-Gap Jambs & Zero-Overlap Swings)
// ============================================================================
export const DOORS: DoorCm[] = [
  {
    id: 'DOOR-D1',
    tag: 'D1',
    name: 'Bedroom 1 Door',
    nameFa: 'درب خواب ۱',
    hingeX: 334,
    hingeY: 775,
    width: 80,
    closedAngleDeg: 180, // closed stretches left to X=254
    openAngleDeg: 90, // open swings UP into Bedroom 1
    sweepCCW: false, // 180 -> 90 is clockwise
    wallThickness: 10,
    tagX: 294,
    tagY: 805,
    revitFamily: '2D Single Swing Door - 800mm (Inward Right-Hinged)',
    notes: 'Opens inward into Bedroom 1, hinged on corridor spine side',
  },
  {
    id: 'DOOR-D2',
    tag: 'D2',
    name: 'Bathroom / WC Door',
    nameFa: 'درب سرویس بهداشتی',
    hingeX: 364,
    hingeY: 802,
    width: 70,
    closedAngleDeg: 0, // closed stretches right to X=434
    openAngleDeg: 270, // open swings DOWN into WC
    sweepCCW: false, // 0 -> 270 is clockwise
    wallThickness: 10,
    tagX: 394,
    tagY: 774,
    revitFamily: '2D Single Swing Door - 700mm (Inward Left-Hinged)',
    notes: 'Moisture-resistant door opening inward into WC wet zone',
  },
  {
    id: 'DOOR-D3',
    tag: 'D3',
    name: 'Bedroom 2 Door',
    nameFa: 'درب خواب ۲',
    hingeX: 206,
    hingeY: 462,
    width: 85,
    closedAngleDeg: 0, // closed stretches right to X=291 (flush with P-BED2-TR)
    openAngleDeg: 270, // open swings DOWN into Bedroom 2
    sweepCCW: false, // 0 -> 270 is clockwise
    wallThickness: 10,
    tagX: 245,
    tagY: 428,
    revitFamily: '2D Single Swing Door - 850mm (Inward Left-Hinged)',
    notes: 'Opens inward into Bedroom 2, hinged flush on West wall',
  },
  {
    id: 'DOOR-D4',
    tag: 'D4',
    name: 'Main Entrance Door',
    nameFa: 'درب ورودی اصلی',
    hingeX: 80,
    hingeY: 365,
    width: 75,
    closedAngleDeg: 0, // closed stretches right to X=155 (clears shoe cabinet at 161..186)
    openAngleDeg: 90, // open swings UP into Entrance Foyer
    sweepCCW: true, // 0 -> 90 is counter-clockwise
    wallThickness: 20,
    tagX: 114,
    tagY: 394,
    revitFamily: '2D Entry Security Door - 750mm (Inward Left-Hinged)',
    notes: 'Primary entry from Pre-entrance into foyer, clears coat cabinet',
  },
];

// ============================================================================
// 6. ROOMS & ARCHITECTURAL ZONES (Balcony removed)
// ============================================================================
export const ROOMS: RoomSpec[] = [
  {
    id: 'ROOM-BED1',
    code: 'R-01',
    nameFa: 'خواب ۱',
    nameEn: 'Bedroom 1',
    areaLabel: 'A = 12.9 m²',
    areaSqm: 12.9,
    finish: 'wood',
    labelX: 318,
    labelY: 965,
    bounds: { x: 20, y: 780, w: 471, h: 282 },
    dimensionsText: '471 × 282 cm (255 over WC)',
  },
  {
    id: 'ROOM-LIVING',
    code: 'R-02',
    nameFa: 'نشیمن',
    nameEn: 'Living Room',
    areaSqm: 11.0,
    finish: 'wood',
    labelX: 185,
    labelY: 575,
    bounds: { x: 20, y: 457, w: 324, h: 313 },
    dimensionsText: '324 × 313 cm (+ Foyer)',
  },
  {
    id: 'ROOM-WC',
    code: 'R-03',
    nameFa: 'سرویس\nWC',
    nameEn: 'Restroom / WC',
    areaSqm: 2.4,
    finish: 'tile',
    labelX: 398,
    labelY: 696,
    bounds: { x: 354, y: 625, w: 137, h: 172 },
    dimensionsText: '137 × 172 cm',
  },
  {
    id: 'ROOM-BATH',
    code: 'R-04',
    nameFa: 'حمام',
    nameEn: 'Shower / Bath',
    areaSqm: 1.3,
    finish: 'tile',
    labelX: 414,
    labelY: 578,
    bounds: { x: 354, y: 532, w: 137, h: 93 },
    dimensionsText: '137 × 93 cm',
  },
  {
    id: 'ROOM-CLOSET',
    code: 'R-05',
    nameFa: 'کمد دیواری',
    nameEn: 'Built-in Closet',
    areaSqm: 0.9,
    finish: 'closet',
    labelX: 422,
    labelY: 490,
    bounds: { x: 354, y: 457, w: 137, h: 65 },
    dimensionsText: '137 × 65 cm (75 mod)',
  },
  {
    id: 'ROOM-ENTRY',
    code: 'R-06',
    nameFa: 'پیش‌ورودی',
    nameEn: 'Pre-Entrance',
    areaSqm: 6.6,
    finish: 'exterior',
    labelX: 98,
    labelY: 305,
    bounds: { x: 0, y: 0, w: 186, h: 355 },
    dimensionsText: '186 × 355 cm',
  },
  {
    id: 'ROOM-BED2',
    code: 'R-07',
    nameFa: 'خواب ۲',
    nameEn: 'Bedroom 2',
    areaLabel: 'A = 12.5 m²',
    areaSqm: 12.5,
    finish: 'wood',
    labelX: 348.5,
    labelY: 315,
    bounds: { x: 206, y: 20, w: 285, h: 437 },
    dimensionsText: '285 × 457 cm (437 clear)',
  },
];

// ============================================================================
// 7. ARCHITECTURAL DIMENSIONS (Exact Geometric Span === Displayed Metric Value)
// ============================================================================
export const DIMENSIONS: DimensionSpec[] = [
  // Top Clear Width (20 to 491 = 471 cm)
  {
    id: 'DIM-TOP-471',
    orientation: 'horizontal',
    x1: 20,
    y1: 1082,
    x2: 491,
    y2: 1082,
    offset: 34,
    displayValue: '471 cm',
    measuredCm: 471,
  },
  // Bedroom 1 Interior Clear Width (471 cm)
  {
    id: 'DIM-BED1-471',
    orientation: 'horizontal',
    x1: 20,
    y1: 874,
    x2: 491,
    y2: 874,
    offset: 0,
    displayValue: '471',
    measuredCm: 471,
    isInterior: true,
  },
  // Right Chain Segment 1 (285)
  {
    id: 'DIM-R-285',
    orientation: 'vertical',
    x1: 511,
    y1: 797,
    x2: 511,
    y2: 1082,
    offset: 56,
    displayValue: '285',
    measuredCm: 285,
  },
  // Right Chain Segment 2 (265 - Bathroom/WC clear vertical)
  {
    id: 'DIM-R-265',
    orientation: 'vertical',
    x1: 511,
    y1: 532,
    x2: 511,
    y2: 797,
    offset: 56,
    displayValue: '265',
    measuredCm: 265,
  },
  // Right Chain Segment 3 (75 - Closet module)
  {
    id: 'DIM-R-75',
    orientation: 'vertical',
    x1: 511,
    y1: 457,
    x2: 511,
    y2: 532,
    offset: 56,
    displayValue: '75',
    measuredCm: 75,
  },
  // Right Chain Segment 4 (457 - Lower Bedroom)
  {
    id: 'DIM-R-457',
    orientation: 'vertical',
    x1: 511,
    y1: 0,
    x2: 511,
    y2: 457,
    offset: 56,
    displayValue: '457',
    measuredCm: 457,
  },
  // Right Overall Length (1082)
  {
    id: 'DIM-R-1082',
    orientation: 'vertical',
    x1: 511,
    y1: 0,
    x2: 511,
    y2: 1082,
    offset: 112,
    displayValue: '1082',
    measuredCm: 1082,
  },
  // Bedroom 2 Vertical Length (0 to 457 = 457 cm)
  {
    id: 'DIM-BED2-457',
    orientation: 'vertical',
    x1: 452,
    y1: 0,
    x2: 452,
    y2: 457,
    offset: 0,
    displayValue: '457',
    measuredCm: 457,
    isInterior: true,
  },
  // Bedroom 2 Interior Clear Width (491 - 206 = 285 cm)
  {
    id: 'DIM-BED2-285',
    orientation: 'horizontal',
    x1: 206,
    y1: 96,
    x2: 491,
    y2: 96,
    offset: 0,
    displayValue: '285',
    measuredCm: 285,
    isInterior: true,
  },
  // Bottom Lower Wing Clear Width (285 cm, aligned with inner faces 206..491)
  {
    id: 'DIM-BOT-285',
    orientation: 'horizontal',
    x1: 206,
    y1: 0,
    x2: 491,
    y2: 0,
    offset: -42,
    displayValue: '285',
    measuredCm: 285,
  },
];

// ============================================================================
// 8. FLOOR HATCH ZONES (Wood Planks & Ceramic Tile Grid)
// ============================================================================
export const WOOD_HATCH_RECTS = [
  // Bedroom 1 floor
  { x: 20, y: 780, w: 471, h: 282 },
  // Living room + corridor floor
  { x: 20, y: 457, w: 324, h: 313 },
  // Entrance vestibule (right of shaft, between D4 and Living)
  { x: 80, y: 375, w: 106, h: 82 },
  // Bedroom 2 floor
  { x: 206, y: 20, w: 285, h: 437 },
];

export const TILE_HATCH_RECTS = [
  // WC + Shower wet core
  { x: 354, y: 532, w: 137, h: 265 },
];

// ============================================================================
// 9. FURNITURE EXCLUSION BOXES (So CAD Wood Hatches Never Cross Furniture)
// ============================================================================
export const FURNITURE_EXCLUSION_RECTS = [
  { x: 20, y: 1020, w: 38, h: 36 }, // Bed 1 North Nightstand
  { x: 20, y: 818, w: 38, h: 36 }, // Bed 1 South Nightstand
  { x: 20, y: 860, w: 186, h: 152 }, // Bed 1 Double Bed
  { x: 112, y: 780, w: 138, h: 26 }, // Bed 1 TV Console
  { x: 433, y: 810, w: 58, h: 248 }, // Bed 1 3-Bay Wardrobe
  { x: 24, y: 692, w: 250, h: 72 }, // Living L-Sofa Top
  { x: 24, y: 468, w: 74, h: 224 }, // Living L-Sofa Left
  { x: 92, y: 478, w: 186, h: 244 }, // Living Area Rug
  { x: 319, y: 474, w: 25, h: 194 }, // Living TV Console
  { x: 161, y: 375, w: 25, h: 82 }, // Entry Shoe Cabinet
  { x: 206, y: 238, w: 38, h: 84 }, // Bed 2 Dresser
  { x: 206, y: 24, w: 85, h: 182 }, // Bed 2 Single Bed
  { x: 297, y: 24, w: 36, h: 34 }, // Bed 2 Nightstand
  { x: 425, y: 24, w: 66, h: 144 }, // Bed 2 Study Desk
  { x: 396, y: 74, w: 29, h: 44 }, // Bed 2 Chair
];
