import {
  COLUMNS,
  DIMENSIONS,
  DOORS,
  extractCleanWallBoundaryLines,
  formatScaleLabel,
  GRIDS,
  LabelLanguage,
  ROOMS,
  WALLS,
  WINDOWS,
} from '../data/floorPlanData';

export type DxfScaleMode = 'paper' | 'model';

export interface DxfExportOptions {
  includeColumns?: boolean;
  includeGrids?: boolean;
  scaleRatio?: number;
  scaleMode?: DxfScaleMode;
}

/**
 * Encodes non-ASCII Unicode characters (Persian/Arabic & superscripts like m²)
 * into AutoCAD universal \U+XXXX escapes so AutoCAD (all versions) and
 * Autodesk Revit 2026 never suffer ANSI_1252 / UTF-8 mojibake.
 */
function encodeDxfUnicode(text: string): string {
  let out = '';
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (code <= 127) {
      out += text[i];
    } else {
      out += `\\U+${code.toString(16).toUpperCase().padStart(4, '0')}`;
    }
  }
  return out;
}

/**
 * Generates a clean, AutoCAD & Autodesk Revit 2026 import-ready 2D ASCII DXF
 * in metric centimeters (pure 2D entities, TrueType Persian/Unicode font style,
 * CAD linetypes, clean wall & floor linework with no detail hatches).
 */
export function generateArchitecturalDxf(
  labelLanguage: LabelLanguage,
  options: DxfExportOptions = {}
): string {
  const {
    includeColumns = true,
    includeGrids = true,
    scaleRatio = 50,
    scaleMode = 'paper',
  } = options;
  const safeScale = Math.max(1, Math.min(1000, Math.round(scaleRatio)));
  // 'paper': physically scales geometry to exact paper centimeters (1082 cm / scaleRatio)
  //          so 1:100 is half the size of 1:50 when imported directly into Revit Sheet or 1:1 Drafting View.
  // 'model': preserves 1:1 real-world cm (1082 cm) so Revit View Scale controls sheet plot size.
  const geomScale = scaleMode === 'paper' ? 1 / safeScale : 1;
  const ltScale = scaleMode === 'paper' ? 1.0 : Math.max(0.2, safeScale / 50);
  const fmt = (val: number) => val.toFixed(4);
  const sc = (val: number) => val * geomScale;
  const lines: string[] = [];

  const push = (code: number, value: string | number) => {
    lines.push(String(code), String(value));
  };

  // =========================================================================
  // 1. DXF HEADER (Strict R12 Universal Compatibility + Metric)
  // =========================================================================
  push(0, 'SECTION');
  push(2, 'HEADER');
  push(9, '$ACADVER');
  push(1, 'AC1009');
  push(9, '$MEASUREMENT');
  push(70, 1); // Metric
  push(9, '$LTSCALE');
  push(40, ltScale.toFixed(4));
  push(9, '$TEXTSTYLE');
  push(7, 'ARCH_TXT');
  push(0, 'ENDSEC');

  // =========================================================================
  // 2. TABLES: LTYPE (Continuous / Dashed / Center), LAYER, STYLE (Tahoma)
  // =========================================================================
  push(0, 'SECTION');
  push(2, 'TABLES');

  // LTYPE TABLE
  push(0, 'TABLE');
  push(2, 'LTYPE');
  push(70, 3);

  // CONTINUOUS
  push(0, 'LTYPE');
  push(2, 'CONTINUOUS');
  push(70, 0);
  push(3, 'Solid line');
  push(72, 65);
  push(73, 0);
  push(40, '0.0');

  // DASHED
  push(0, 'LTYPE');
  push(2, 'DASHED');
  push(70, 0);
  push(3, 'Dashed __ __ __');
  push(72, 65);
  push(73, 2);
  push(40, fmt(sc(12.0)));
  push(49, fmt(sc(7.0)));
  push(49, fmt(sc(-5.0)));

  // CENTER
  push(0, 'LTYPE');
  push(2, 'CENTER');
  push(70, 0);
  push(3, 'Center ____ _ ____ _');
  push(72, 65);
  push(73, 4);
  push(40, fmt(sc(24.0)));
  push(49, fmt(sc(14.0)));
  push(49, fmt(sc(-3.0)));
  push(49, fmt(sc(4.0)));
  push(49, fmt(sc(-3.0)));
  push(0, 'ENDTAB');

  // LAYER TABLE (AIA Standard Architectural Layers)
  const dxfLayers = [
    { name: 'A-WALL-CUT', color: 7, ltype: 'CONTINUOUS' },
    { name: 'S-COLS-CUT', color: 7, ltype: 'CONTINUOUS' },
    { name: 'A-GRID', color: 8, ltype: 'CENTER' },
    { name: 'A-DOOR', color: 3, ltype: 'CONTINUOUS' },
    { name: 'A-DOOR-SWING', color: 8, ltype: 'DASHED' },
    { name: 'A-GLAZ-WIND', color: 4, ltype: 'CONTINUOUS' },
    { name: 'A-FURN', color: 2, ltype: 'CONTINUOUS' },
    { name: 'A-FURN-DASH', color: 8, ltype: 'DASHED' },
    { name: 'P-SANR', color: 5, ltype: 'CONTINUOUS' },
    { name: 'A-ANNO-DIMS', color: 1, ltype: 'CONTINUOUS' },
    { name: 'A-ANNO-TEXT', color: 7, ltype: 'CONTINUOUS' },
  ];

  push(0, 'TABLE');
  push(2, 'LAYER');
  push(70, dxfLayers.length);
  for (const lyr of dxfLayers) {
    push(0, 'LAYER');
    push(2, lyr.name);
    push(70, 0);
    push(62, lyr.color);
    push(6, lyr.ltype);
  }
  push(0, 'ENDTAB');

  // STYLE TABLE (STANDARD + Tahoma TrueType font for crisp Persian + Latin + m²)
  push(0, 'TABLE');
  push(2, 'STYLE');
  push(70, 2);
  push(0, 'STYLE');
  push(2, 'STANDARD');
  push(70, 0);
  push(40, '0.0');
  push(41, '1.0');
  push(50, '0.0');
  push(71, 0);
  push(42, fmt(sc(14.0)));
  push(3, 'txt');
  push(4, '');
  push(0, 'STYLE');
  push(2, 'ARCH_TXT');
  push(70, 0);
  push(40, '0.0');
  push(41, '1.0');
  push(50, '0.0');
  push(71, 0);
  push(42, fmt(sc(14.0)));
  push(3, 'tahoma.ttf');
  push(4, '');
  push(0, 'ENDTAB');

  push(0, 'ENDSEC');

  // =========================================================================
  // 3. ENTITIES SECTION (PURE 2D GEOMETRY)
  // =========================================================================
  push(0, 'SECTION');
  push(2, 'ENTITIES');

  const addLine = (layer: string, x1: number, y1: number, x2: number, y2: number) => {
    if (Math.abs(x2 - x1) < 1e-4 && Math.abs(y2 - y1) < 1e-4) return;
    push(0, 'LINE');
    push(8, layer);
    push(10, fmt(sc(x1)));
    push(20, fmt(sc(y1)));
    push(30, '0.0000');
    push(11, fmt(sc(x2)));
    push(21, fmt(sc(y2)));
    push(31, '0.0000');
  };

  const addRect = (layer: string, x: number, y: number, w: number, h: number) => {
    addLine(layer, x, y, x + w, y);
    addLine(layer, x + w, y, x + w, y + h);
    addLine(layer, x + w, y + h, x, y + h);
    addLine(layer, x, y + h, x, y);
  };

  const addSolidRect = (layer: string, x: number, y: number, w: number, h: number) => {
    // DXF SOLID vertex order: bottom-left, bottom-right, top-left, top-right
    push(0, 'SOLID');
    push(8, layer);
    push(10, fmt(sc(x)));
    push(20, fmt(sc(y)));
    push(30, '0.0000');
    push(11, fmt(sc(x + w)));
    push(21, fmt(sc(y)));
    push(31, '0.0000');
    push(12, fmt(sc(x)));
    push(22, fmt(sc(y + h)));
    push(32, '0.0000');
    push(13, fmt(sc(x + w)));
    push(23, fmt(sc(y + h)));
    push(33, '0.0000');
  };

  const addCircle = (layer: string, cx: number, cy: number, r: number) => {
    push(0, 'CIRCLE');
    push(8, layer);
    push(10, fmt(sc(cx)));
    push(20, fmt(sc(cy)));
    push(30, '0.0000');
    push(40, fmt(sc(r)));
  };

  const addArc = (layer: string, cx: number, cy: number, r: number, startDeg: number, endDeg: number) => {
    push(0, 'ARC');
    push(8, layer);
    push(10, fmt(sc(cx)));
    push(20, fmt(sc(cy)));
    push(30, '0.0000');
    push(40, fmt(sc(r)));
    push(50, startDeg.toFixed(2));
    push(51, endDeg.toFixed(2));
  };

  const addText = (
    layer: string,
    text: string,
    x: number,
    y: number,
    height: number,
    hAlign: 0 | 1 | 2 = 1 // 0=Left, 1=Center, 2=Right
  ) => {
    const safeText = encodeDxfUnicode(text);
    push(0, 'TEXT');
    push(8, layer);
    push(7, 'ARCH_TXT');
    push(10, fmt(sc(x)));
    push(20, fmt(sc(y)));
    push(30, '0.0000');
    push(40, fmt(sc(height)));
    push(1, safeText);
    push(72, hAlign);
    push(73, 2); // Middle vertical align
    push(11, fmt(sc(x)));
    push(21, fmt(sc(y)));
    push(31, '0.0000');
  };

  // -------------------------------------------------------------------------
  // A. STRUCTURAL GRIDS & PRE-ENTRANCE SETBACK (Optional Axes A–E, 1–3)
  // -------------------------------------------------------------------------
  if (includeGrids) {
    for (const g of GRIDS) {
      if (g.axis === 'vertical') {
        addLine('A-GRID', g.pos, g.start, g.pos, g.end);
        addCircle('A-ANNO-TEXT', g.pos, g.bubblePos, 16);
        addText('A-ANNO-TEXT', g.label, g.pos, g.bubblePos, 13, 1);
      } else {
        addLine('A-GRID', g.start, g.pos, g.end, g.pos);
        addCircle('A-ANNO-TEXT', g.bubblePos, g.pos, 16);
        addText('A-ANNO-TEXT', g.label, g.bubblePos, g.pos, 13, 1);
      }
    }
    // Pre-entrance recessed setback boundary
    addLine('A-GRID', 10, 355, 10, 10);
    addLine('A-GRID', 10, 10, 186, 10);
  }

  // -------------------------------------------------------------------------
  // B. WALLS (Clean Joined Double-Line Cut Outlines — Uniform 20cm/10cm)
  // -------------------------------------------------------------------------
  const cleanWallLines = extractCleanWallBoundaryLines(WALLS);
  for (const seg of cleanWallLines) {
    addLine('A-WALL-CUT', seg.x1, seg.y1, seg.x2, seg.y2);
  }
  if (includeColumns) {
    for (const c of COLUMNS) {
      addSolidRect('S-COLS-CUT', c.x, c.y, c.w, c.h);
      addRect('S-COLS-CUT', c.x, c.y, c.w, c.h);
    }
  }

  // -------------------------------------------------------------------------
  // D. WINDOWS (Double Glazing Frame, Jambs & Tags W1 / W2)
  // -------------------------------------------------------------------------
  for (const win of WINDOWS) {
    addRect('A-GLAZ-WIND', win.x, win.y, win.w, win.h);
    addLine('A-GLAZ-WIND', win.x, win.y + win.h * 0.32, win.x + win.w, win.y + win.h * 0.32);
    addLine('A-GLAZ-WIND', win.x, win.y + win.h * 0.68, win.x + win.w, win.y + win.h * 0.68);
    addRect('A-GLAZ-WIND', win.x, win.y, 5, win.h);
    addRect('A-GLAZ-WIND', win.x + win.w - 5, win.y, 5, win.h);
    addCircle('A-GLAZ-WIND', win.tagX, win.tagY, 13);
    addText('A-ANNO-TEXT', win.tag, win.tagX, win.tagY, 10, 1);
  }

  // -------------------------------------------------------------------------
  // E. DOORS (Thick Door Leaves, 90° Swing Arcs, Dashed Thresholds & Tags)
  // -------------------------------------------------------------------------
  for (const d of DOORS) {
    const cRad = (d.closedAngleDeg * Math.PI) / 180;
    const oRad = (d.openAngleDeg * Math.PI) / 180;
    const cxEnd = d.hingeX + d.width * Math.cos(cRad);
    const cyEnd = d.hingeY + d.width * Math.sin(cRad);
    const oxEnd = d.hingeX + d.width * Math.cos(oRad);
    const oyEnd = d.hingeY + d.width * Math.sin(oRad);

    // Subtle dashed threshold line
    addLine('A-DOOR-SWING', d.hingeX, d.hingeY, cxEnd, cyEnd);

    // 4.5 cm Door Leaf Thickness Panel
    const perp = oRad + (d.sweepCCW ? -Math.PI / 2 : Math.PI / 2);
    const px = 4.5 * Math.cos(perp);
    const py = 4.5 * Math.sin(perp);
    addLine('A-DOOR', d.hingeX, d.hingeY, oxEnd, oyEnd);
    addLine('A-DOOR', oxEnd, oyEnd, oxEnd + px, oyEnd + py);
    addLine('A-DOOR', oxEnd + px, oyEnd + py, d.hingeX + px, d.hingeY + py);
    addLine('A-DOOR', d.hingeX + px, d.hingeY + py, d.hingeX, d.hingeY);

    // 90° Swing Arc (AutoCAD ARC is always CCW from startAngle to endAngle)
    const startA = d.sweepCCW ? d.closedAngleDeg : d.openAngleDeg;
    const endA = d.sweepCCW ? d.openAngleDeg : d.closedAngleDeg;
    addArc('A-DOOR', d.hingeX, d.hingeY, d.width, startA, endA);

    // Door Tag Bubble
    addCircle('A-DOOR', d.tagX, d.tagY, 13);
    addText('A-ANNO-TEXT', d.tag, d.tagX, d.tagY, 10, 1);
  }

  // -------------------------------------------------------------------------
  // F. ARCHITECTURAL FURNITURE, BUILT-IN MILLWORK & SANITARY FIXTURES
  // -------------------------------------------------------------------------
  // Bedroom 1: Double Bed, Pillows, Duvet Fold, Nightstands, TV, 3-Bay Wardrobe
  addRect('A-FURN', 20, 1020, 38, 36);
  addRect('A-FURN', 20, 818, 38, 36);
  addRect('A-FURN', 20, 860, 186, 152);
  addLine('A-FURN', 26, 860, 26, 1012); // Headboard
  addRect('A-FURN', 32, 944, 34, 58); // Upper Pillow
  addRect('A-FURN', 32, 870, 34, 62); // Lower Pillow
  addLine('A-FURN', 74, 1012, 74, 942); // Folded Duvet
  addLine('A-FURN', 74, 942, 106, 876);
  addLine('A-FURN', 106, 876, 92, 860);
  addLine('A-FURN', 74, 942, 92, 860);
  addRect('A-FURN', 112, 780, 138, 26); // TV Console
  addRect('A-FURN', 130, 783, 102, 4); // TV Screen

  for (const [yb, yt] of [
    [978, 1058],
    [894, 974],
    [810, 890],
  ]) {
    addRect('A-FURN', 433, yb, 58, yt - yb);
    const midY = (yb + yt) / 2;
    // Hanging clothes zig-zag lines
    addLine('A-FURN', 444, yt - 10, 482, yt - 20);
    addLine('A-FURN', 482, yt - 20, 444, yt - 32);
    addLine('A-FURN', 444, yt - 32, 482, yt - 44);
    addLine('A-FURN', 482, yt - 44, 444, yt - 58);
    // Dashed hinged double doors opening left
    addLine('A-FURN-DASH', 433, yt - 2, 414, midY + 6);
    addLine('A-FURN-DASH', 414, midY + 6, 433, midY);
    addLine('A-FURN-DASH', 433, yb + 2, 414, midY - 6);
    addLine('A-FURN-DASH', 414, midY - 6, 433, midY);
  }

  // Living Room: L-Sofa with Cushions, Backrest, Rug + Fringes, Coffee Table & Media Wall
  addLine('A-FURN', 24, 764, 274, 764);
  addLine('A-FURN', 274, 764, 274, 692);
  addLine('A-FURN', 274, 692, 98, 692);
  addLine('A-FURN', 98, 692, 98, 468);
  addLine('A-FURN', 98, 468, 24, 468);
  addLine('A-FURN', 24, 468, 24, 764);
  addLine('A-FURN', 42, 478, 42, 746); // Backrest
  addLine('A-FURN', 42, 746, 266, 746);
  for (const sx of [96, 152, 208]) {
    addRect('A-FURN', sx, 694, 56, 50);
  }
  addRect('A-FURN', 44, 692, 52, 52);
  for (const syC of [638, 584, 530, 476]) {
    addRect('A-FURN', 44, syC, 52, 54);
  }
  // Rug outline (clean, no hatch lines)
  addRect('A-FURN', 92, 478, 186, 244);
  addRect('A-FURN', 140, 520, 54, 96); // Coffee Table
  addRect('A-FURN', 319, 474, 25, 194); // Media Console
  addRect('A-FURN', 329, 510, 5, 122); // Flat TV

  // Entrance Shaft (X) & Coat/Shoe Cabinet
  addLine('A-FURN', 20, 447, 70, 375);
  addLine('A-FURN', 70, 447, 20, 375);
  addRect('A-FURN', 161, 375, 25, 82);
  addLine('A-FURN', 167, 375, 167, 457);

  // Built-in Closet Dashed Double Doors
  addLine('A-FURN', 354, 460, 491, 460);
  addLine('A-FURN-DASH', 358, 457, 392, 438);
  addLine('A-FURN-DASH', 392, 438, 422, 457);
  addLine('A-FURN-DASH', 424, 457, 456, 438);
  addLine('A-FURN-DASH', 456, 438, 487, 457);

  // Bedroom 2: Dresser, Single Bed + Pillow + Fold, Nightstand, Study Desk + Office Chair
  addRect('A-FURN', 206, 238, 38, 84);
  addRect('A-FURN', 206, 24, 85, 182);
  addRect('A-FURN', 215, 30, 67, 32); // Pillow
  addLine('A-FURN', 206, 76, 291, 76);
  addLine('A-FURN', 243, 76, 291, 108);
  addRect('A-FURN', 297, 24, 36, 34); // Nightstand
  addRect('A-FURN', 425, 24, 66, 144); // Desk
  addRect('A-FURN', 404, 76, 21, 40); // Chair seat
  addArc('A-FURN', 412, 96, 22, 130, 230); // Curved backrest

  // Bathroom / WC & Shower Sanitary Fixtures
  addCircle('P-SANR', 466, 744, 23); // Vanity outer
  addCircle('P-SANR', 462, 744, 16); // Vanity inner
  addLine('P-SANR', 488, 744, 474, 744); // Faucet
  addCircle('P-SANR', 467, 744, 2.5); // Drain
  addRect('P-SANR', 473, 636, 18, 42); // WC Cistern
  addLine('P-SANR', 473, 674, 448, 674); // WC Bowl sides
  addLine('P-SANR', 473, 640, 448, 640);
  addArc('P-SANR', 448, 657, 17, 90, 270); // Rounded WC front
  addCircle('P-SANR', 451, 657, 11); // Inner bowl
  addLine('P-SANR', 354, 625, 491, 625); // Shower Curb
  addLine('P-SANR', 354, 622, 491, 622);
  addLine('P-SANR', 491, 576, 464, 576); // Shower Arm
  addCircle('P-SANR', 462, 576, 6); // Shower Head
  addLine('P-SANR', 491, 586, 483, 586); // Hot Tap
  addLine('P-SANR', 491, 566, 483, 566); // Cold Tap

  // -------------------------------------------------------------------------
  // G. ARCHITECTURAL DIMENSIONS (Witness Lines, 45° Ticks & Clean Text Gaps)
  // -------------------------------------------------------------------------
  for (const dim of DIMENSIONS) {
    const tick = 7;
    if (dim.orientation === 'horizontal') {
      const y = dim.y1 + dim.offset;
      const midX = (dim.x1 + dim.x2) / 2;
      const gapHalf = Math.max(22, dim.displayValue.length * 6.5 + 10);

      // Witness extension lines (exterior dimensions)
      if (!dim.isInterior) {
        const extOver = Math.sign(dim.offset) * 10;
        addLine('A-ANNO-DIMS', dim.x1, dim.y1, dim.x1, y + extOver);
        addLine('A-ANNO-DIMS', dim.x2, dim.y2, dim.x2, y + extOver);
      }
      // Broken dimension line (leaves clean gap behind number)
      if (midX - gapHalf > dim.x1) {
        addLine('A-ANNO-DIMS', dim.x1, y, midX - gapHalf, y);
      }
      if (midX + gapHalf < dim.x2) {
        addLine('A-ANNO-DIMS', midX + gapHalf, y, dim.x2, y);
      }
      // 45° architectural slash ticks
      addLine('A-ANNO-DIMS', dim.x1 - tick, y - tick, dim.x1 + tick, y + tick);
      addLine('A-ANNO-DIMS', dim.x2 - tick, y - tick, dim.x2 + tick, y + tick);
      addText('A-ANNO-DIMS', dim.displayValue, midX, y, 14, 1);
    } else {
      const x = dim.x1 + dim.offset;
      const midY = (dim.y1 + dim.y2) / 2;
      const gapHalf = 14;

      // Witness extension lines (exterior dimensions)
      if (!dim.isInterior) {
        addLine('A-ANNO-DIMS', dim.x1 + 8, dim.y1, x + 12, dim.y1);
        addLine('A-ANNO-DIMS', dim.x2 + 8, dim.y2, x + 12, dim.y2);
      }
      // Broken vertical dimension line (clean gap for numeral)
      if (midY - gapHalf > dim.y1) {
        addLine('A-ANNO-DIMS', x, dim.y1, x, midY - gapHalf);
      }
      if (midY + gapHalf < dim.y2) {
        addLine('A-ANNO-DIMS', x, midY + gapHalf, x, dim.y2);
      }
      // 45° architectural slash ticks
      addLine('A-ANNO-DIMS', x - tick, dim.y1 + tick, x + tick, dim.y1 - tick);
      addLine('A-ANNO-DIMS', x - tick, dim.y2 + tick, x + tick, dim.y2 - tick);
      addText('A-ANNO-DIMS', dim.displayValue, x, midY, 14, 1);
    }
  }

  // -------------------------------------------------------------------------
  // H. ROOM ANNOTATIONS, NORTH ARROW, SCALE BAR & TITLE BLOCK
  // -------------------------------------------------------------------------
  for (const r of ROOMS) {
    const primaryLines =
      labelLanguage === 'en' ? [r.nameEn] : r.nameFa.split('\n');
    primaryLines.forEach((ln, idx) => {
      addText('A-ANNO-TEXT', ln, r.labelX, r.labelY - idx * 24, 15, 1);
    });
    let nextY = r.labelY - primaryLines.length * 24;
    if (labelLanguage === 'bilingual') {
      addText('A-ANNO-TEXT', r.nameEn, r.labelX, nextY, 11, 1);
      nextY -= 20;
    }
    if (r.areaLabel) {
      addText('A-ANNO-TEXT', r.areaLabel, r.labelX, nextY, 13, 1);
    }
  }

  // North Arrow (Bottom-Left)
  addCircle('A-ANNO-TEXT', -68, -58, 16);
  addLine('A-ANNO-TEXT', -68, -72, -68, -42);
  addLine('A-ANNO-TEXT', -68, -42, -73, -53);
  addLine('A-ANNO-TEXT', -68, -42, -63, -53);
  addText('A-ANNO-TEXT', 'N', -68, -32, 12, 1);

  // Graphic Scale Bar (True 1:100cm -> 0 - 1 - 2 m = 200 cm)
  addSolidRect('A-ANNO-TEXT', -40, -56, 100, 5);
  addSolidRect('A-ANNO-TEXT', 60, -61, 100, 5);
  addLine('A-ANNO-TEXT', -40, -56, 160, -56);
  addText('A-ANNO-TEXT', '0', -40, -72, 11, 1);
  addText('A-ANNO-TEXT', '1', 60, -72, 11, 1);
  addText('A-ANNO-TEXT', '2 m', 160, -72, 11, 1);

  // Title & Scale Annotation
  const sheetTitle =
    labelLanguage === 'en' ? 'Preliminary Plan' : 'پلان اولیه';
  const sheetScale = formatScaleLabel(safeScale, labelLanguage);
  addText('A-ANNO-TEXT', sheetTitle, 160, -34, 13, 2);
  addText('A-ANNO-TEXT', sheetScale, 160, -90, 11, 2);

  push(0, 'ENDSEC');
  push(0, 'EOF');

  return lines.join('\r\n');
}
