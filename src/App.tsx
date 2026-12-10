import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  Columns2,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileCode2,
  FileOutput,
  Layers,
  Maximize2,
  Printer,
  RotateCcw,
  Ruler,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  FloorPlanCanvas,
  MeasurePoint,
  SelectedElementInfo,
} from './components/FloorPlanCanvas';
import { RevitScriptPanel } from './components/RevitScriptPanel';
import { SchedulesPanel } from './components/SchedulesPanel';
import {
  ARCHITECTURAL_SCALES,
  formatScaleLabel,
  LAYER_DEFINITIONS,
  LabelLanguage,
  LayerKey,
  toPersianDigits,
} from './data/floorPlanData';
import { DxfScaleMode, generateArchitecturalDxf } from './generators/dxfExporter';
import { generateRevit2026DynamoGraph } from './generators/dynamoExporter';
import { generateRevit2026PythonScript } from './generators/revit2026Script';

type ActiveTab = 'plan' | 'revit' | 'schedules';

const DEFAULT_LAYERS: Record<LayerKey, boolean> = {
  walls: true,
  columns: true,
  grids: true,
  doors: true,
  windows: true,
  furniture: true,
  sanitary: true,
  hatches: false,
  dimensions: true,
  annotations: true,
};

interface ExportedFileState {
  filename: string;
  url: string;
  content: string;
  sizeKb: string;
}

function createDownloadAndTrigger(
  content: string,
  filename: string,
  mimeType: string
): ExportedFileState {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);

  return {
    filename,
    url,
    content,
    sizeKb: (blob.size / 1024).toFixed(1),
  };
}

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('plan');
  const [layers, setLayers] = useState<Record<LayerKey, boolean>>(DEFAULT_LAYERS);
  const [thinLines, setThinLines] = useState(false);
  const [labelLanguage, setLabelLanguage] = useState<LabelLanguage>('fa');
  const [exportScale, setExportScale] = useState<number>(50);
  const [dxfScaleMode, setDxfScaleMode] = useState<DxfScaleMode>('paper');
  const [selectedElement, setSelectedElement] = useState<SelectedElementInfo | null>(null);

  // Viewport Pan & Zoom
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const dragStartRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);

  // Reference Comparison & Measurement
  const [sideBySide, setSideBySide] = useState(false);
  const [referenceOpacity, setReferenceOpacity] = useState(0);
  const [measureMode, setMeasureMode] = useState(false);
  const [measurePoints, setMeasurePoints] = useState<MeasurePoint[]>([]);
  const [cursorPt, setCursorPt] = useState<MeasurePoint | null>(null);

  // Export state & fallback bar (ensures downloads work even in strict sandboxed iframes)
  const [lastExport, setLastExport] = useState<ExportedFileState | null>(null);
  const [copiedExport, setCopiedExport] = useState(false);
  const [pendingSvgExport, setPendingSvgExport] = useState(false);
  const [pendingPrintOpen, setPendingPrintOpen] = useState(false);
  const [printModalOpen, setPrintModalOpen] = useState(false);
  const [printPngUrl, setPrintPngUrl] = useState<string | null>(null);
  const [printHtmlUrl, setPrintHtmlUrl] = useState<string | null>(null);
  const [printPreparing, setPrintPreparing] = useState(false);
  const [revitModalOpen, setRevitModalOpen] = useState(false);

  const svgRef = useRef<SVGSVGElement | null>(null);

  // Revoke previous object URL cleanly when replaced or unmounted
  useEffect(() => {
    return () => {
      if (lastExport?.url) {
        URL.revokeObjectURL(lastExport.url);
      }
    };
  }, [lastExport]);

  useEffect(() => {
    return () => {
      if (printPngUrl) URL.revokeObjectURL(printPngUrl);
      if (printHtmlUrl) URL.revokeObjectURL(printHtmlUrl);
    };
  }, [printPngUrl, printHtmlUrl]);

  const handleToggleLayer = (key: LayerKey) => {
    setLayers((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleSetAllLayers = (value: boolean) => {
    setLayers({
      walls: value,
      columns: value,
      grids: value,
      doors: value,
      windows: value,
      furniture: value,
      sanitary: value,
      hatches: value,
      dimensions: value,
      annotations: value,
    });
  };

  const handleShellOnly = () => {
    setLayers({
      walls: true,
      columns: true,
      grids: true,
      doors: true,
      windows: true,
      furniture: false,
      sanitary: false,
      hatches: false,
      dimensions: true,
      annotations: true,
    });
  };

  const handleResetView = useCallback(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, []);

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (sideBySide) return;
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.12 : 0.89;
    setZoom((z) => Math.min(4, Math.max(0.55, Number((z * factor).toFixed(2)))));
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (measureMode || sideBySide || e.button !== 0) return;
    setIsDragging(true);
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      panX: pan.x,
      panY: pan.y,
    };
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isDragging || !dragStartRef.current) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    setPan({
      x: dragStartRef.current.panX + dx,
      y: dragStartRef.current.panY + dy,
    });
  };

  const handleMouseUp = () => {
    setIsDragging(false);
    dragStartRef.current = null;
  };

  const handleMeasureClick = (pt: MeasurePoint) => {
    setMeasurePoints((prev) => {
      if (prev.length >= 2) return [pt];
      return [...prev, pt];
    });
  };

  const runExport = useCallback((content: string, filename: string, mimeType: string) => {
    const exported = createDownloadAndTrigger(content, filename, mimeType);
    setCopiedExport(false);
    setLastExport(exported);
  }, []);

  const handleDownloadPy = (
    customScript?: string,
    filename?: string
  ) => {
    const finalName = filename ?? `GroundFloor2D_Revit2026_1to${exportScale}_script.py`;
    const script =
      customScript ??
      generateRevit2026PythonScript({
        labelLanguage,
        viewName: `Ground Floor Plan - 2D Architectural (1-${exportScale})`,
        scaleRatio: exportScale,
        includeFurniture: layers.furniture || layers.sanitary,
        includeHatches: layers.hatches,
        includeDimensions: layers.dimensions,
        includeColumns: layers.columns,
        includeGrids: layers.grids,
      });
    runExport(script, finalName, 'application/octet-stream');
  };

  const handleDownloadDxf = () => {
    const dxf = generateArchitecturalDxf(labelLanguage, {
      includeColumns: layers.columns,
      includeGrids: layers.grids,
      scaleRatio: exportScale,
      scaleMode: dxfScaleMode,
    });
    const modeTag = dxfScaleMode === 'paper' ? `Paper1to${exportScale}` : `Model1to1_Scale${exportScale}`;
    runExport(dxf, `GroundFloor2D_${modeTag}.dxf`, 'application/octet-stream');
  };

  const handleDownloadDyn = () => {
    const dyn = generateRevit2026DynamoGraph({
      labelLanguage,
      viewName: `Ground Floor Plan - 2D Architectural (1-${exportScale})`,
      scaleRatio: exportScale,
      includeFurniture: layers.furniture || layers.sanitary,
      includeHatches: layers.hatches,
      includeDimensions: layers.dimensions,
      includeColumns: layers.columns,
      includeGrids: layers.grids,
    });
    runExport(dyn, `PlanAvalieh_2D_Revit2026_1to${exportScale}.dyn`, 'application/json;charset=utf-8');
  };

  const exportSvgNow = useCallback(() => {
    if (!svgRef.current) return false;
    const clone = svgRef.current.cloneNode(true) as SVGSVGElement;
    // True physical millimeter output based on selected architectural scale (viewBox = 785 x 1315 cm)
    const widthMm = (7850 / exportScale).toFixed(1);
    const heightMm = (13150 / exportScale).toFixed(1);
    clone.setAttribute('width', `${widthMm}mm`);
    clone.setAttribute('height', `${heightMm}mm`);
    const serializer = new XMLSerializer();
    const svgString = `<?xml version="1.0" encoding="UTF-8"?>\n${serializer.serializeToString(clone)}`;
    runExport(
      svgString,
      `GroundFloor2D_1082x511cm_Scale1to${exportScale}.svg`,
      'image/svg+xml;charset=utf-8'
    );
    return true;
  }, [exportScale, runExport]);

  const handleDownloadSvg = () => {
    if (!exportSvgNow()) {
      setPendingSvgExport(true);
      setActiveTab('plan');
    }
  };

  useEffect(() => {
    if (pendingSvgExport && activeTab === 'plan') {
      const id = requestAnimationFrame(() => {
        if (exportSvgNow()) {
          setPendingSvgExport(false);
        }
      });
      return () => cancelAnimationFrame(id);
    }
  }, [pendingSvgExport, activeTab, exportSvgNow]);

  const handleCopyLastExport = async () => {
    if (!lastExport) return;
    try {
      await navigator.clipboard.writeText(lastExport.content);
      setCopiedExport(true);
      setTimeout(() => setCopiedExport(false), 2000);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = lastExport.content;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopiedExport(true);
      setTimeout(() => setCopiedExport(false), 2000);
    }
  };

  const buildStandaloneSvgString = useCallback(() => {
    if (!svgRef.current) return null;
    const clone = svgRef.current.cloneNode(true) as SVGSVGElement;
    clone.setAttribute('width', '785');
    clone.setAttribute('height', '1315');
    // Inline computed font families so standalone SVG/PNG renders Persian & Latin crisply
    clone.querySelectorAll('text').forEach((el) => {
      const ff = el.getAttribute('font-family') || '';
      if (ff.includes('persian')) {
        el.setAttribute('font-family', 'Vazirmatn, Tahoma, Arial, sans-serif');
      } else if (ff.includes('mono')) {
        el.setAttribute('font-family', 'IBM Plex Mono, Consolas, monospace');
      } else {
        el.setAttribute('font-family', 'Plus Jakarta Sans, Tahoma, Arial, sans-serif');
      }
    });
    const serializer = new XMLSerializer();
    return `<?xml version="1.0" encoding="UTF-8"?>\n${serializer.serializeToString(clone)}`;
  }, []);

  const preparePrintAssets = useCallback(() => {
    const svgStr = buildStandaloneSvgString();
    if (!svgStr) return false;

    setPrintPreparing(true);
    setPrintModalOpen(true);

    // 1. Build self-contained Printable HTML Sheet sized to exact physical scale (mm)
    const widthMm = (7850 / exportScale).toFixed(1);
    const heightMm = (13150 / exportScale).toFixed(1);
    const pageFormat =
      exportScale <= 20 ? 'A1 portrait' : exportScale <= 35 ? 'A2 portrait' : 'A4 portrait';
    const scaleFa = formatScaleLabel(exportScale, 'fa');
    const printableHtml = `<!doctype html>
<html lang="fa">
<head>
  <meta charset="UTF-8" />
  <title>پلان اولیه - ${scaleFa}</title>
  <link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;600&family=Plus+Jakarta+Sans:wght@400;600&family=Vazirmatn:wght@400;500;600;700&display=swap" rel="stylesheet" />
  <style>
    @page { size: ${pageFormat}; margin: 8mm; }
    * { box-sizing: border-box; }
    body { margin: 0; padding: 16px; background: #f1f5f9; font-family: Vazirmatn, Tahoma, sans-serif; display: flex; flex-direction: column; align-items: center; }
    .bar { margin-bottom: 14px; display: flex; gap: 10px; align-items: center; }
    .btn { padding: 8px 18px; border: none; border-radius: 6px; background: #0f52ba; color: #fff; font-family: inherit; font-size: 13px; font-weight: 600; cursor: pointer; }
    .meta { font-size: 12px; color: #475569; }
    .sheet { background: #fff; padding: 6mm; box-shadow: 0 2px 12px rgba(0,0,0,0.08); display: flex; align-items: center; justify-content: center; }
    .sheet svg { width: ${widthMm}mm; height: ${heightMm}mm; }
    @media print {
      body { background: #fff; padding: 0; }
      .bar { display: none !important; }
      .sheet { box-shadow: none; padding: 0; }
    }
  </style>
</head>
<body>
  <div class="bar">
    <button class="btn" onclick="window.print()">چاپ / ذخیره PDF (${scaleFa})</button>
    <span class="meta">ابعاد چاپی دقیق: ${widthMm} × ${heightMm} میلی‌متر</span>
  </div>
  <div class="sheet">${svgStr}</div>
  <script>window.addEventListener('load', function(){ setTimeout(function(){ window.print(); }, 450); });</script>
</body>
</html>`;
    const htmlBlob = new Blob([printableHtml], { type: 'text/html;charset=utf-8' });
    setPrintHtmlUrl(URL.createObjectURL(htmlBlob));

    // 2. Render crisp high-res PNG (1570 x 2630 px) for instant image printing
    const svgBlob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
    const svgUrl = URL.createObjectURL(svgBlob);
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 1570;
      canvas.height = 2630;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        canvas.toBlob((pngBlob) => {
          if (pngBlob) {
            setPrintPngUrl(URL.createObjectURL(pngBlob));
          }
          setPrintPreparing(false);
        }, 'image/png');
      } else {
        setPrintPreparing(false);
      }
      URL.revokeObjectURL(svgUrl);
    };
    img.onerror = () => {
      URL.revokeObjectURL(svgUrl);
      setPrintPreparing(false);
    };
    img.src = svgUrl;

    return true;
  }, [buildStandaloneSvgString, exportScale]);

  const handlePrint = () => {
    if (!preparePrintAssets()) {
      setPendingPrintOpen(true);
      setActiveTab('plan');
    }
  };

  useEffect(() => {
    if (pendingPrintOpen && activeTab === 'plan') {
      const id = requestAnimationFrame(() => {
        if (preparePrintAssets()) {
          setPendingPrintOpen(false);
        }
      });
      return () => cancelAnimationFrame(id);
    }
  }, [pendingPrintOpen, activeTab, preparePrintAssets]);

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F5F7] text-slate-900">
      {/* ===================================================================== */}
      {/* TOP BAR CONTRACT: 3 Clean Zones Separated by gap-8                    */}
      {/* ===================================================================== */}
      <header className="no-print h-14 px-6 bg-white border-b border-slate-200 flex items-center justify-between gap-8 shrink-0 z-20">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => setActiveTab('plan')}
          className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
        >
          ArchDraft 2D
        </button>

        {/* Zone 2: Concise Single-Line Navigation Links */}
        <nav className="flex items-center gap-6 text-sm font-medium" aria-label="Workspace sections">
          {(
            [
              { id: 'plan', label: '2D Floor Plan' },
              { id: 'revit', label: 'Revit 2026 Script' },
              { id: 'schedules', label: 'Schedules & CAD' },
            ] as const
          ).map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`py-4 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'border-[#0F52BA] text-slate-900 font-semibold'
                    : 'border-transparent text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single Primary Action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={() => setRevitModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#0F52BA] hover:bg-blue-800 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FileCode2 className="w-3.5 h-3.5" />
            <span className="font-persian">خروجی برای رویت 2026</span>
          </button>
        </div>
      </header>

      {/* ===================================================================== */}
      {/* VIEW 1: INTERACTIVE 2D ARCHITECTURAL DRAFTING STUDIO                  */}
      {/* ===================================================================== */}
      {activeTab === 'plan' && (
        <div className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden">
          {/* Left Drafting Layers & Inspector Sidebar */}
          <aside className="no-print w-full lg:w-[280px] bg-white border-b lg:border-b-0 lg:border-r border-slate-200 flex flex-col shrink-0 overflow-y-auto">
            {/* Project Meta Summary (Unboxed Typography) */}
            <div className="p-4 border-b border-slate-200">
              <h1 className="text-sm font-semibold text-slate-900">
                Ground Floor Architectural Plan
              </h1>
              <p className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
                1082 × 511 cm (471 clear) · Scale 1:{exportScale} · Pure 2D
              </p>
            </div>

            {/* Revit 2D Layer Visibility Controls */}
            <div className="p-4 border-b border-slate-200 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                  <Layers className="w-3.5 h-3.5 text-slate-500" />
                  Revit 2D Categories
                </div>
                <div className="flex items-center gap-2 text-[11px]">
                  <button
                    type="button"
                    onClick={() => handleSetAllLayers(true)}
                    className="text-blue-700 hover:underline cursor-pointer"
                  >
                    All
                  </button>
                  <span className="text-slate-300">/</span>
                  <button
                    type="button"
                    onClick={handleShellOnly}
                    className="text-slate-600 hover:text-slate-900 hover:underline cursor-pointer"
                  >
                    Shell
                  </button>
                </div>
              </div>

              <div className="space-y-1">
                {LAYER_DEFINITIONS.map((layer) => {
                  const active = layers[layer.key];
                  return (
                    <button
                      key={layer.key}
                      type="button"
                      onClick={() => handleToggleLayer(layer.key)}
                      className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded text-left text-xs transition-colors cursor-pointer ${
                        active
                          ? 'bg-slate-50 text-slate-900 hover:bg-slate-100'
                          : 'text-slate-400 hover:bg-slate-50'
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-[2px] border border-slate-300 shrink-0"
                          style={{ backgroundColor: active ? layer.swatch : 'transparent' }}
                        />
                        <span className="truncate">{layer.name}</span>
                      </span>
                      <span className="flex items-center gap-2 shrink-0">
                        <span className="font-mono text-[10px] text-slate-400 tabular-nums">
                          {layer.lineWeightMm}
                        </span>
                        {active ? (
                          <Eye className="w-3.5 h-3.5 text-slate-500" />
                        ) : (
                          <EyeOff className="w-3.5 h-3.5 text-slate-300" />
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Reference Verification Controls */}
            <div className="p-4 border-b border-slate-200 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-800">
                  Reference Verification
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setSideBySide((v) => !v);
                    handleResetView();
                  }}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium rounded border transition-colors cursor-pointer ${
                    sideBySide
                      ? 'bg-blue-50 border-blue-200 text-blue-800'
                      : 'bg-white border-slate-200 text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Columns2 className="w-3 h-3" />
                  {sideBySide ? 'Exit Split' : 'Side-by-Side'}
                </button>
              </div>

              <div>
                <div className="flex items-center justify-between text-[11px] text-slate-600 mb-1">
                  <span>Overlay Reference Underlay</span>
                  <span className="font-mono tabular-nums">
                    {Math.round(referenceOpacity * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={0.7}
                  step={0.05}
                  value={referenceOpacity}
                  onChange={(e) => setReferenceOpacity(parseFloat(e.target.value))}
                  className="w-full accent-[#0F52BA] cursor-pointer"
                />
                <p className="mt-1 text-[11px] text-slate-400 leading-snug">
                  Web inspection overlay only. Never embedded in Revit `.py` or `.dxf` exports.
                </p>
              </div>
            </div>

            {/* Selected 2D Element Inspector */}
            <div className="p-4 flex-1">
              <h2 className="text-xs font-semibold text-slate-800 mb-2">
                Element Properties
              </h2>
              {selectedElement ? (
                <div className="space-y-2 text-xs">
                  <div className="text-[11px] font-medium text-blue-700">
                    {selectedElement.category}
                  </div>
                  <div className="font-semibold text-slate-900">{selectedElement.title}</div>
                  <div className="pt-1.5 border-t border-slate-100 space-y-1.5">
                    <div>
                      <span className="block text-[11px] text-slate-400">Revit 2D Type</span>
                      <span className="font-mono text-[11px] text-slate-700">
                        {selectedElement.revitType}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[11px] text-slate-400">Geometry</span>
                      <span className="font-mono tabular-nums text-[11px] text-slate-700">
                        {selectedElement.dimensions}
                      </span>
                    </div>
                    {selectedElement.notes && (
                      <div>
                        <span className="block text-[11px] text-slate-400">Drafting Notes</span>
                        <span className="text-[11px] text-slate-600 leading-relaxed">
                          {selectedElement.notes}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <p className="text-xs text-slate-500 leading-relaxed">
                  Click any room, wall, column, door, or window on the 2D plan to inspect its metric coordinates and Revit 2026 element mapping.
                </p>
              )}
            </div>
          </aside>

          {/* Main Drafting Viewport Area */}
          <main className="flex-1 flex flex-col min-w-0 min-h-0">
            {/* Workspace Drafting Toolbar */}
            <div className="no-print px-4 py-2 bg-white border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 shrink-0">
              {/* Left Group: Zoom + Thin Lines + Measure */}
              <div className="flex items-center gap-2 flex-wrap">
                <div className="inline-flex items-center border border-slate-200 rounded-md bg-white overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setZoom((z) => Math.max(0.55, Number((z - 0.15).toFixed(2))))}
                    title="Zoom Out"
                    className="px-2 py-1.5 text-slate-600 hover:bg-slate-50 hover:text-slate-900 cursor-pointer"
                  >
                    <ZoomOut className="w-3.5 h-3.5" />
                  </button>
                  <span className="px-2.5 py-1 text-xs font-mono tabular-nums text-slate-700 border-x border-slate-200 min-w-[54px] text-center">
                    {Math.round(zoom * 100)}%
                  </span>
                  <button
                    type="button"
                    onClick={() => setZoom((z) => Math.min(4, Number((z + 0.15).toFixed(2))))}
                    title="Zoom In"
                    className="px-2 py-1.5 text-slate-600 hover:bg-slate-50 hover:text-slate-900 cursor-pointer"
                  >
                    <ZoomIn className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={handleResetView}
                    title="Fit Sheet to Viewport"
                    className="px-2 py-1.5 text-slate-600 hover:bg-slate-50 hover:text-slate-900 border-l border-slate-200 cursor-pointer"
                  >
                    <Maximize2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setThinLines((v) => !v)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap cursor-pointer ${
                    thinLines
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  Thin Lines (TL)
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const nextVisible = !(layers.columns || layers.grids);
                    setLayers((prev) => ({
                      ...prev,
                      columns: nextVisible,
                      grids: nextVisible,
                    }));
                  }}
                  title="Show or hide structural columns and grid axes (A–E, 1–3)"
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap cursor-pointer ${
                    !(layers.columns || layers.grids)
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {layers.columns || layers.grids ? (
                    <EyeOff className="w-3.5 h-3.5" />
                  ) : (
                    <Eye className="w-3.5 h-3.5" />
                  )}
                  <span className={labelLanguage === 'fa' ? 'font-persian' : ''}>
                    {layers.columns || layers.grids
                      ? labelLanguage === 'en'
                        ? 'Hide Columns & Axes (A–E)'
                        : 'حذف ستون و آکس (A–E)'
                      : labelLanguage === 'en'
                      ? 'Show Columns & Axes (A–E)'
                      : 'نمایش ستون و آکس (A–E)'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMeasureMode((m) => !m);
                    setMeasurePoints([]);
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap cursor-pointer ${
                    measureMode
                      ? 'bg-[#0F52BA] text-white border-[#0F52BA]'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <Ruler className="w-3.5 h-3.5" />
                  {measureMode ? 'Measuring (Click 2 pts)' : 'Measure'}
                </button>

                {measurePoints.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setMeasurePoints([])}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs text-slate-600 hover:text-slate-900 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Clear
                  </button>
                )}
              </div>

              {/* Right Group: Scale Selector + Label Language + Quick Exports */}
              <div className="flex items-center gap-2 flex-wrap">
                <label className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-slate-50 border border-slate-200 rounded-md text-xs text-slate-700">
                  <span className={labelLanguage === 'en' ? 'font-medium' : 'font-persian font-medium'}>
                    {labelLanguage === 'en' ? 'Scale' : 'مقیاس'}
                  </span>
                  <select
                    aria-label="Export Architectural Scale"
                    value={ARCHITECTURAL_SCALES.includes(exportScale as (typeof ARCHITECTURAL_SCALES)[number]) ? exportScale : 'custom'}
                    onChange={(e) => {
                      const val = parseInt(e.target.value, 10);
                      if (!Number.isNaN(val)) setExportScale(val);
                    }}
                    className="bg-transparent font-mono font-semibold text-slate-900 focus:outline-none cursor-pointer"
                  >
                    {ARCHITECTURAL_SCALES.map((s) => (
                      <option key={s} value={s}>
                        1:{s}
                      </option>
                    ))}
                    {!ARCHITECTURAL_SCALES.includes(exportScale as (typeof ARCHITECTURAL_SCALES)[number]) && (
                      <option value="custom">1:{exportScale}</option>
                    )}
                  </select>
                </label>

                <div className="inline-flex items-center p-0.5 bg-slate-100 rounded-md border border-slate-200">
                  {(
                    [
                      { id: 'fa', label: 'FA' },
                      { id: 'en', label: 'EN' },
                      { id: 'bilingual', label: 'FA/EN' },
                    ] as const
                  ).map((lang) => (
                    <button
                      key={lang.id}
                      type="button"
                      onClick={() => setLabelLanguage(lang.id)}
                      className={`px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer ${
                        labelLanguage === lang.id
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {lang.label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={handleDownloadDxf}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                >
                  <FileOutput className="w-3.5 h-3.5" />
                  Export DXF
                </button>

                <button
                  type="button"
                  onClick={handleDownloadSvg}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  SVG
                </button>

                <button
                  type="button"
                  onClick={handlePrint}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Print
                </button>
              </div>
            </div>

            {/* Canvas Stage */}
            <div
              onWheel={handleWheel}
              onMouseDown={handleMouseDown}
              onMouseMove={handleMouseMove}
              onMouseUp={handleMouseUp}
              onMouseLeave={handleMouseUp}
              className={`flex-1 relative overflow-hidden bg-[#E9EDF2] flex items-center justify-center p-4 md:p-6 ${
                !measureMode && !sideBySide
                  ? isDragging
                    ? 'cursor-grabbing'
                    : 'cursor-grab'
                  : ''
              }`}
            >
              {sideBySide ? (
                <div className="w-full h-full max-w-6xl grid grid-cols-1 md:grid-cols-2 gap-6 items-center justify-items-center overflow-auto py-2">
                  {/* Original Reference Drawing */}
                  <div className="w-full max-w-[520px] bg-white border border-slate-300 shadow-xs p-3 flex flex-col">
                    <div className="pb-2 mb-2 border-b border-slate-100 flex items-center justify-between text-xs text-slate-600">
                      <span className="font-medium text-slate-900">Reference Floor Plan Image</span>
                      <span className="font-mono text-[11px] text-slate-400">Original Source</span>
                    </div>
                    <img
                      src="/assets/aistudio/5821138243821441689__1__3331c41c.jpg"
                      alt="Reference architectural floor plan"
                      referrerPolicy="no-referrer"
                      className="w-full h-auto object-contain max-h-[72vh]"
                    />
                  </div>

                  {/* Recreated 2D CAD Vector Drawing */}
                  <div className="print-sheet-only w-full max-w-[520px] bg-white border border-slate-300 shadow-xs p-3 flex flex-col">
                    <div className="no-print pb-2 mb-2 border-b border-slate-100 flex items-center justify-between text-xs text-slate-600">
                      <span className="font-medium text-slate-900">
                        Recreated 2D Revit Vector Plan
                      </span>
                      <span className="font-mono text-[11px] text-blue-700">
                        Editable 1:{exportScale} CAD
                      </span>
                    </div>
                    <div className="w-full aspect-[785/1315] max-h-[72vh] mx-auto">
                      <FloorPlanCanvas
                        svgRef={svgRef}
                        layers={layers}
                        thinLines={thinLines}
                        labelLanguage={labelLanguage}
                        scaleRatio={exportScale}
                        selectedId={selectedElement?.id ?? null}
                        onSelectElement={setSelectedElement}
                        measureMode={measureMode}
                        measurePoints={measurePoints}
                        onMeasureClick={handleMeasureClick}
                        onCursorMove={setCursorPt}
                        referenceOpacity={0}
                      />
                    </div>
                  </div>
                </div>
              ) : (
                <div
                  className="print-sheet-only bg-white border border-slate-300/90 shadow-sm transition-transform duration-75 ease-out"
                  style={{
                    height: 'min(80vh, 920px)',
                    aspectRatio: '785 / 1315',
                    transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                    transformOrigin: 'center center',
                  }}
                >
                  <FloorPlanCanvas
                    svgRef={svgRef}
                    layers={layers}
                    thinLines={thinLines}
                    labelLanguage={labelLanguage}
                    scaleRatio={exportScale}
                    selectedId={selectedElement?.id ?? null}
                    onSelectElement={setSelectedElement}
                    measureMode={measureMode}
                    measurePoints={measurePoints}
                    onMeasureClick={handleMeasureClick}
                    onCursorMove={setCursorPt}
                    referenceOpacity={referenceOpacity}
                  />
                </div>
              )}
            </div>

            {/* Quiet Coordinate Readout Strip (Strictly Real Cursor Coordinates) */}
            <div className="no-print h-8 px-4 bg-white border-t border-slate-200 flex items-center justify-between text-[11px] text-slate-500 font-mono tabular-nums shrink-0">
              <div className="flex items-center gap-3">
                <span>
                  {cursorPt
                    ? `X: ${cursorPt.x} cm · Y: ${cursorPt.y} cm`
                    : 'Hover plan for metric coordinates'}
                </span>
              </div>
              <div className="hidden sm:flex items-center gap-3">
                <span>Units: Metric (cm / m)</span>
                <span aria-hidden="true">·</span>
                <span>Scale 1:{exportScale}</span>
                <span aria-hidden="true">·</span>
                <span>2D Drafting View Only</span>
              </div>
            </div>
          </main>
        </div>
      )}

      {/* ===================================================================== */}
      {/* VIEW 2: AUTODESK REVIT 2026 PYREVIT PYTHON SCRIPT DELIVERABLE         */}
      {/* ===================================================================== */}
      {activeTab === 'revit' && (
        <main className="flex-1 overflow-y-auto">
          <RevitScriptPanel
            labelLanguage={labelLanguage}
            onChangeLabelLanguage={setLabelLanguage}
            scaleRatio={exportScale}
            onChangeScaleRatio={setExportScale}
            includeColumns={layers.columns}
            includeGrids={layers.grids}
            onToggleColumnsAndGrids={(visible) =>
              setLayers((prev) => ({ ...prev, columns: visible, grids: visible }))
            }
            onDownloadPy={handleDownloadPy}
            onDownloadDyn={handleDownloadDyn}
            onDownloadDxf={handleDownloadDxf}
          />
        </main>
      )}

      {/* ===================================================================== */}
      {/* VIEW 3: ARCHITECTURAL SCHEDULES & CAD EXPORT MATRIX                   */}
      {/* ===================================================================== */}
      {activeTab === 'schedules' && (
        <main className="flex-1 overflow-y-auto">
          <SchedulesPanel
            scaleRatio={exportScale}
            onChangeScaleRatio={setExportScale}
            onDownloadPy={() => handleDownloadPy()}
            onDownloadDyn={handleDownloadDyn}
            onDownloadDxf={handleDownloadDxf}
            onDownloadSvg={handleDownloadSvg}
            onPrint={handlePrint}
          />
        </main>
      )}

      {/* Reliable Export Ready Bar (Direct <a download> + Copy fallback for sandboxed previews) */}
      {lastExport && (
        <div
          role="status"
          className="no-print fixed bottom-5 right-5 z-50 max-w-md bg-white border border-slate-300 shadow-lg rounded-lg p-3.5 flex items-center gap-3"
        >
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold text-slate-900 truncate">
              {lastExport.filename}
            </div>
            <div className="text-[11px] text-slate-500 font-mono tabular-nums mt-0.5">
              Ready · {lastExport.sizeKb} KB
            </div>
          </div>
          <a
            href={lastExport.url}
            download={lastExport.filename}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#0F52BA] hover:bg-blue-800 rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Save
          </a>
          <button
            type="button"
            onClick={handleCopyLastExport}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copiedExport ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-700" />
                Copied
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                Copy
              </>
            )}
          </button>
          <button
            type="button"
            onClick={() => setLastExport(null)}
            aria-label="Dismiss export notice"
            className="p-1 text-slate-400 hover:text-slate-700 rounded cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
      {/* Printable Sheet & PDF/PNG Export Modal (Works even when iframe blocks window.print) */}
      {printModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="print-modal-title"
          className="no-print fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
          onClick={() => setPrintModalOpen(false)}
        >
          <div
            className="w-full max-w-xl bg-white border border-slate-200 rounded-lg shadow-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h2 id="print-modal-title" className="text-sm font-semibold text-slate-900">
                  Print / Save Printable Sheet (Scale 1:{exportScale})
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Exact printed dimensions: {(7850 / exportScale).toFixed(1)} × {(13150 / exportScale).toFixed(1)} mm. Save the self-printing sheet or 300 DPI PNG below.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPrintModalOpen(false)}
                aria-label="Close print dialog"
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 flex flex-col sm:flex-row gap-5 items-center">
              {/* Live Sheet Thumbnail Preview */}
              <div className="w-40 shrink-0 aspect-[785/1315] bg-slate-50 border border-slate-200 rounded overflow-hidden flex items-center justify-center">
                {printPngUrl ? (
                  <img
                    src={printPngUrl}
                    alt="Printable architectural plan preview"
                    className="w-full h-full object-contain bg-white"
                  />
                ) : (
                  <span className="text-[11px] text-slate-400 font-mono">
                    {printPreparing ? 'Rendering...' : 'Sheet Ready'}
                  </span>
                )}
              </div>

              {/* Print & Save Actions */}
              <div className="flex-1 w-full space-y-2.5">
                {printHtmlUrl && (
                  <a
                    href={printHtmlUrl}
                    download={`Plan_Avalieh_Print_1to${exportScale}.html`}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#0F52BA] hover:bg-blue-800 rounded-md transition-colors whitespace-nowrap"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    Download Printable Sheet (1:{exportScale} · .html → PDF)
                  </a>
                )}

                {printPngUrl && (
                  <a
                    href={printPngUrl}
                    download={`Plan_Avalieh_300DPI_1to${exportScale}.png`}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download High-Res Image (.png · 300 DPI)
                  </a>
                )}

                <button
                  type="button"
                  onClick={() => window.print()}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-slate-600 bg-slate-50 border border-slate-200 hover:bg-slate-100 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Try Direct Browser Print (Ctrl+P)
                </button>

                <p className="text-[11px] text-slate-500 leading-relaxed pt-1 font-persian" dir="rtl">
                  نکته: فایل <strong className="font-mono text-slate-700">.html</strong> را دانلود و باز کنید تا پنجره چاپ و ذخیره PDF دقیقاً با مقیاس ۱:{toPersianDigits(exportScale)} باز شود.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
      {/* Revit 2026 Direct Import Wizard Modal */}
      {revitModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="revit-modal-title"
          className="no-print fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
          onClick={() => setRevitModalOpen(false)}
        >
          <div
            className="w-full max-w-2xl bg-white border border-slate-200 rounded-lg shadow-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div dir="rtl" className="font-persian">
                <h2 id="revit-modal-title" className="text-sm font-bold text-slate-900">
                  ورود مستقیم نقشه دوبعدی به Autodesk Revit 2026
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  روش دلخواه خود را انتخاب کنید — هر سه خروجی ۱۰۰٪ دوبعدی و قابل ویرایش داخل رویت هستند.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRevitModalOpen(false)}
                aria-label="Close Revit export modal"
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4 font-persian max-h-[80vh] overflow-y-auto" dir="rtl">
              {/* Architectural Scale Selector for Revit 2026 Export */}
              <div className="p-4 border border-slate-200 bg-slate-50 rounded-lg space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-bold text-slate-900">
                    انتخاب مقیاس خروجی برای رویت (Drafting View Scale)
                  </div>
                  <span className="text-[11px] font-mono text-slate-600 tabular-nums" dir="ltr">
                    1:{exportScale} · {Math.round(7850 / exportScale)}×{Math.round(13150 / exportScale)} mm
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {ARCHITECTURAL_SCALES.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setExportScale(s)}
                      dir="ltr"
                      className={`px-3 py-1.5 text-xs font-mono rounded-md border transition-colors cursor-pointer ${
                        exportScale === s
                          ? 'bg-[#0F52BA] text-white border-[#0F52BA] font-semibold'
                          : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                      }`}
                    >
                      1:{s}
                    </button>
                  ))}
                  <div className="flex items-center gap-1.5 mr-auto" dir="ltr">
                    <span className="text-[11px] text-slate-500 font-mono">1 :</span>
                    <input
                      type="number"
                      min={1}
                      max={500}
                      value={exportScale}
                      onChange={(e) => {
                        const n = parseInt(e.target.value, 10);
                        if (!Number.isNaN(n) && n >= 1 && n <= 500) setExportScale(n);
                      }}
                      aria-label="Custom Revit scale denominator"
                      className="w-16 px-2 py-1 text-xs font-mono bg-white border border-slate-300 rounded text-slate-900 focus:outline-none focus:border-blue-600"
                    />
                  </div>
                </div>
                <p className="text-[11px] text-slate-500">
                  در فایل <strong className="font-mono">Dynamo / pyRevit</strong> مقیاس نمای دوبعدی رویت (<strong className="font-mono">View Scale</strong>) روی <strong className="font-mono" dir="ltr">1:{exportScale}</strong> تنظیم می‌شود (ابعاد مدل ۱:۱ می‌ماند و روی Sheet در رویت تغییر سایز می‌دهد).
                </p>
              </div>

              {/* Method 1: Built-in Dynamo (.dyn) — Zero Plugins */}
              <div className="p-4 border border-blue-200 bg-blue-50/50 rounded-lg space-y-2.5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold text-slate-900">
                      روش ۱ (توصیه‌شده بدون پلاگین): فایل آماده Dynamo (.dyn)
                    </div>
                    <p className="text-[11px] text-slate-600 mt-0.5">
                      داینامو به‌صورت پیش‌فرض داخل Revit 2026 نصب است و نمای دوبعدی را مستقیماً با مقیاس <strong className="font-mono" dir="ltr">1:{exportScale}</strong> می‌سازد.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleDownloadDyn}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#0F52BA] hover:bg-blue-800 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    دانلود Dynamo (1:{exportScale})
                  </button>
                </div>
                <ol className="text-[11px] text-slate-700 space-y-1 list-decimal list-inside pt-1 border-t border-blue-100">
                  <li>در رویت ۲۰۲۶ یک پروژه متریک باز کنید و به تب <strong className="font-mono">Manage → Dynamo</strong> بروید.</li>
                  <li>فایل <strong className="font-mono">PlanAvalieh_2D_Revit2026_1to{exportScale}.dyn</strong> را باز کنید و دکمه <strong className="font-mono">Run</strong> را بزنید.</li>
                  <li>نمای دوبعدی <strong className="font-mono">Drafting View (1:{exportScale})</strong> ساخته می‌شود؛ با کشیدن این View روی <strong>Sheet</strong> سایز دقیق مقیاس را می‌بینید.</li>
                </ol>
              </div>

              {/* Method 2: Import CAD (.dxf) — Standard Revit Insert with Explicit Geometry Scaling Mode */}
              <div className="p-4 border border-slate-200 rounded-lg space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold text-slate-900">
                      روش ۲ (فایل اتوکد 2D برای ورود به رویت): فرمت DXF
                    </div>
                    <p className="text-[11px] text-slate-600 mt-0.5">
                      ابعاد واقعی هندسه داخل فایل DXF:{' '}
                      <strong className="font-mono text-slate-900" dir="ltr">
                        {dxfScaleMode === 'paper'
                          ? `${(1082 / exportScale).toFixed(2)} × ${(511 / exportScale).toFixed(2)} cm`
                          : '1082.00 × 511.00 cm'}
                      </strong>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleDownloadDxf}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <FileOutput className="w-3.5 h-3.5" />
                    دانلود DXF (1:{exportScale})
                  </button>
                </div>

                {/* DXF Geometry Scale Mode Switcher */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setDxfScaleMode('paper')}
                    className={`p-2.5 rounded-md border text-right transition-colors cursor-pointer ${
                      dxfScaleMode === 'paper'
                        ? 'bg-blue-50 border-[#0F52BA] text-slate-900'
                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <div className="text-[11px] font-bold">
                      تغییر سایز واقعی خطوط DXF (مقیاس‌شده 1:{exportScale})
                    </div>
                    <div className="text-[10px] text-slate-500 mt-0.5">
                      طول نقشه دقیقاً به <span className="font-mono" dir="ltr">{(1082 / exportScale).toFixed(2)} cm</span> کوچک/بزرگ می‌شود (مثلاً 1:100 نصف 1:50 است).
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDxfScaleMode('model')}
                    className={`p-2.5 rounded-md border text-right transition-colors cursor-pointer ${
                      dxfScaleMode === 'model'
                        ? 'bg-blue-50 border-[#0F52BA] text-slate-900'
                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <div className="text-[11px] font-bold">
                      ابعاد واقعی ۱:۱ مدل (1082×511 cm)
                    </div>
                    <div className="text-[10px] text-slate-500 mt-0.5">
                      برای اندازه‌گیری واقعی در رویت؛ مقیاس هنگام قرار دادن Drafting View روی Sheet اعمال می‌شود.
                    </div>
                  </button>
                </div>

                {dxfScaleMode === 'paper' ? (
                  <ol className="text-[11px] text-slate-700 space-y-1 list-decimal list-inside pt-1 border-t border-slate-100">
                    <li>فایل را مستقیماً داخل یک <strong>Sheet</strong> یا یک <strong className="font-mono">Drafting View (Scale 1:1)</strong> وارد کنید.</li>
                    <li>از <strong className="font-mono">Insert → Import CAD</strong> فایل را انتخاب و حتماً <strong className="font-mono">Import units: Centimeter</strong> را تنظیم کنید (نه Auto-Detect).</li>
                    <li>نقشه دقیقاً با سایز مقیاس <strong className="font-mono" dir="ltr">1:{exportScale}</strong> (طول <strong className="font-mono" dir="ltr">{(1082 / exportScale).toFixed(2)} cm</strong>) وارد می‌شود و با <strong className="font-mono">Full Explode</strong> قابل ویرایش است.</li>
                  </ol>
                ) : (
                  <ol className="text-[11px] text-slate-700 space-y-1 list-decimal list-inside pt-1 border-t border-slate-100">
                    <li>در رویت به <strong className="font-mono">View → Drafting View</strong> بروید و مقیاس آن را روی <strong className="font-mono" dir="ltr">1:{exportScale}</strong> بگذارید.</li>
                    <li>از <strong className="font-mono">Insert → Import CAD</strong> فایل را با <strong className="font-mono">Import units: Centimeter</strong> وارد کنید (طول واقعی <strong className="font-mono">1082 cm</strong>).</li>
                    <li>برای دیدن تغییر سایز مقیاس در رویت، این Drafting View را روی یک <strong>Sheet</strong> بکشید و <strong className="font-mono">View Scale</strong> را تغییر دهید.</li>
                  </ol>
                )}
              </div>

              {/* Method 3: pyRevit Python Script (.py) */}
              <div className="p-4 border border-slate-200 rounded-lg space-y-2">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold text-slate-900">
                      روش ۳ (برای کاربران pyRevit): اسکریپت پایتون Revit 2026 (.py)
                    </div>
                    <p className="text-[11px] text-slate-600 mt-0.5">
                      اجرای مستقیم در pyRevit یا Revit Python Shell با مقیاس <strong className="font-mono" dir="ltr">1:{exportScale}</strong> بدون نیاز به ایمپورت CAD.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDownloadPy()}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <FileCode2 className="w-3.5 h-3.5" />
                    دانلود اسکریپت (1:{exportScale})
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
