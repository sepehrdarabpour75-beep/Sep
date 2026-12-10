import {
  COLUMNS,
  DIMENSIONS,
  DOORS,
  extractCleanWallBoundaryLines,
  formatScaleLabel,
  FURNITURE_EXCLUSION_RECTS,
  GRIDS,
  LabelLanguage,
  ROOMS,
  TILE_HATCH_RECTS,
  WALLS,
  WINDOWS,
  WOOD_HATCH_RECTS,
} from '../data/floorPlanData';

export interface RevitScriptOptions {
  labelLanguage: LabelLanguage;
  viewName: string;
  scaleRatio?: number;
  includeFurniture: boolean;
  includeHatches: boolean;
  includeDimensions: boolean;
  includeColumns?: boolean;
  includeGrids?: boolean;
}

/**
 * Generates a complete, executable Autodesk Revit 2026 API Python script
 * compatible with pyRevit (CPython3 & IronPython 2.7), Revit Python Shell, and Dynamo.
 *
 * STRICTLY 2D ONLY:
 * - Creates a native 2D ViewDrafting (Scale 1:50)
 * - ZERO 3D modeling, ZERO 3D views, ZERO model walls, ZERO imported raster images
 * - All geometry uses editable native Revit 2D Detail Curves, Filled Regions, Text Notes, and Dimensions
 * - Revit 2026 API compliant (UnitTypeId.Centimeters, ForgeTypeId, ElementId.Value)
 */
export function generateRevit2026PythonScript(options: RevitScriptOptions): string {
  const {
    labelLanguage,
    viewName,
    scaleRatio = 50,
    includeFurniture,
    includeHatches,
    includeDimensions,
    includeColumns = true,
    includeGrids = true,
  } = options;
  const safeScale = Math.max(1, Math.min(1000, Math.round(scaleRatio)));

  const wallsPy = WALLS.map(
    (w) => `    ("${w.id}", ${w.x}, ${w.y}, ${w.w}, ${w.h}, "${w.category}"),`
  ).join('\n');

  const wallBoundaryLinesPy = extractCleanWallBoundaryLines(WALLS)
    .map((s) => `    (${s.x1}, ${s.y1}, ${s.x2}, ${s.y2}),`)
    .join('\n');

  const colsPy = COLUMNS.map(
    (c) => `    ("${c.id}", ${c.x}, ${c.y}, ${c.w}, ${c.h}),`
  ).join('\n');

  const gridsPy = GRIDS.map(
    (g) => `    ("${g.label}", "${g.axis}", ${g.pos}, ${g.start}, ${g.end}, ${g.bubblePos}),`
  ).join('\n');

  const windowsPy = WINDOWS.map(
    (w) => `    ("${w.tag}", ${w.x}, ${w.y}, ${w.w}, ${w.h}, ${w.tagX}, ${w.tagY}),`
  ).join('\n');

  const doorsPy = DOORS.map(
    (d) =>
      `    ("${d.tag}", ${d.hingeX}, ${d.hingeY}, ${d.width}, ${d.closedAngleDeg}, ${d.openAngleDeg}, ${
        d.sweepCCW ? 'True' : 'False'
      }, ${d.wallThickness}, ${d.tagX}, ${d.tagY}),`
  ).join('\n');

  const roomsPy = ROOMS.map((r) => {
    const labelStr =
      labelLanguage === 'en'
        ? `${r.nameEn}${r.areaLabel ? `\\n${r.areaLabel}` : ''}`
        : labelLanguage === 'fa'
        ? `${r.nameFa.replace(/\n/g, '\\n')}${r.areaLabel ? `\\n${r.areaLabel}` : ''}`
        : `${r.nameFa.replace(/\n/g, ' ')}\\n${r.nameEn}${r.areaLabel ? `\\n${r.areaLabel}` : ''}`;
    return `    ("${r.id}", u"${labelStr}", ${r.labelX}, ${r.labelY}),`;
  }).join('\n');

  const dimsPy = DIMENSIONS.map(
    (d) =>
      `    ("${d.id}", "${d.orientation}", ${d.x1}, ${d.y1}, ${d.x2}, ${d.y2}, ${d.offset}, "${d.displayValue}", ${
        d.isInterior ? 'True' : 'False'
      }),`
  ).join('\n');

  const woodPy = WOOD_HATCH_RECTS.map(
    (r) => `    (${r.x}, ${r.y}, ${r.w}, ${r.h}),`
  ).join('\n');

  const tilePy = TILE_HATCH_RECTS.map(
    (r) => `    (${r.x}, ${r.y}, ${r.w}, ${r.h}),`
  ).join('\n');

  const exclPy = FURNITURE_EXCLUSION_RECTS.map(
    (r) => `    (${r.x}, ${r.y}, ${r.w}, ${r.h}),`
  ).join('\n');

  const scaleLabelText = formatScaleLabel(safeScale, labelLanguage);
  const titleText =
    labelLanguage === 'en'
      ? `Preliminary Plan\\n${scaleLabelText}`
      : `پلان اولیه\\n${scaleLabelText}`;

  return `# -*- coding: utf-8 -*-
"""
================================================================================
AUTODESK REVIT 2026 — NATIVE 2D ARCHITECTURAL FLOOR PLAN GENERATOR (pyRevit)
================================================================================
Project      : Ground Floor Architectural & Furniture Plan (1082 x 511 cm outer / 471 cm clear)
View Type    : Pure 2D Drafting View (ViewDrafting) — Scale 1:${safeScale}
Deliverable  : 100% Native Editable 2D Revit Elements (NO 3D Model / NO 3D Views)
API Target   : Autodesk Revit 2026 API (UnitTypeId.Centimeters, ForgeTypeId)
Compatible   : pyRevit (IronPython 2.7 / CPython 3), Revit Python Shell, Dynamo

Dimensions Summary:
  - Overall Length        : 1082 cm (285 + 265 + 75 + 457 cm)
  - Upper Outer / Clear   : 511 cm outer / 471 cm clear interior
  - Bedroom 1             : 12.9 m2 (471 x 282 cm, 255 cm over WC)
  - Bathroom / WC Section : 265 cm (WC + Shower)
  - Built-in Closet       : 75 cm (65 cm clear + 10 cm partition)
  - Bedroom 2             : 12.5 m2 (285 x 437 cm clear, 457 cm module)

How to Run in Autodesk Revit 2026 (pyRevit):
  1. Open any Metric Architectural Revit 2026 project (.rvt).
  2. Save this file as: GroundFloor2D_script.py inside a pyRevit pushbutton
     folder (e.g. MyTools.extension/Drafting.tab/Plans.panel/FloorPlan2D.pushbutton/)
     OR open pyRevit -> Dev -> Run Script / Revit Python Shell.
  3. Execute the script. Revit creates a new 2D Drafting View named:
     "${viewName}" and activates it automatically.
  4. Every wall, column, door, window, hatch, furniture item, text note, and
     dimension is a native editable 2D Revit drafting element.
================================================================================
"""

import math
import clr

clr.AddReference("RevitAPI")
clr.AddReference("RevitAPIUI")

from Autodesk.Revit.DB import (
    Arc,
    BuiltInCategory,
    Category,
    Color,
    CurveLoop,
    ElementId,
    FillPattern,
    FillPatternElement,
    FillPatternTarget,
    FilledRegion,
    FilledRegionType,
    FilteredElementCollector,
    GraphicsStyleType,
    HorizontalTextAlignment,
    Line,
    LinePatternElement,
    ReferenceArray,
    TextNote,
    TextNoteOptions,
    TextNoteType,
    Transaction,
    UnitTypeId,
    UnitUtils,
    ViewDrafting,
    ViewFamily,
    ViewFamilyType,
    XYZ,
)
from System.Collections.Generic import List

# Resolve active Revit document & UI document (pyRevit / Dynamo / RPS compatible)
IS_DYNAMO = False
try:
    doc = __revit__.ActiveUIDocument.Document
    uidoc = __revit__.ActiveUIDocument
except NameError:
    try:
        from pyrevit import revit
        doc = revit.doc
        uidoc = revit.uidoc
    except ImportError:
        clr.AddReference("RevitServices")
        from RevitServices.Persistence import DocumentManager
        from RevitServices.Transactions import TransactionManager
        doc = DocumentManager.Instance.CurrentDBDocument
        uidoc = DocumentManager.Instance.CurrentUIApplication.ActiveUIDocument
        IS_DYNAMO = True


# ==============================================================================
# 1. UNIT CONVERSION & GEOMETRY HELPERS (REVIT 2026 UnitTypeId API)
# ==============================================================================
def cm(val):
    """Convert centimeters to Revit internal feet using Revit 2026 UnitTypeId."""
    return UnitUtils.ConvertToInternalUnits(float(val), UnitTypeId.Centimeters)


def pt(x_cm, y_cm):
    """Create a 2D XYZ point on Z=0 plane from centimeter coordinates."""
    return XYZ(cm(x_cm), cm(y_cm), 0.0)


def rect_loop(x, y, w, h):
    """Build a closed counter-clockwise CurveLoop for a rectangle (cm)."""
    p0 = pt(x, y)
    p1 = pt(x + w, y)
    p2 = pt(x + w, y + h)
    p3 = pt(x, y + h)
    loop = CurveLoop()
    loop.Append(Line.CreateBound(p0, p1))
    loop.Append(Line.CreateBound(p1, p2))
    loop.Append(Line.CreateBound(p2, p3))
    loop.Append(Line.CreateBound(p3, p0))
    return loop


# ==============================================================================
# 2. REVIT 2D GRAPHIC STYLES, LINE STYLES & FILLED REGION TYPES
# ==============================================================================
def get_or_create_line_style(document, name, weight, rgb, pattern_keyword=None):
    """Create or retrieve a custom 2D Line Style under OST_Lines."""
    lines_cat = document.Settings.Categories.get_Item(BuiltInCategory.OST_Lines)
    subcats = lines_cat.SubCategories
    sub = None
    for sc in subcats:
        if sc.Name == name:
            sub = sc
            break
    if sub is None:
        sub = document.Settings.Categories.NewSubcategory(lines_cat, name)

    sub.LineColor = Color(rgb[0], rgb[1], rgb[2])
    sub.SetLineWeight(weight, GraphicsStyleType.Projection)

    if pattern_keyword:
        for lp in FilteredElementCollector(document).OfClass(LinePatternElement):
            if pattern_keyword.lower() in lp.Name.lower():
                sub.SetLinePatternId(lp.Id, GraphicsStyleType.Projection)
                break

    return sub.GetGraphicsStyle(GraphicsStyleType.Projection)


def get_solid_fill_pattern_id(document):
    """Locate the native Revit Solid Fill drafting pattern."""
    for fpe in FilteredElementCollector(document).OfClass(FillPatternElement):
        fp = fpe.GetFillPattern()
        if fp is not None and fp.IsSolidFill:
            return fpe.Id
    return ElementId.InvalidElementId


def get_or_create_filled_region_type(document, type_name, rgb):
    """Create or retrieve a Solid FilledRegionType for wall/column 2D poché."""
    collector = FilteredElementCollector(document).OfClass(FilledRegionType)
    base_type = None
    for frt in collector:
        if frt.Name == type_name:
            return frt
        if base_type is None:
            base_type = frt

    new_type = base_type.Duplicate(type_name)
    solid_id = get_solid_fill_pattern_id(document)
    if solid_id != ElementId.InvalidElementId:
        new_type.ForegroundPatternId = solid_id
    new_type.ForegroundPatternColor = Color(rgb[0], rgb[1], rgb[2])
    new_type.IsMasking = True
    return new_type


def get_default_text_note_type_id(document):
    """Return a valid TextNoteType Id for 2D annotations."""
    tnt = FilteredElementCollector(document).OfClass(TextNoteType).FirstElement()
    return tnt.Id


def create_drafting_view(document, name, scale=50):
    """Create a fresh 2D ViewDrafting (strictly 2D, no 3D model view)."""
    vft = None
    for candidate in FilteredElementCollector(document).OfClass(ViewFamilyType):
        if candidate.ViewFamily == ViewFamily.Drafting:
            vft = candidate
            break
    if vft is None:
        raise RuntimeError("No Drafting ViewFamilyType found in active Revit project.")

    view = ViewDrafting.Create(document, vft.Id)
    view.Scale = scale

    # Ensure unique view name if re-run multiple times
    existing_names = set(
        v.Name for v in FilteredElementCollector(document).OfClass(ViewDrafting)
    )
    final_name = name
    idx = 2
    while final_name in existing_names:
        final_name = "{} ({})".format(name, idx)
        idx += 1
    view.Name = final_name
    return view


# ==============================================================================
# 3. 2D PRIMITIVE DRAWING HELPERS
# ==============================================================================
def draw_line(document, view, x1, y1, x2, y2, style=None):
    if abs(x2 - x1) < 1e-4 and abs(y2 - y1) < 1e-4:
        return None
    curve = Line.CreateBound(pt(x1, y1), pt(x2, y2))
    dc = document.Create.NewDetailCurve(view, curve)
    if style is not None:
        dc.LineStyle = style
    return dc


def draw_rect(document, view, x, y, w, h, style=None):
    draw_line(document, view, x, y, x + w, y, style)
    draw_line(document, view, x + w, y, x + w, y + h, style)
    draw_line(document, view, x + w, y + h, x, y + h, style)
    draw_line(document, view, x, y + h, x, y, style)


def draw_circle(document, view, cx, cy, r, style=None):
    """Draw a full 2D circle using two 180-degree Revit Detail Arcs."""
    a1 = Arc.Create(pt(cx - r, cy), pt(cx + r, cy), pt(cx, cy + r))
    a2 = Arc.Create(pt(cx + r, cy), pt(cx - r, cy), pt(cx, cy - r))
    dc1 = document.Create.NewDetailCurve(view, a1)
    dc2 = document.Create.NewDetailCurve(view, a2)
    if style is not None:
        dc1.LineStyle = style
        dc2.LineStyle = style


def draw_arc_deg(document, view, cx, cy, r, start_deg, end_deg, ccw=True, style=None):
    """Draw a 2D circular arc from start_deg to end_deg (Cartesian Y-up)."""
    s_rad = math.radians(start_deg)
    e_rad = math.radians(end_deg)
    if ccw:
        delta = (end_deg - start_deg) % 360.0
        mid_rad = math.radians(start_deg + delta * 0.5)
    else:
        delta = (start_deg - end_deg) % 360.0
        mid_rad = math.radians(start_deg - delta * 0.5)

    p_start = pt(cx + r * math.cos(s_rad), cy + r * math.sin(s_rad))
    p_end = pt(cx + r * math.cos(e_rad), cy + r * math.sin(e_rad))
    p_mid = pt(cx + r * math.cos(mid_rad), cy + r * math.sin(mid_rad))

    arc = Arc.Create(p_start, p_end, p_mid)
    dc = document.Create.NewDetailCurve(view, arc)
    if style is not None:
        dc.LineStyle = style
    return dc


def draw_filled_rect(document, view, x, y, w, h, fr_type_id):
    loops = List[CurveLoop]()
    loops.Add(rect_loop(x, y, w, h))
    return FilledRegion.Create(document, fr_type_id, view.Id, loops)


def draw_text(document, view, text_str, x, y, text_type_id):
    opts = TextNoteOptions(text_type_id)
    opts.HorizontalAlignment = HorizontalTextAlignment.Center
    return TextNote.Create(document, view.Id, pt(x, y), text_str, opts)


# ==============================================================================
# 4. ARCHITECTURAL DATA TABLES (METRIC: CENTIMETERS)
# ==============================================================================
WALLS = [
${wallsPy}
]

WALL_BOUNDARY_LINES = [
${wallBoundaryLinesPy}
]

COLUMNS = [
${colsPy}
]

GRIDS = [
${gridsPy}
]

WINDOWS = [
${windowsPy}
]

DOORS = [
${doorsPy}
]

ROOMS = [
${roomsPy}
]

DIMENSIONS = [
${dimsPy}
]

WOOD_HATCH_ZONES = [
${woodPy}
]

TILE_HATCH_ZONES = [
${tilePy}
]

FURNITURE_EXCLUSIONS = [
${exclPy}
]


def clip_vertical_hatch(x_val, y_min, y_max, blockers):
    segs = [(y_min, y_max)]
    for (bx, by, bw, bh) in blockers:
        if x_val <= bx or x_val >= bx + bw:
            continue
        by1, by2 = by, by + bh
        nxt = []
        for (s1, s2) in segs:
            if by2 <= s1 or by1 >= s2:
                nxt.append((s1, s2))
            else:
                if by1 > s1:
                    nxt.append((s1, by1))
                if by2 < s2:
                    nxt.append((by2, s2))
        segs = nxt
        if not segs:
            break
    return [(a, b) for (a, b) in segs if (b - a) > 1.5]


# ==============================================================================
# 5. MAIN EXECUTION TRANSACTION (PURE 2D DRAFTING VIEW)
# ==============================================================================
if IS_DYNAMO:
    TransactionManager.Instance.EnsureInTransaction(doc)
    t = None
else:
    t = Transaction(doc, "Create 2D Architectural Floor Plan (Revit 2026)")
    t.Start()

try:
    view = create_drafting_view(doc, "${viewName}", scale=${safeScale})

    # Create Custom Architectural Line Styles
    st_wall = get_or_create_line_style(doc, "ARC-Wall-Cut", 6, (15, 23, 42))
    st_col = get_or_create_line_style(doc, "ARC-Column-Cut", 7, (0, 0, 0))
    st_door = get_or_create_line_style(doc, "ARC-Door-Window", 3, (15, 23, 42))
    st_furn = get_or_create_line_style(doc, "ARC-Furniture", 2, (51, 65, 85))
    st_hatch = get_or_create_line_style(doc, "ARC-Floor-Hatch", 1, (205, 210, 218))
    st_grid = get_or_create_line_style(doc, "ARC-Grid", 1, (148, 163, 184), "Dash")
    st_dash = get_or_create_line_style(doc, "ARC-Hidden-Dashed", 1, (100, 116, 139), "Dash")
    st_dim = get_or_create_line_style(doc, "ARC-Dimension-Ref", 1, (30, 41, 59))

    # Create Solid Poché Filled Region Types
    fr_wall = get_or_create_filled_region_type(doc, "ARC-Wall-Poche-Charcoal", (75, 75, 75))
    fr_col = get_or_create_filled_region_type(doc, "ARC-Column-Solid-Black", (0, 0, 0))
    text_type_id = get_default_text_note_type_id(doc)

    # --------------------------------------------------------------------------
    # A. FLOOR HATCH PATTERNS (Wood Planks & Ceramic Tiles)
    # --------------------------------------------------------------------------
    if ${includeHatches ? 'True' : 'False'}:
        # Vertical wood strip plank lines (13 cm spacing, clipped around furniture)
        for (wx, wy, ww, wh) in WOOD_HATCH_ZONES:
            x_cur = wx + 13
            while x_cur < wx + ww:
                for (sy1, sy2) in clip_vertical_hatch(x_cur, wy, wy + wh, FURNITURE_EXCLUSIONS):
                    draw_line(doc, view, x_cur, sy1, x_cur, sy2, st_hatch)
                x_cur += 13

        # Square ceramic tile grid in WC + Shower (28 x 28 cm)
        for (tx, ty, tw, th) in TILE_HATCH_ZONES:
            x_cur = tx + 28
            while x_cur < tx + tw:
                draw_line(doc, view, x_cur, ty, x_cur, ty + th, st_hatch)
                x_cur += 28
            y_cur = ty + 28
            while y_cur < ty + th:
                draw_line(doc, view, tx, y_cur, tx + tw, y_cur, st_hatch)
                y_cur += 28

    # --------------------------------------------------------------------------
    # B. STRUCTURAL GRIDS & PRE-ENTRANCE SETBACK (Optional Axes A-E, 1-3)
    # --------------------------------------------------------------------------
    if ${includeGrids ? 'True' : 'False'}:
        for (g_label, axis, pos, start_v, end_v, bubble_v) in GRIDS:
            if axis == "vertical":
                draw_line(doc, view, pos, start_v, pos, end_v, st_grid)
                draw_circle(doc, view, pos, bubble_v, 16, st_door)
                draw_text(doc, view, g_label, pos, bubble_v + 6, text_type_id)
            else:
                draw_line(doc, view, start_v, pos, end_v, pos, st_grid)
                draw_circle(doc, view, bubble_v, pos, 16, st_door)
                draw_text(doc, view, g_label, bubble_v, pos + 6, text_type_id)

        # Pre-entrance perimeter dashed line
        draw_line(doc, view, 10, 355, 10, 10, st_grid)
        draw_line(doc, view, 10, 10, 186, 10, st_grid)

    # --------------------------------------------------------------------------
    # C. EXTERIOR (20 cm) & INTERIOR (10 cm) WALLS — CLEAN JOINED CUT OUTLINES
    # --------------------------------------------------------------------------
    if ${includeHatches ? 'True' : 'False'}:
        for (wid, x, y, w, h, cat) in WALLS:
            draw_filled_rect(doc, view, x, y, w, h, fr_wall.Id)
    for (x1, y1, x2, y2) in WALL_BOUNDARY_LINES:
        draw_line(doc, view, x1, y1, x2, y2, st_wall)

    # --------------------------------------------------------------------------
    # D. STRUCTURAL COLUMNS (Solid Black Filled Regions — Optional)
    # --------------------------------------------------------------------------
    if ${includeColumns ? 'True' : 'False'}:
        for (cid, x, y, w, h) in COLUMNS:
            draw_filled_rect(doc, view, x, y, w, h, fr_col.Id)
            draw_rect(doc, view, x, y, w, h, st_col)

    # --------------------------------------------------------------------------
    # E. WINDOWS (Double Glazing Detail Lines + Circular Tags W1 / W2)
    # --------------------------------------------------------------------------
    for (tag, wx, wy, ww, wh, tx, ty) in WINDOWS:
        draw_rect(doc, view, wx, wy, ww, wh, st_door)
        draw_line(doc, view, wx, wy + wh * 0.32, wx + ww, wy + wh * 0.32, st_furn)
        draw_line(doc, view, wx, wy + wh * 0.68, wx + ww, wy + wh * 0.68, st_furn)
        draw_rect(doc, view, wx, wy, 5, wh, st_door)
        draw_rect(doc, view, wx + ww - 5, wy, 5, wh, st_door)
        draw_circle(doc, view, tx, ty, 14, st_furn)
        draw_text(doc, view, tag, tx, ty + 5, text_type_id)

    # --------------------------------------------------------------------------
    # F. DOORS (Leaves, 90-Degree Swing Arcs, Thresholds & Tags D1-D4)
    # --------------------------------------------------------------------------
    for (tag, hx, hy, dw, c_deg, o_deg, ccw, wt, tx, ty) in DOORS:
        c_rad = math.radians(c_deg)
        o_rad = math.radians(o_deg)
        cx_end = hx + dw * math.cos(c_rad)
        cy_end = hy + dw * math.sin(c_rad)
        ox_end = hx + dw * math.cos(o_rad)
        oy_end = hy + dw * math.sin(o_rad)

        # Threshold dashed line
        draw_line(doc, view, hx, hy, cx_end, cy_end, st_dash)
        # 90-degree swing arc
        draw_arc_deg(doc, view, hx, hy, dw, c_deg, o_deg, ccw, st_furn)
        # Door leaf thickness rectangle (4.5 cm)
        perp = o_rad + (-math.pi / 2.0 if ccw else math.pi / 2.0)
        px = 4.5 * math.cos(perp)
        py = 4.5 * math.sin(perp)
        draw_line(doc, view, hx, hy, ox_end, oy_end, st_door)
        draw_line(doc, view, ox_end, oy_end, ox_end + px, oy_end + py, st_door)
        draw_line(doc, view, ox_end + px, oy_end + py, hx + px, hy + py, st_door)
        draw_line(doc, view, hx + px, hy + py, hx, hy, st_door)
        # Circular Door Tag
        draw_circle(doc, view, tx, ty, 14, st_furn)
        draw_text(doc, view, tag, tx, ty + 5, text_type_id)

    # --------------------------------------------------------------------------
    # G. FURNITURE, MILLWORK & SANITARY FIXTURES (2D DETAIL LINES)
    # --------------------------------------------------------------------------
    if ${includeFurniture ? 'True' : 'False'}:
        # Bedroom 1: Double Bed, Nightstands, TV Console, 3-Bay Wardrobe
        draw_rect(doc, view, 20, 1020, 38, 36, st_furn)   # North Nightstand
        draw_rect(doc, view, 20, 818, 38, 36, st_furn)    # South Nightstand
        draw_rect(doc, view, 20, 860, 186, 152, st_furn)  # Double Bed Frame
        draw_rect(doc, view, 32, 944, 34, 58, st_furn)    # Upper Pillow
        draw_rect(doc, view, 32, 870, 34, 62, st_furn)    # Lower Pillow
        draw_line(doc, view, 74, 1012, 74, 942, st_furn)  # Blanket Fold
        draw_line(doc, view, 74, 942, 106, 876, st_furn)
        draw_line(doc, view, 106, 876, 92, 860, st_furn)
        draw_rect(doc, view, 112, 780, 138, 26, st_furn)  # Bed 1 TV Console
        draw_rect(doc, view, 130, 783, 102, 4, st_furn)   # Bed 1 TV Screen

        # Bedroom 1: 3-Module Built-in Wardrobe along East Wall
        for (yb, yt) in [(978, 1058), (894, 974), (810, 890)]:
            draw_rect(doc, view, 433, yb, 58, yt - yb, st_furn)
            mid_y = (yb + yt) / 2.0
            draw_line(doc, view, 433, yt - 2, 414, mid_y + 6, st_dash)
            draw_line(doc, view, 414, mid_y + 6, 433, mid_y, st_dash)
            draw_line(doc, view, 433, yb + 2, 414, mid_y - 6, st_dash)
            draw_line(doc, view, 414, mid_y - 6, 433, mid_y, st_dash)

        # Living Room: L-Shaped Sectional Sofa, Coffee Table, Rug & Media Wall
        draw_line(doc, view, 24, 764, 274, 764, st_furn)
        draw_line(doc, view, 274, 764, 274, 692, st_furn)
        draw_line(doc, view, 274, 692, 98, 692, st_furn)
        draw_line(doc, view, 98, 692, 98, 468, st_furn)
        draw_line(doc, view, 98, 468, 24, 468, st_furn)
        draw_line(doc, view, 24, 468, 24, 764, st_furn)
        draw_line(doc, view, 42, 478, 42, 746, st_furn)
        draw_line(doc, view, 42, 746, 266, 746, st_furn)
        # Sofa Seat Cushion Dividers
        for sx in [96, 152, 208]:
            draw_rect(doc, view, sx, 694, 56, 50, st_furn)
        draw_rect(doc, view, 44, 692, 52, 52, st_furn)
        for sy_c in [638, 584, 530, 476]:
            draw_rect(doc, view, 44, sy_c, 52, 54, st_furn)
        # Area Rug & Coffee Table
        draw_rect(doc, view, 92, 478, 186, 244, st_hatch)
        draw_rect(doc, view, 140, 520, 54, 96, st_furn)
        # Living Room TV Console (East Hall Spine)
        draw_rect(doc, view, 319, 474, 25, 194, st_furn)
        draw_rect(doc, view, 329, 510, 5, 122, st_furn)

        # Entrance Mechanical Shaft (X) & Coat Cabinet
        draw_line(doc, view, 20, 447, 70, 375, st_furn)
        draw_line(doc, view, 70, 447, 20, 375, st_furn)
        draw_rect(doc, view, 161, 375, 25, 82, st_furn)
        draw_line(doc, view, 167, 375, 167, 457, st_furn)

        # Bathroom / WC & Shower Sanitary Fixtures
        draw_circle(doc, view, 466, 744, 22, st_furn)      # Washbasin Outer
        draw_circle(doc, view, 462, 744, 15, st_furn)      # Washbasin Inner
        draw_line(doc, view, 488, 744, 474, 744, st_furn)  # Basin Faucet
        draw_rect(doc, view, 473, 636, 18, 42, st_furn)    # WC Cistern Tank
        draw_rect(doc, view, 434, 640, 39, 34, st_furn)    # WC Bowl Frame
        draw_circle(doc, view, 451, 657, 12, st_furn)      # WC Bowl Rim
        draw_line(doc, view, 354, 625, 491, 625, st_door)  # Shower Curb Line
        draw_line(doc, view, 354, 622, 491, 622, st_furn)
        draw_line(doc, view, 491, 576, 464, 576, st_furn)  # Shower Arm
        draw_circle(doc, view, 462, 576, 6, st_furn)       # Shower Head

        # Built-in Closet (Bedroom 2) Dashed Double Doors
        draw_line(doc, view, 354, 460, 491, 460, st_furn)
        draw_line(doc, view, 358, 457, 392, 438, st_dash)
        draw_line(doc, view, 392, 438, 422, 457, st_dash)
        draw_line(doc, view, 424, 457, 456, 438, st_dash)
        draw_line(doc, view, 456, 438, 487, 457, st_dash)

        # Bedroom 2: Dresser, Single Bed, Nightstand, Study Desk & Chair
        draw_rect(doc, view, 206, 238, 38, 84, st_furn)    # Bookshelf / Dresser
        draw_rect(doc, view, 206, 24, 85, 182, st_furn)    # Single Bed
        draw_rect(doc, view, 215, 30, 67, 32, st_furn)     # Single Bed Pillow
        draw_line(doc, view, 206, 76, 291, 76, st_furn)    # Bed Blanket Fold
        draw_rect(doc, view, 297, 24, 36, 34, st_furn)     # Nightstand
        draw_rect(doc, view, 425, 24, 66, 144, st_furn)    # Study Desk
        draw_rect(doc, view, 404, 76, 21, 40, st_furn)     # Office Chair Seat
        draw_arc_deg(doc, view, 412, 96, 22, 130, 230, True, st_furn)

    # --------------------------------------------------------------------------
    # H. NATIVE REVIT 2D ASSOCIATIVE DIMENSIONS (Metric cm)
    # --------------------------------------------------------------------------
    if ${includeDimensions ? 'True' : 'False'}:
        doc.Regenerate()
        for (did, orient, x1, y1, x2, y2, offset, disp_val, is_int) in DIMENSIONS:
            try:
                ref_arr = ReferenceArray()
                if orient == "horizontal":
                    dim_y = y1 + offset
                    c1 = draw_line(doc, view, x1, dim_y - 10, x1, dim_y + 10, st_dim)
                    c2 = draw_line(doc, view, x2, dim_y - 10, x2, dim_y + 10, st_dim)
                    ref_arr.Append(c1.GeometryCurve.Reference)
                    ref_arr.Append(c2.GeometryCurve.Reference)
                    dim_line = Line.CreateBound(pt(x1, dim_y), pt(x2, dim_y))
                    doc.Create.NewDimension(view, dim_line, ref_arr)
                else:
                    dim_x = x1 + offset
                    c1 = draw_line(doc, view, dim_x - 10, y1, dim_x + 10, y1, st_dim)
                    c2 = draw_line(doc, view, dim_x - 10, y2, dim_x + 10, y2, st_dim)
                    ref_arr.Append(c1.GeometryCurve.Reference)
                    ref_arr.Append(c2.GeometryCurve.Reference)
                    dim_line = Line.CreateBound(pt(dim_x, y1), pt(dim_x, y2))
                    doc.Create.NewDimension(view, dim_line, ref_arr)
            except Exception:
                pass

    # --------------------------------------------------------------------------
    # I. ROOM ANNOTATIONS, NORTH ARROW, SCALE BAR & TITLE BLOCK
    # --------------------------------------------------------------------------
    for (rid, label_txt, lx, ly) in ROOMS:
        draw_text(doc, view, label_txt, lx, ly, text_type_id)

    # North Arrow Symbol (Bottom-Left)
    draw_circle(doc, view, -68, -76, 16, st_door)
    draw_line(doc, view, -68, -90, -68, -62, st_door)
    draw_line(doc, view, -68, -60, -73, -71, st_door)
    draw_line(doc, view, -68, -60, -63, -71, st_door)
    draw_text(doc, view, "N", -68, -46, text_type_id)

    # Graphic Scale Bar (True 1:100cm -> 0 - 1 - 2 m = 200 cm)
    draw_filled_rect(doc, view, -40, -70, 100, 5, fr_col.Id)
    draw_filled_rect(doc, view, 60, -75, 100, 5, fr_col.Id)
    draw_line(doc, view, -40, -70, 160, -70, st_door)
    draw_text(doc, view, "0", -40, -82, text_type_id)
    draw_text(doc, view, "1", 60, -82, text_type_id)
    draw_text(doc, view, "2 m", 160, -82, text_type_id)

    # Sheet Title Note
    draw_text(doc, view, u"${titleText}", 60, -40, text_type_id)

    if IS_DYNAMO:
        TransactionManager.Instance.TransactionTaskDone()
    else:
        t.Commit()

    # Automatically switch Revit UI to the newly generated 2D Drafting View
    try:
        uidoc.ActiveView = view
    except Exception:
        pass

    OUT = "SUCCESS: Created editable 2D Drafting View '{}' (Scale 1:${safeScale}).".format(view.Name)
    print(OUT)

except Exception as exc:
    if IS_DYNAMO:
        TransactionManager.Instance.ForceCloseTransaction()
    elif t is not None:
        t.RollBack()
    raise RuntimeError("Failed to generate 2D Floor Plan in Revit 2026: {}".format(exc))
`;
}
