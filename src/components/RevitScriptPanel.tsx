import React, { useMemo, useState } from 'react';
import { Check, Copy, Download, FileCode2, FileOutput, Terminal } from 'lucide-react';
import { ARCHITECTURAL_SCALES, LabelLanguage } from '../data/floorPlanData';
import { generateRevit2026PythonScript } from '../generators/revit2026Script';

interface RevitScriptPanelProps {
  labelLanguage: LabelLanguage;
  onChangeLabelLanguage: (lang: LabelLanguage) => void;
  scaleRatio: number;
  onChangeScaleRatio: (scale: number) => void;
  includeColumns: boolean;
  includeGrids: boolean;
  onToggleColumnsAndGrids: (visible: boolean) => void;
  onDownloadPy: (script: string, filename: string) => void;
  onDownloadDyn: () => void;
  onDownloadDxf: () => void;
}

export const RevitScriptPanel: React.FC<RevitScriptPanelProps> = ({
  labelLanguage,
  onChangeLabelLanguage,
  scaleRatio,
  onChangeScaleRatio,
  includeColumns,
  includeGrids,
  onToggleColumnsAndGrids,
  onDownloadPy,
  onDownloadDyn,
  onDownloadDxf,
}) => {
  const [customViewName, setCustomViewName] = useState('');
  const [includeFurniture, setIncludeFurniture] = useState(true);
  const [includeHatches, setIncludeHatches] = useState(false);
  const [includeDimensions, setIncludeDimensions] = useState(true);
  const [copied, setCopied] = useState(false);

  const defaultViewName = `Ground Floor Plan - 2D Architectural (1-${scaleRatio})`;
  const effectiveViewName = customViewName.trim() || defaultViewName;

  const scriptCode = useMemo(
    () =>
      generateRevit2026PythonScript({
        labelLanguage,
        viewName: effectiveViewName,
        scaleRatio,
        includeFurniture,
        includeHatches,
        includeDimensions,
        includeColumns,
        includeGrids,
      }),
    [
      labelLanguage,
      effectiveViewName,
      scaleRatio,
      includeFurniture,
      includeHatches,
      includeDimensions,
      includeColumns,
      includeGrids,
    ]
  );

  const lineCount = useMemo(() => scriptCode.split('\n').length, [scriptCode]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(scriptCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = scriptCode;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-6 py-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      {/* Left Configuration & Execution Guide Column */}
      <div className="lg:col-span-4 space-y-6">
        <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Revit 2026 pyRevit Script Options
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              Native `.RVT` files are proprietary binary databases that must be written by Autodesk Revit&apos;s engine. This script builds the complete editable 2D Drafting View directly inside Revit 2026 using the official Revit 2026 API.
            </p>
          </div>

          <div className="space-y-3 pt-2 border-t border-slate-100">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-medium text-slate-700">
                  Revit View Scale (1 : {scaleRatio})
                </span>
                <span className="text-[11px] font-mono text-slate-500 tabular-nums">
                  {Math.round(7850 / scaleRatio)}×{Math.round(13150 / scaleRatio)} mm
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {ARCHITECTURAL_SCALES.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => onChangeScaleRatio(s)}
                    className={`px-2 py-1.5 text-xs font-mono rounded border transition-colors cursor-pointer ${
                      scaleRatio === s
                        ? 'bg-[#0F52BA] text-white border-[#0F52BA] font-semibold'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    1:{s}
                  </button>
                ))}
              </div>
              <div className="mt-2 flex items-center gap-2">
                <span className="text-[11px] text-slate-500 shrink-0">Custom 1 :</span>
                <input
                  type="number"
                  min={1}
                  max={500}
                  value={scaleRatio}
                  onChange={(e) => {
                    const n = parseInt(e.target.value, 10);
                    if (!Number.isNaN(n) && n >= 1 && n <= 500) onChangeScaleRatio(n);
                  }}
                  className="w-24 px-2 py-1 text-xs font-mono bg-slate-50 border border-slate-200 rounded text-slate-900 focus:outline-none focus:border-blue-600"
                />
              </div>
            </div>

            <label className="block">
              <span className="block text-xs font-medium text-slate-700 mb-1.5">
                Drafting View Name
              </span>
              <input
                type="text"
                value={customViewName}
                placeholder={defaultViewName}
                onChange={(e) => setCustomViewName(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono bg-slate-50 border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </label>

            <div>
              <span className="block text-xs font-medium text-slate-700 mb-1.5">
                Annotation Labels
              </span>
              <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-md">
                {(
                  [
                    { id: 'fa', label: 'Original (FA)' },
                    { id: 'en', label: 'English' },
                    { id: 'bilingual', label: 'Bilingual' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChangeLabelLanguage(opt.id)}
                    className={`px-2 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                      labelLanguage === opt.id
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2 pt-2">
              <label className="flex items-center justify-between text-xs text-slate-700 cursor-pointer py-1">
                <span>Include Columns &amp; Grid Axes (A–E, 1–3)</span>
                <input
                  type="checkbox"
                  checked={includeColumns || includeGrids}
                  onChange={(e) => onToggleColumnsAndGrids(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                />
              </label>
              <label className="flex items-center justify-between text-xs text-slate-700 cursor-pointer py-1">
                <span>Include Furniture &amp; Sanitary Detail Lines</span>
                <input
                  type="checkbox"
                  checked={includeFurniture}
                  onChange={(e) => setIncludeFurniture(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                />
              </label>
              <label className="flex items-center justify-between text-xs text-slate-700 cursor-pointer py-1">
                <span>Include Wood Plank &amp; Tile Floor Hatches</span>
                <input
                  type="checkbox"
                  checked={includeHatches}
                  onChange={(e) => setIncludeHatches(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                />
              </label>
              <label className="flex items-center justify-between text-xs text-slate-700 cursor-pointer py-1">
                <span>Include Native 2D Associative Dimensions</span>
                <input
                  type="checkbox"
                  checked={includeDimensions}
                  onChange={(e) => setIncludeDimensions(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                />
              </label>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 flex flex-col gap-2.5">
            <button
              type="button"
              onClick={onDownloadDyn}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#0F52BA] hover:bg-blue-800 rounded-md transition-colors whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Download Revit Dynamo (.dyn · 1:{scaleRatio})
            </button>
            <button
              type="button"
              onClick={() =>
                onDownloadPy(scriptCode, `GroundFloor2D_Revit2026_1to${scaleRatio}_script.py`)
              }
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap cursor-pointer"
            >
              <FileCode2 className="w-3.5 h-3.5" />
              Download pyRevit Script (.py · 1:{scaleRatio})
            </button>
            <button
              type="button"
              onClick={onDownloadDxf}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap cursor-pointer"
            >
              <FileOutput className="w-3.5 h-3.5" />
              Download Layered 2D CAD (.dxf · 1:{scaleRatio})
            </button>
          </div>
        </section>

        {/* Execution Guide */}
        <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Terminal className="w-4 h-4 text-slate-700" />
            <h3 className="text-sm font-semibold text-slate-900">
              How to Run in Autodesk Revit 2026
            </h3>
          </div>
          <ol className="space-y-3 text-xs text-slate-600 leading-relaxed list-decimal list-inside">
            <li>
              <strong className="text-slate-800 font-medium">Open a Metric Project:</strong>{' '}
              Launch Autodesk Revit 2026 and open any Metric Architectural template.
            </li>
            <li>
              <strong className="text-slate-800 font-medium">Run via pyRevit:</strong>{' '}
              Place <code className="font-mono text-slate-800">GroundFloor2D_Revit2026_1to{scaleRatio}_script.py</code> inside a <code className="font-mono text-slate-800">.pushbutton</code> folder and reload pyRevit, or paste it into <strong className="text-slate-800 font-medium">Revit Python Shell</strong>.
            </li>
            <li>
              <strong className="text-slate-800 font-medium">Edit Native 2D Elements:</strong>{' '}
              Revit opens the new 1:{scaleRatio} Drafting View automatically. Every wall, column, door swing, window, furniture line, text note, and dimension is 100% editable—with zero 3D views or model geometry created.
            </li>
            <li>
              <strong className="text-slate-800 font-medium">Alternative (Zero-Code):</strong>{' '}
              Create a 1:{scaleRatio} Drafting View, import the downloadable <code className="font-mono text-slate-800">.dxf</code> via <em>Insert → Import CAD (Centimeters)</em>, and click <em>Explode</em> to convert to native Revit Detail Lines.
            </li>
          </ol>
        </section>
      </div>

      {/* Right Code Viewer Column */}
      <div className="lg:col-span-8 bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="flex items-center justify-between gap-4 px-5 py-3.5 border-b border-slate-200 bg-slate-50/70">
          <div className="flex items-center gap-3 min-w-0">
            <FileCode2 className="w-4 h-4 text-slate-600 shrink-0" />
            <div className="flex items-center gap-2 text-xs text-slate-600 truncate">
              <span className="font-mono font-medium text-slate-900 truncate">
                GroundFloor2D_Revit2026_1to{scaleRatio}_script.py
              </span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums shrink-0">{lineCount} lines</span>
              <span aria-hidden="true">·</span>
              <span className="shrink-0">Scale 1:{scaleRatio} (Pure 2D)</span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-700" />
                Copied
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                Copy Script
              </>
            )}
          </button>
        </div>

        <div className="overflow-auto max-h-[74vh] bg-[#0F172A] text-slate-100 p-5">
          <pre className="font-mono text-xs leading-6 whitespace-pre">
            <code>{scriptCode}</code>
          </pre>
        </div>
      </div>
    </div>
  );
};
