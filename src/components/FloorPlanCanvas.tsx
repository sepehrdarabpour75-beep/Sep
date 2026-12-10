import React, { useMemo } from 'react';
import {
  COLUMNS,
  DIMENSIONS,
  DOORS,
  extractCleanWallBoundaryLines,
  formatScaleLabel,
  GRIDS,
  LabelLanguage,
  LayerKey,
  ROOMS,
  TILE_HATCH_RECTS,
  WALLS,
  WINDOWS,
  WOOD_HATCH_RECTS,
} from '../data/floorPlanData';

export interface SelectedElementInfo {
  id: string;
  category: string;
  title: string;
  revitType: string;
  dimensions: string;
  notes?: string;
}

export interface MeasurePoint {
  x: number; // cm (Y-up)
  y: number; // cm (Y-up)
}

interface FloorPlanCanvasProps {
  svgRef?: React.RefObject<SVGSVGElement | null>;
  layers: Record<LayerKey, boolean>;
  thinLines: boolean;
  labelLanguage: LabelLanguage;
  scaleRatio?: number;
  selectedId: string | null;
  onSelectElement: (info: SelectedElementInfo | null) => void;
  measureMode: boolean;
  measurePoints: MeasurePoint[];
  onMeasureClick: (pt: MeasurePoint) => void;
  onCursorMove?: (pt: MeasurePoint | null) => void;
  referenceOpacity: number;
}

// Convert Cartesian Y-up (cm) to SVG Y-down coordinate
const TOP_Y = 1082;
const sy = (y: number) => TOP_Y - y;

export const FLOOR_PLAN_VIEWBOX = {
  x: -110,
  y: -115,
  width: 785,
  height: 1315,
};

function degToRad(deg: number) {
  return (deg * Math.PI) / 180;
}

export const FloorPlanCanvas: React.FC<FloorPlanCanvasProps> = ({
  svgRef,
  layers,
  thinLines,
  labelLanguage,
  scaleRatio = 50,
  selectedId,
  onSelectElement,
  measureMode,
  measurePoints,
  onMeasureClick,
  onCursorMove,
  referenceOpacity,
}) => {
  // Architectural line weights (Revit Plot Weights vs Thin Lines "TL" mode)
  const lw = useMemo(
    () => ({
      wallCut: thinLines ? 0.9 : 2.1,
      colCut: thinLines ? 1.0 : 2.4,
      doorWindow: thinLines ? 0.75 : 1.35,
      furniture: thinLines ? 0.65 : 1.05,
      fine: thinLines ? 0.5 : 0.8,
      dim: thinLines ? 0.6 : 0.95,
      tick: thinLines ? 1.0 : 1.9,
      grid: thinLines ? 0.5 : 0.75,
    }),
    [thinLines]
  );

  const wallBoundaryLines = useMemo(() => extractCleanWallBoundaryLines(WALLS), []);

  // Convert pointer event on SVG to exact cm coordinate (Y-up) with 1 cm snap
  const getPlanPoint = (e: React.MouseEvent<SVGSVGElement>): MeasurePoint | null => {
    const svg = e.currentTarget;
    const pt = svg.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const ctm = svg.getScreenCTM();
    if (!ctm) return null;
    const transformed = pt.matrixTransform(ctm.inverse());
    const cmX = Math.round(transformed.x);
    const cmY = Math.round(TOP_Y - transformed.y);
    return { x: cmX, y: cmY };
  };

  const handleSvgClick = (e: React.MouseEvent<SVGSVGElement>) => {
    if (measureMode) {
      const pt = getPlanPoint(e);
      if (pt) onMeasureClick(pt);
    } else if (e.target === e.currentTarget) {
      onSelectElement(null);
    }
  };

  const handleSvgMove = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!onCursorMove) return;
    const pt = getPlanPoint(e);
    onCursorMove(pt);
  };

  const formatRoomLines = (room: (typeof ROOMS)[number]) => {
    const faLines = room.nameFa.split('\n');
    if (labelLanguage === 'fa') {
      return {
        primary: faLines,
        secondary: room.areaLabel ? [room.areaLabel] : [],
      };
    }
    if (labelLanguage === 'en') {
      return {
        primary: [room.nameEn],
        secondary: room.areaLabel ? [room.areaLabel] : [],
      };
    }
    return {
      primary: faLines,
      secondary: [room.nameEn, ...(room.areaLabel ? [room.areaLabel] : [])],
    };
  };

  // Compute live measurement distance if 2 points exist
  const measureDistanceCm = useMemo(() => {
    if (measurePoints.length !== 2) return null;
    const dx = measurePoints[1].x - measurePoints[0].x;
    const dy = measurePoints[1].y - measurePoints[0].y;
    return Math.sqrt(dx * dx + dy * dy);
  }, [measurePoints]);

  return (
    <svg
      ref={svgRef}
      viewBox={`${FLOOR_PLAN_VIEWBOX.x} ${FLOOR_PLAN_VIEWBOX.y} ${FLOOR_PLAN_VIEWBOX.width} ${FLOOR_PLAN_VIEWBOX.height}`}
      xmlns="http://www.w3.org/2000/svg"
      onClick={handleSvgClick}
      onMouseMove={handleSvgMove}
      onMouseLeave={() => onCursorMove?.(null)}
      className={`w-full h-full select-none bg-white ${
        measureMode ? 'cursor-crosshair' : 'cursor-default'
      }`}
      role="img"
      aria-label={`2D Architectural Ground Floor Plan (1082 by 511 cm outer, 471 cm clear, Scale 1:${scaleRatio})`}
    >
      <defs>
        {/* Vertical Wood Flooring Plank Hatch Pattern (14 cm plank spacing) */}
        <pattern id="pat-wood-planks" width="13" height="40" patternUnits="userSpaceOnUse">
          <line x1="0" y1="0" x2="0" y2="40" stroke="#DFDFDF" strokeWidth="0.7" />
        </pattern>

        {/* Ceramic Bathroom / Shower Square Tile Grid Pattern (28 x 28 cm) */}
        <pattern id="pat-ceramic-tile" width="28" height="28" patternUnits="userSpaceOnUse">
          <path d="M 28 0 L 0 0 0 28" fill="none" stroke="#D1D5DB" strokeWidth="0.75" />
        </pattern>

        {/* Subtle Woven Carpet Texture for Living Room Rug */}
        <pattern id="pat-rug-weave" width="8" height="8" patternUnits="userSpaceOnUse">
          <rect width="8" height="8" fill="#FAFAFA" />
          <circle cx="2" cy="2" r="0.45" fill="#D4D4D8" />
          <circle cx="6" cy="6" r="0.45" fill="#D4D4D8" />
        </pattern>
      </defs>

      {/* White Drafting Paper Field */}
      <rect
        x={FLOOR_PLAN_VIEWBOX.x}
        y={FLOOR_PLAN_VIEWBOX.y}
        width={FLOOR_PLAN_VIEWBOX.width}
        height={FLOOR_PLAN_VIEWBOX.height}
        fill="#FFFFFF"
      />

      {/* Optional Reference Image Calibration Underlay (Web viewer verification only; never exported to Revit/DXF) */}
      {referenceOpacity > 0 && (
        <image
          href="/assets/aistudio/5821138243821441689__1__3331c41c.jpg"
          x={-110}
          y={-115}
          width={785}
          height={1355}
          preserveAspectRatio="xMidYMid meet"
          opacity={referenceOpacity}
          pointerEvents="none"
        />
      )}

      {/* ===================================================================== */}
      {/* LAYER 1: FLOOR HATCH PATTERNS (Wood Planks & Ceramic Tile)            */}
      {/* ===================================================================== */}
      {layers.hatches && (
        <g id="layer-hatches">
          {WOOD_HATCH_RECTS.map((r, idx) => (
            <rect
              key={`wood-${idx}`}
              x={r.x}
              y={sy(r.y + r.h)}
              width={r.w}
              height={r.h}
              fill="url(#pat-wood-planks)"
            />
          ))}
          {TILE_HATCH_RECTS.map((r, idx) => (
            <rect
              key={`tile-${idx}`}
              x={r.x}
              y={sy(r.y + r.h)}
              width={r.w}
              height={r.h}
              fill="url(#pat-ceramic-tile)"
            />
          ))}
        </g>
      )}

      {/* Interactive Room Hit Targets (subtle hover highlight, zero clutter) */}
      <g id="layer-room-hit">
        {ROOMS.map((room) => {
          const isSelected = selectedId === room.id;
          return (
            <rect
              key={room.id}
              x={room.bounds.x}
              y={sy(room.bounds.y + room.bounds.h)}
              width={room.bounds.w}
              height={room.bounds.h}
              fill={isSelected ? 'rgba(15, 82, 186, 0.08)' : 'transparent'}
              stroke={isSelected ? '#0F52BA' : 'none'}
              strokeWidth={isSelected ? 1.8 : 0}
              strokeDasharray={isSelected ? '6 4' : undefined}
              className="transition-colors duration-150 hover:fill-blue-600/5 cursor-pointer"
              onClick={(e) => {
                if (measureMode) return;
                e.stopPropagation();
                onSelectElement({
                  id: room.id,
                  category: 'Architectural Zone / Room',
                  title: `${room.nameEn} (${room.nameFa.replace('\n', ' ')})`,
                  revitType:
                    room.finish === 'tile'
                      ? 'Drafting Filled Region: Ceramic Tile 300×300'
                      : room.finish === 'wood'
                      ? 'Drafting Filled Region: Vertical Wood Strip'
                      : '2D Zone Boundary (Exterior / Millwork)',
                  dimensions: `${room.dimensionsText} · Area: ${room.areaSqm.toFixed(1)} m²`,
                  notes: `Revit Room Code ${room.code}. Editable 2D boundary & TextNote annotation.`,
                });
              }}
            />
          );
        })}
      </g>

      {/* ===================================================================== */}
      {/* LAYER 2: STRUCTURAL GRIDS & PROPERTY/BALCONY DASHED BOUNDARIES        */}
      {/* ===================================================================== */}
      {layers.grids && (
        <g id="layer-grids">
          {/* Pre-entrance recessed setback dashed-dot lines (left & bottom of Pre-entrance) */}
          <polyline
            points={`10,${sy(355)} 10,${sy(10)} 186,${sy(10)}`}
            fill="none"
            stroke="#94A3B8"
            strokeWidth={lw.grid}
            strokeDasharray="10 4 2 4"
          />

          {/* Grid Lines & Bubbles */}
          {GRIDS.map((g) => {
            if (g.axis === 'vertical') {
              return (
                <g key={g.id}>
                  <line
                    x1={g.pos}
                    y1={sy(g.start)}
                    x2={g.pos}
                    y2={sy(g.end)}
                    stroke="#94A3B8"
                    strokeWidth={lw.grid}
                    strokeDasharray="8 4 2 4"
                  />
                  <circle
                    cx={g.pos}
                    cy={sy(g.bubblePos)}
                    r={16}
                    fill="#FFFFFF"
                    stroke="#334155"
                    strokeWidth={lw.dim}
                  />
                  <text
                    x={g.pos}
                    y={sy(g.bubblePos) + 5.5}
                    textAnchor="middle"
                    fontSize="16"
                    fontWeight="500"
                    fill="#0F172A"
                    fontFamily="var(--font-sans)"
                  >
                    {g.label}
                  </text>
                </g>
              );
            }
            return (
              <g key={g.id}>
                <line
                  x1={g.start}
                  y1={sy(g.pos)}
                  x2={g.end}
                  y2={sy(g.pos)}
                  stroke="#94A3B8"
                  strokeWidth={lw.grid}
                  strokeDasharray="8 4 2 4"
                />
                <circle
                  cx={g.bubblePos}
                  cy={sy(g.pos)}
                  r={16}
                  fill="#FFFFFF"
                  stroke="#334155"
                  strokeWidth={lw.dim}
                />
                <text
                  x={g.bubblePos}
                  y={sy(g.pos) + 5.5}
                  textAnchor="middle"
                  fontSize="16"
                  fontWeight="500"
                  fill="#0F172A"
                  fontFamily="var(--font-sans)"
                >
                  {g.label}
                </text>
              </g>
            );
          })}
        </g>
      )}

      {/* ===================================================================== */}
      {/* LAYER 3: FURNITURE, BUILT-IN MILLWORK & CABINETRY                     */}
      {/* ===================================================================== */}
      {layers.furniture && (
        <g id="layer-furniture" stroke="#262626" strokeWidth={lw.furniture} fill="#FFFFFF">
          {/* --- BEDROOM 1: Double Bed (Left Wall) --- */}
          <g>
            {/* Top Nightstand */}
            <rect x={20} y={sy(1056)} width={38} height={36} />
            {/* Bottom Nightstand */}
            <rect x={20} y={sy(854)} width={38} height={36} />
            {/* Bed Frame */}
            <rect x={20} y={sy(1012)} width={186} height={152} rx={4} />
            {/* Headboard Line */}
            <line x1={26} y1={sy(1012)} x2={26} y2={sy(860)} strokeWidth={lw.fine} />
            {/* Upper Pillow */}
            <path
              d={`M 32 ${sy(1002)} Q 49 ${sy(998)} 66 ${sy(1002)} L 66 ${sy(944)} Q 49 ${sy(948)} 32 ${sy(944)} Z`}
              strokeWidth={lw.fine}
            />
            {/* Lower Pillow */}
            <path
              d={`M 32 ${sy(932)} Q 49 ${sy(928)} 66 ${sy(932)} L 66 ${sy(870)} Q 49 ${sy(874)} 32 ${sy(870)} Z`}
              strokeWidth={lw.fine}
            />
            {/* Folded Duvet / Blanket Line */}
            <line x1={74} y1={sy(1012)} x2={74} y2={sy(942)} strokeWidth={lw.fine} />
            <path
              d={`M 74 ${sy(942)} L 106 ${sy(876)} L 92 ${sy(860)}`}
              fill="none"
              strokeWidth={lw.fine}
            />
            <line x1={74} y1={sy(942)} x2={92} y2={sy(860)} strokeWidth={lw.fine} />
          </g>

          {/* --- BEDROOM 1: Wall TV Console (Bottom Partition Wall) --- */}
          <g>
            <rect x={112} y={sy(806)} width={138} height={26} />
            <rect x={130} y={sy(787)} width={102} height={4} fill="#FFFFFF" strokeWidth={lw.fine} />
            <line x1={164} y1={sy(783)} x2={172} y2={sy(780)} strokeWidth={lw.fine} />
            <line x1={198} y1={sy(783)} x2={190} y2={sy(780)} strokeWidth={lw.fine} />
          </g>

          {/* --- BEDROOM 1: 3-Module Built-in Wardrobe (East Wall) --- */}
          <g>
            {[
              { yBot: 978, yTop: 1058 },
              { yBot: 894, yTop: 974 },
              { yBot: 810, yTop: 890 },
            ].map((bay, i) => {
              const midY = (bay.yBot + bay.yTop) / 2;
              return (
                <g key={`wardrobe-bay-${i}`}>
                  {/* Cabinet Box */}
                  <rect x={433} y={sy(bay.yTop)} width={58} height={bay.yTop - bay.yBot} />
                  {/* Inner trim */}
                  <rect
                    x={437}
                    y={sy(bay.yTop - 3)}
                    width={50}
                    height={bay.yTop - bay.yBot - 6}
                    fill="none"
                    strokeWidth={lw.fine * 0.8}
                  />
                  {/* Hanging clothes zig-zag sketch lines */}
                  <polyline
                    points={`444,${sy(bay.yTop - 10)} 482,${sy(bay.yTop - 18)} 444,${sy(bay.yTop - 26)} 482,${sy(bay.yTop - 36)} 444,${sy(bay.yTop - 46)} 482,${sy(bay.yTop - 56)} 444,${sy(bay.yTop - 68)}`}
                    fill="none"
                    stroke="#64748B"
                    strokeWidth={lw.fine * 0.85}
                  />
                  {/* Dashed double-hinged wardrobe doors opening left */}
                  <polyline
                    points={`433,${sy(bay.yTop - 2)} 414,${sy(midY + 6)} 433,${sy(midY)}`}
                    fill="none"
                    stroke="#64748B"
                    strokeWidth={lw.fine * 0.85}
                    strokeDasharray="4 3"
                  />
                  <polyline
                    points={`433,${sy(bay.yBot + 2)} 414,${sy(midY - 6)} 433,${sy(midY)}`}
                    fill="none"
                    stroke="#64748B"
                    strokeWidth={lw.fine * 0.85}
                    strokeDasharray="4 3"
                  />
                </g>
              );
            })}
          </g>

          {/* --- LIVING ROOM: Fringed Area Rug --- */}
          <g>
            <rect
              x={92}
              y={sy(722)}
              width={186}
              height={244}
              fill="url(#pat-rug-weave)"
              stroke="#CBD5E1"
              strokeWidth={lw.fine}
            />
            {/* Decorative carpet fringe along right vertical edge */}
            {Array.from({ length: 48 }).map((_, idx) => {
              const fy = 480 + idx * 5;
              return (
                <line
                  key={`fringe-${idx}`}
                  x1={278}
                  y1={sy(fy)}
                  x2={287}
                  y2={sy(fy)}
                  stroke="#94A3B8"
                  strokeWidth={lw.fine * 0.7}
                />
              );
            })}
          </g>

          {/* --- LIVING ROOM: L-Shaped Sectional Sofa --- */}
          <g>
            {/* Outer L-frame silhouette */}
            <path
              d={`M 24 ${sy(764)} L 274 ${sy(764)} L 274 ${sy(692)} L 98 ${sy(692)} L 98 ${sy(468)} L 24 ${sy(468)} Z`}
              fill="#FFFFFF"
              stroke="#262626"
              strokeWidth={lw.furniture}
            />
            {/* Backrest inner line */}
            <path
              d={`M 42 ${sy(478)} L 42 ${sy(746)} L 266 ${sy(746)}`}
              fill="none"
              stroke="#334155"
              strokeWidth={lw.fine}
            />
            {/* Top arm seat cushions (3 bays) */}
            <rect x={96} y={sy(744)} width={56} height={50} rx={4} strokeWidth={lw.fine} />
            <rect x={152} y={sy(744)} width={56} height={50} rx={4} strokeWidth={lw.fine} />
            <rect x={208} y={sy(744)} width={58} height={50} rx={4} strokeWidth={lw.fine} />
            {/* Corner cushion */}
            <rect x={44} y={sy(744)} width={52} height={52} rx={4} strokeWidth={lw.fine} />
            {/* Left arm seat cushions (4 bays) */}
            <rect x={44} y={sy(692)} width={52} height={54} rx={4} strokeWidth={lw.fine} />
            <rect x={44} y={sy(638)} width={52} height={54} rx={4} strokeWidth={lw.fine} />
            <rect x={44} y={sy(584)} width={52} height={54} rx={4} strokeWidth={lw.fine} />
            <rect x={44} y={sy(530)} width={52} height={54} rx={4} strokeWidth={lw.fine} />
          </g>

          {/* --- LIVING ROOM: Rectangular Coffee Table --- */}
          <rect x={140} y={sy(616)} width={54} height={96} strokeWidth={lw.furniture} />

          {/* --- LIVING ROOM: Wall Media Console & TV (Against Bathroom Spine) --- */}
          <g>
            <rect x={319} y={sy(668)} width={25} height={194} />
            <rect x={329} y={sy(632)} width={5} height={122} strokeWidth={lw.fine} />
            <line x1={334} y1={sy(588)} x2={344} y2={sy(582)} strokeWidth={lw.fine} />
            <line x1={334} y1={sy(554)} x2={344} y2={sy(560)} strokeWidth={lw.fine} />
          </g>

          {/* --- ENTRANCE: Mechanical Shaft Diagonal Cross (X) --- */}
          <g>
            <rect x={20} y={sy(447)} width={50} height={72} fill="#FFFFFF" />
            <line x1={20} y1={sy(447)} x2={70} y2={sy(375)} strokeWidth={lw.furniture} />
            <line x1={70} y1={sy(447)} x2={20} y2={sy(375)} strokeWidth={lw.furniture} />
          </g>

          {/* --- ENTRANCE: Built-in Shoe / Coat Cabinet --- */}
          <g>
            <rect x={161} y={sy(457)} width={25} height={82} />
            <line x1={167} y1={sy(457)} x2={167} y2={sy(375)} strokeWidth={lw.fine} />
          </g>

          {/* --- BUILT-IN CLOSET (کمد دیواری) --- */}
          <g>
            <rect x={354} y={sy(522)} width={137} height={65} fill="#FFFFFF" />
            <line x1={354} y1={sy(460)} x2={491} y2={sy(460)} strokeWidth={lw.fine} />
            {/* Dashed double bi-fold / hinged closet doors opening into Bedroom 2 */}
            <polyline
              points={`358,${sy(457)} 392,${sy(438)} 422,${sy(457)}`}
              fill="none"
              stroke="#64748B"
              strokeWidth={lw.fine}
              strokeDasharray="5 3"
            />
            <polyline
              points={`424,${sy(457)} 456,${sy(438)} 487,${sy(457)}`}
              fill="none"
              stroke="#64748B"
              strokeWidth={lw.fine}
              strokeDasharray="5 3"
            />
          </g>

          {/* --- BEDROOM 2: Dresser, Single Bed, Nightstand, Study Desk & Chair --- */}
          <g>
            {/* Upper-left Bookshelf / Chest of Drawers */}
            <rect x={206} y={sy(322)} width={38} height={84} />
            <line x1={240} y1={sy(322)} x2={240} y2={sy(238)} strokeWidth={lw.fine * 0.8} />

            {/* Single Bed (Headboard at Bottom Wall) */}
            <rect x={206} y={sy(206)} width={85} height={182} rx={3} />
            {/* Pillow at bottom */}
            <path
              d={`M 215 ${sy(62)} Q 248.5 ${sy(66)} 282 ${sy(62)} L 282 ${sy(30)} Q 248.5 ${sy(34)} 215 ${sy(30)} Z`}
              strokeWidth={lw.fine}
            />
            {/* Folded blanket corner */}
            <line x1={206} y1={sy(76)} x2={291} y2={sy(76)} strokeWidth={lw.fine} />
            <path
              d={`M 243 ${sy(76)} L 291 ${sy(108)}`}
              fill="none"
              strokeWidth={lw.fine}
            />

            {/* Small Nightstand next to Single Bed */}
            <rect x={297} y={sy(58)} width={36} height={34} />

            {/* Study Desk against Right Wall */}
            <rect x={425} y={sy(168)} width={66} height={144} />

            {/* Ergonomic Office Chair tucked beside Desk */}
            <g>
              <path
                d={`M 425 ${sy(116)} L 408 ${sy(116)} Q 396 ${sy(96)} 408 ${sy(76)} L 425 ${sy(76)} Z`}
                fill="#FFFFFF"
                strokeWidth={lw.fine}
              />
              {/* Curved chair backrest */}
              <path
                d={`M 405 ${sy(120)} Q 388 ${sy(96)} 405 ${sy(72)}`}
                fill="none"
                strokeWidth={lw.furniture}
              />
              <path
                d={`M 410 ${sy(118)} Q 395 ${sy(96)} 410 ${sy(74)}`}
                fill="none"
                strokeWidth={lw.fine}
              />
            </g>
          </g>
        </g>
      )}

      {/* ===================================================================== */}
      {/* LAYER 4: SANITARY & PLUMBING FIXTURES (Sink, WC, Shower)              */}
      {/* ===================================================================== */}
      {layers.sanitary && (
        <g id="layer-sanitary" stroke="#1E293B" strokeWidth={lw.furniture} fill="#FFFFFF">
          {/* Oval Vanity Washbasin (Upper Right WC Wall) */}
          <g>
            <ellipse cx={466} cy={sy(744)} rx={23} ry={30} />
            <ellipse cx={462} cy={sy(744)} rx={16} ry={22} strokeWidth={lw.fine} />
            {/* Faucet & Drain */}
            <line x1={488} y1={sy(744)} x2={474} y2={sy(744)} strokeWidth={lw.furniture} />
            <circle cx={467} cy={sy(744)} r={2.5} fill="#FFFFFF" strokeWidth={lw.fine} />
            <circle cx={482} cy={sy(752)} r={1.8} fill="#1E293B" />
            <circle cx={482} cy={sy(736)} r={1.8} fill="#1E293B" />
          </g>

          {/* Western Toilet (WC) */}
          <g>
            {/* Tank / Cistern */}
            <rect x={473} y={sy(678)} width={18} height={42} rx={2} />
            {/* Toilet Bowl */}
            <path
              d={`M 473 ${sy(674)} L 448 ${sy(674)} C 425 ${sy(674)} 425 ${sy(640)} 448 ${sy(640)} L 473 ${sy(640)} Z`}
            />
            {/* Inner Rim */}
            <ellipse cx={451} cy={sy(657)} rx={14} ry={11} strokeWidth={lw.fine} />
            {/* Flush Button */}
            <circle cx={482} cy={sy(657)} r={2.2} fill="none" strokeWidth={lw.fine} />
          </g>

          {/* Shower Enclosure Divider Curb (Between WC and Shower) */}
          <g>
            <line x1={354} y1={sy(625)} x2={491} y2={sy(625)} strokeWidth={lw.doorWindow} />
            <line x1={354} y1={sy(622)} x2={491} y2={sy(622)} strokeWidth={lw.fine} />
          </g>

          {/* Shower Head & Wall Mixer Valve */}
          <g>
            <line x1={491} y1={sy(576)} x2={464} y2={sy(576)} strokeWidth={lw.furniture} />
            <circle cx={462} cy={sy(576)} r={6} fill="#FFFFFF" strokeWidth={lw.furniture} />
            {/* Hot & Cold Wall Taps */}
            <line x1={491} y1={sy(586)} x2={483} y2={sy(586)} strokeWidth={lw.fine} />
            <line x1={483} y1={sy(589)} x2={483} y2={sy(583)} strokeWidth={lw.fine} />
            <line x1={491} y1={sy(566)} x2={483} y2={sy(566)} strokeWidth={lw.fine} />
            <line x1={483} y1={sy(569)} x2={483} y2={sy(563)} strokeWidth={lw.fine} />
          </g>
        </g>
      )}

      {/* ===================================================================== */}
      {/* LAYER 5: EXTERIOR & INTERIOR WALLS (Dark Charcoal Poché + Cut Lines)  */}
      {/* ===================================================================== */}
      {layers.walls && (
        <g id="layer-walls">
          {/* Wall interior fills (no internal seam strokes at corners or T-junctions) */}
          {WALLS.map((w) => {
            const isSelected = selectedId === w.id;
            return (
              <rect
                key={w.id}
                x={w.x}
                y={sy(w.y + w.h)}
                width={w.w}
                height={w.h}
                fill={isSelected ? '#DBEAFE' : layers.hatches ? '#4B4B4B' : '#FFFFFF'}
                stroke="none"
                className="cursor-pointer transition-colors duration-150"
                onClick={(e) => {
                  if (measureMode) return;
                  e.stopPropagation();
                  onSelectElement({
                    id: w.id,
                    category: w.category === 'exterior-wall' ? 'Exterior Wall (2D Cut)' : 'Interior Partition (2D Cut)',
                    title: w.label,
                    revitType: w.revitType,
                    dimensions: `${w.w} × ${w.h} cm (Origin X=${w.x}, Y=${w.y} cm)`,
                    notes: 'Uniform 20 cm exterior / 10 cm interior 2D architectural walls with clean joined corners.',
                  });
                }}
              />
            );
          })}
          {/* Crisp continuous joined double-line wall cut outlines */}
          <g pointerEvents="none" stroke="#0F172A" strokeWidth={lw.wallCut} strokeLinecap="square">
            {wallBoundaryLines.map((seg, idx) => (
              <line
                key={`wl-${idx}`}
                x1={seg.x1}
                y1={sy(seg.y1)}
                x2={seg.x2}
                y2={sy(seg.y2)}
              />
            ))}
          </g>
        </g>
      )}

      {/* ===================================================================== */}
      {/* LAYER 6: STRUCTURAL COLUMNS (Solid Black Filled Regions)              */}
      {/* ===================================================================== */}
      {layers.columns && (
        <g id="layer-columns">
          {COLUMNS.map((c) => {
            const isSelected = selectedId === c.id;
            return (
              <rect
                key={c.id}
                x={c.x}
                y={sy(c.y + c.h)}
                width={c.w}
                height={c.h}
                fill={isSelected ? '#0F52BA' : '#000000'}
                stroke="#000000"
                strokeWidth={lw.colCut}
                className="cursor-pointer"
                onClick={(e) => {
                  if (measureMode) return;
                  e.stopPropagation();
                  onSelectElement({
                    id: c.id,
                    category: 'Structural Column (2D Cut)',
                    title: c.label,
                    revitType: c.revitType,
                    dimensions: `${c.w} × ${c.h} cm (Origin X=${c.x}, Y=${c.y} cm)`,
                    notes: 'Generated in Revit 2026 as solid black FilledRegion (ARC-Column-Cut).',
                  });
                }}
              />
            );
          })}
        </g>
      )}

      {/* ===================================================================== */}
      {/* LAYER 7: WINDOWS (Glazing Lines, Sill Frame & Circular Tags W1 / W2)  */}
      {/* ===================================================================== */}
      {layers.windows && (
        <g id="layer-windows">
          {WINDOWS.map((win) => {
            const isSelected = selectedId === win.id;
            const topSvgY = sy(win.y + win.h);
            const mid1 = sy(win.y + win.h * 0.68);
            const mid2 = sy(win.y + win.h * 0.32);
            return (
              <g
                key={win.id}
                className="cursor-pointer"
                onClick={(e) => {
                  if (measureMode) return;
                  e.stopPropagation();
                  onSelectElement({
                    id: win.id,
                    category: `Window (${win.tag})`,
                    title: win.name,
                    revitType: win.revitFamily,
                    dimensions: `Width ${win.w} cm × Wall ${win.h} cm (Sill ${win.sillHeightCm} cm, H ${win.windowHeightCm} cm)`,
                    notes: 'Native 2D double-glazed window Detail Lines + circular Tag.',
                  });
                }}
              >
                {/* White Opening Background */}
                <rect
                  x={win.x}
                  y={topSvgY}
                  width={win.w}
                  height={win.h}
                  fill={isSelected ? '#DBEAFE' : '#FFFFFF'}
                  stroke={isSelected ? '#0F52BA' : '#0F172A'}
                  strokeWidth={lw.doorWindow}
                />
                {/* Double Glazing Mullion Lines */}
                <line
                  x1={win.x}
                  y1={mid1}
                  x2={win.x + win.w}
                  y2={mid1}
                  stroke={isSelected ? '#0F52BA' : '#334155'}
                  strokeWidth={lw.fine}
                />
                <line
                  x1={win.x}
                  y1={mid2}
                  x2={win.x + win.w}
                  y2={mid2}
                  stroke={isSelected ? '#0F52BA' : '#334155'}
                  strokeWidth={lw.fine}
                />
                {/* Frame Jambs */}
                <rect
                  x={win.x}
                  y={topSvgY}
                  width={5}
                  height={win.h}
                  fill="#4B4B4B"
                  stroke="#0F172A"
                  strokeWidth={lw.fine}
                />
                <rect
                  x={win.x + win.w - 5}
                  y={topSvgY}
                  width={5}
                  height={win.h}
                  fill="#4B4B4B"
                  stroke="#0F172A"
                  strokeWidth={lw.fine}
                />
                {/* Circular Window Tag */}
                <circle
                  cx={win.tagX}
                  cy={sy(win.tagY)}
                  r={14}
                  fill="#FFFFFF"
                  stroke={isSelected ? '#0F52BA' : '#334155'}
                  strokeWidth={lw.fine}
                />
                <text
                  x={win.tagX}
                  y={sy(win.tagY) + 4.5}
                  textAnchor="middle"
                  fontSize="13"
                  fontWeight="600"
                  fill={isSelected ? '#0F52BA' : '#0F172A'}
                  fontFamily="var(--font-sans)"
                >
                  {win.tag}
                </text>
              </g>
            );
          })}
        </g>
      )}

      {/* ===================================================================== */}
      {/* LAYER 8: DOORS (Leaves, 90° Swing Arcs, Thresholds & Tags D1–D4)      */}
      {/* ===================================================================== */}
      {layers.doors && (
        <g id="layer-doors">
          {DOORS.map((door) => {
            const isSelected = selectedId === door.id;
            const cRad = degToRad(door.closedAngleDeg);
            const oRad = degToRad(door.openAngleDeg);

            const hx = door.hingeX;
            const hy = door.hingeY;

            // End of closed opening & end of open leaf (in Y-up)
            const closedX = hx + door.width * Math.cos(cRad);
            const closedY = hy + door.width * Math.sin(cRad);
            const openX = hx + door.width * Math.cos(oRad);
            const openY = hy + door.width * Math.sin(oRad);

            // Leaf thickness offset perpendicular to open leaf
            const leafThickness = 4.5;
            const perpAngle = oRad + (door.sweepCCW ? -Math.PI / 2 : Math.PI / 2);
            const px = leafThickness * Math.cos(perpAngle);
            const py = leafThickness * Math.sin(perpAngle);

            // In SVG (Y-down), sweep flag is inverted relative to Y-up Cartesian
            const svgSweep = door.sweepCCW ? 0 : 1;

            return (
              <g
                key={door.id}
                className="cursor-pointer"
                onClick={(e) => {
                  if (measureMode) return;
                  e.stopPropagation();
                  onSelectElement({
                    id: door.id,
                    category: `Door (${door.tag})`,
                    title: `${door.name} (${door.nameFa})`,
                    revitType: door.revitFamily,
                    dimensions: `Leaf Width ${door.width} cm · Wall ${door.wallThickness} cm · 90° Swing`,
                    notes: door.notes,
                  });
                }}
              >
                {/* Threshold dashed line across opening */}
                <line
                  x1={hx}
                  y1={sy(hy)}
                  x2={closedX}
                  y2={sy(closedY)}
                  stroke="#94A3B8"
                  strokeWidth={lw.fine}
                  strokeDasharray="4 4"
                />
                {/* 90-Degree Architectural Swing Arc */}
                <path
                  d={`M ${closedX} ${sy(closedY)} A ${door.width} ${door.width} 0 0 ${svgSweep} ${openX} ${sy(openY)}`}
                  fill={isSelected ? 'rgba(15, 82, 186, 0.10)' : 'none'}
                  stroke={isSelected ? '#0F52BA' : '#334155'}
                  strokeWidth={lw.fine}
                />
                {/* Architectural Door Leaf Panel */}
                <polygon
                  points={`${hx},${sy(hy)} ${openX},${sy(openY)} ${openX + px},${sy(openY + py)} ${hx + px},${sy(hy + py)}`}
                  fill="#FFFFFF"
                  stroke={isSelected ? '#0F52BA' : '#0F172A'}
                  strokeWidth={lw.doorWindow}
                />
                {/* Door Frame Jamb Ticks */}
                <rect
                  x={hx - 2.5}
                  y={sy(hy + door.wallThickness / 2)}
                  width={5}
                  height={door.wallThickness}
                  fill="#0F172A"
                />
                <rect
                  x={closedX - 2.5}
                  y={sy(closedY + door.wallThickness / 2)}
                  width={5}
                  height={door.wallThickness}
                  fill="#0F172A"
                />
                {/* Circular Door Tag */}
                <circle
                  cx={door.tagX}
                  cy={sy(door.tagY)}
                  r={14}
                  fill="#FFFFFF"
                  stroke={isSelected ? '#0F52BA' : '#334155'}
                  strokeWidth={lw.fine}
                />
                <text
                  x={door.tagX}
                  y={sy(door.tagY) + 4.5}
                  textAnchor="middle"
                  fontSize="13"
                  fontWeight="600"
                  fill={isSelected ? '#0F52BA' : '#0F172A'}
                  fontFamily="var(--font-sans)"
                >
                  {door.tag}
                </text>
              </g>
            );
          })}
        </g>
      )}

      {/* ===================================================================== */}
      {/* LAYER 9: METRIC ARCHITECTURAL DIMENSIONS (45° Diagonal Ticks, cm)     */}
      {/* ===================================================================== */}
      {layers.dimensions && (
        <g id="layer-dimensions" stroke="#1E293B" fill="#0F172A">
          {DIMENSIONS.map((dim) => {
            const tickSize = 7;

            if (dim.orientation === 'horizontal') {
              const dimY = dim.y1 + dim.offset;
              const midX = (dim.x1 + dim.x2) / 2;
              const labelW = dim.displayValue.length * 12 + 16;

              return (
                <g key={dim.id}>
                  {/* Witness / Extension lines (if exterior) */}
                  {!dim.isInterior && (
                    <>
                      <line
                        x1={dim.x1}
                        y1={sy(dim.y1)}
                        x2={dim.x1}
                        y2={sy(dimY + Math.sign(dim.offset) * 12)}
                        strokeWidth={lw.fine}
                        stroke="#475569"
                      />
                      <line
                        x1={dim.x2}
                        y1={sy(dim.y2)}
                        x2={dim.x2}
                        y2={sy(dimY + Math.sign(dim.offset) * 12)}
                        strokeWidth={lw.fine}
                        stroke="#475569"
                      />
                    </>
                  )}
                  {/* Main Dimension Line */}
                  <line
                    x1={dim.x1}
                    y1={sy(dimY)}
                    x2={dim.x2}
                    y2={sy(dimY)}
                    strokeWidth={lw.dim}
                  />
                  {/* 45° Architectural Diagonal Slash Ticks */}
                  <line
                    x1={dim.x1 - tickSize}
                    y1={sy(dimY - tickSize)}
                    x2={dim.x1 + tickSize}
                    y2={sy(dimY + tickSize)}
                    strokeWidth={lw.tick}
                  />
                  <line
                    x1={dim.x2 - tickSize}
                    y1={sy(dimY - tickSize)}
                    x2={dim.x2 + tickSize}
                    y2={sy(dimY + tickSize)}
                    strokeWidth={lw.tick}
                  />
                  {/* Clean White Mask behind dimension numeral */}
                  <rect
                    x={midX - labelW / 2}
                    y={sy(dimY) - 12}
                    width={labelW}
                    height={24}
                    fill="#FFFFFF"
                    stroke="none"
                  />
                  <text
                    x={midX}
                    y={sy(dimY) + 7}
                    textAnchor="middle"
                    fontSize={dim.isInterior ? '20' : '22'}
                    fontWeight="400"
                    stroke="none"
                    fill="#111827"
                    fontFamily="var(--font-sans)"
                  >
                    {dim.displayValue}
                  </text>
                </g>
              );
            }

            // Vertical Dimension
            const dimX = dim.x1 + dim.offset;
            const midY = (dim.y1 + dim.y2) / 2;
            const isOverall = dim.id === 'DIM-R-1082';

            return (
              <g key={dim.id}>
                {/* Extension Lines */}
                {!dim.isInterior && (
                  <>
                    <line
                      x1={dim.x1 + 8}
                      y1={sy(dim.y1)}
                      x2={dimX + 14}
                      y2={sy(dim.y1)}
                      strokeWidth={lw.fine}
                      stroke="#475569"
                    />
                    <line
                      x1={dim.x2 + 8}
                      y1={sy(dim.y2)}
                      x2={dimX + 14}
                      y2={sy(dim.y2)}
                      strokeWidth={lw.fine}
                      stroke="#475569"
                    />
                  </>
                )}
                {/* Main Vertical Line */}
                <line
                  x1={dimX}
                  y1={sy(dim.y1)}
                  x2={dimX}
                  y2={sy(dim.y2)}
                  strokeWidth={lw.dim}
                />
                {/* 45° Architectural Diagonal Ticks */}
                <line
                  x1={dimX - tickSize}
                  y1={sy(dim.y1 + tickSize)}
                  x2={dimX + tickSize}
                  y2={sy(dim.y1 - tickSize)}
                  strokeWidth={lw.tick}
                />
                <line
                  x1={dimX - tickSize}
                  y1={sy(dim.y2 + tickSize)}
                  x2={dimX + tickSize}
                  y2={sy(dim.y2 - tickSize)}
                  strokeWidth={lw.tick}
                />
                {/* White Mask & Dimension Text (upright horizontal matching reference!) */}
                <rect
                  x={dimX - 24}
                  y={sy(midY) - 14}
                  width={isOverall ? 58 : 48}
                  height={28}
                  fill="#FFFFFF"
                  stroke="none"
                />
                <text
                  x={dimX + (isOverall ? 4 : 0)}
                  y={sy(midY) + 7}
                  textAnchor="middle"
                  fontSize={dim.isInterior ? '20' : '22'}
                  fontWeight="400"
                  stroke="none"
                  fill="#111827"
                  fontFamily="var(--font-sans)"
                >
                  {dim.displayValue}
                </text>
              </g>
            );
          })}
        </g>
      )}

      {/* ===================================================================== */}
      {/* LAYER 10: ROOM LABELS, AREAS, NORTH ARROW, SCALE BAR & TITLE BLOCK    */}
      {/* ===================================================================== */}
      {layers.annotations && (
        <g id="layer-annotations" pointerEvents="none">
          {/* Room Names & Areas */}
          {ROOMS.map((room) => {
            const { primary, secondary } = formatRoomLines(room);
            const isSmallRoom = room.id === 'ROOM-CLOSET' || room.id === 'ROOM-BALCONY';
            const baseFontSize = isSmallRoom ? 19 : 23;

            return (
              <g key={`label-${room.id}`}>
                {primary.map((line, i) => (
                  <text
                    key={`p-${i}`}
                    x={room.labelX}
                    y={sy(room.labelY) + i * 28}
                    textAnchor="middle"
                    fontSize={baseFontSize}
                    fontWeight="500"
                    fill="#0F172A"
                    fontFamily={
                      labelLanguage === 'en' ? 'var(--font-sans)' : 'var(--font-persian)'
                    }
                  >
                    {line}
                  </text>
                ))}
                {secondary.map((line, j) => (
                  <text
                    key={`s-${j}`}
                    x={room.labelX}
                    y={sy(room.labelY) + primary.length * 28 + j * 22 + 2}
                    textAnchor="middle"
                    fontSize={line.startsWith('A =') ? 21 : 14}
                    fontWeight="400"
                    fill={line.startsWith('A =') ? '#0F172A' : '#475569'}
                    fontFamily="var(--font-sans)"
                  >
                    {line}
                  </text>
                ))}
              </g>
            );
          })}

          {/* Bottom-Left Architectural Title Block, Scale Bar & North Arrow */}
          <g transform={`translate(-92, ${sy(-42)})`}>
            {/* North Arrow */}
            <g transform="translate(24, 16)">
              <text
                x={0}
                y={-22}
                textAnchor="middle"
                fontSize="14"
                fontWeight="600"
                fill="#0F172A"
                fontFamily="var(--font-sans)"
              >
                N
              </text>
              <circle cx={0} cy={0} r={16} fill="#FFFFFF" stroke="#0F172A" strokeWidth={1.4} />
              <line x1={0} y1={14} x2={0} y2={-12} stroke="#0F172A" strokeWidth={1.6} />
              <polygon points="0,-16 -5,-5 5,-5" fill="#0F172A" />
            </g>

            {/* Title Text */}
            <text
              x={252}
              y={-8}
              textAnchor="end"
              fontSize="18"
              fontWeight="600"
              fill="#0F172A"
              fontFamily={labelLanguage === 'en' ? 'var(--font-sans)' : 'var(--font-persian)'}
            >
              {labelLanguage === 'en' ? 'Preliminary Plan' : 'پلان اولیه'}
            </text>

            {/* Graphic Scale Bar (True Metric 1:100cm -> 0 - 1 - 2 m = 200 cm) */}
            <g transform="translate(52, 6)">
              {/* Segment 1: 0 to 1 m (100 cm exact) */}
              <rect x={0} y={0} width={100} height={4.5} fill="#0F172A" />
              {/* Segment 2: 1 to 2 m (100 cm exact) */}
              <rect x={100} y={4.5} width={100} height={4.5} fill="#0F172A" />
              {/* Baseline */}
              <line x1={0} y1={4.5} x2={200} y2={4.5} stroke="#0F172A" strokeWidth={1.2} />
              <text x={0} y={24} fontSize="13" fill="#0F172A" fontFamily="var(--font-sans)">
                0
              </text>
              <text
                x={100}
                y={24}
                textAnchor="middle"
                fontSize="13"
                fill="#0F172A"
                fontFamily="var(--font-sans)"
              >
                1
              </text>
              <text
                x={200}
                y={24}
                textAnchor="middle"
                fontSize="13"
                fill="#0F172A"
                fontFamily="var(--font-sans)"
              >
                2 m
              </text>
              {/* Scale Label */}
              <text
                x={200}
                y={44}
                textAnchor="end"
                fontSize="14"
                fontWeight="500"
                fill="#0F172A"
                fontFamily={labelLanguage === 'en' ? 'var(--font-sans)' : 'var(--font-persian)'}
              >
                {formatScaleLabel(scaleRatio, labelLanguage)}
              </text>
            </g>
          </g>
        </g>
      )}

      {/* ===================================================================== */}
      {/* INTERACTIVE 2D DISTANCE MEASUREMENT OVERLAY                           */}
      {/* ===================================================================== */}
      {measurePoints.length > 0 && (
        <g id="layer-measure" pointerEvents="none">
          {measurePoints.map((pt, idx) => (
            <g key={`mp-${idx}`}>
              <circle
                cx={pt.x}
                cy={sy(pt.y)}
                r={6}
                fill="#0F52BA"
                stroke="#FFFFFF"
                strokeWidth={2}
              />
            </g>
          ))}
          {measurePoints.length === 2 && measureDistanceCm !== null && (
            <>
              <line
                x1={measurePoints[0].x}
                y1={sy(measurePoints[0].y)}
                x2={measurePoints[1].x}
                y2={sy(measurePoints[1].y)}
                stroke="#0F52BA"
                strokeWidth={2.2}
                strokeDasharray="6 4"
              />
              <g
                transform={`translate(${(measurePoints[0].x + measurePoints[1].x) / 2}, ${
                  sy((measurePoints[0].y + measurePoints[1].y) / 2) - 18
                })`}
              >
                <rect
                  x={-64}
                  y={-14}
                  width={128}
                  height={26}
                  rx={4}
                  fill="#0F172A"
                />
                <text
                  x={0}
                  y={4}
                  textAnchor="middle"
                  fontSize="13"
                  fontWeight="600"
                  fill="#FFFFFF"
                  fontFamily="var(--font-mono)"
                >
                  {measureDistanceCm.toFixed(1)} cm ({(measureDistanceCm / 100).toFixed(2)} m)
                </text>
              </g>
            </>
          )}
        </g>
      )}
    </svg>
  );
};
