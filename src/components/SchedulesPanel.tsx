import React from 'react';
import { Download, FileCode2, FileOutput, Printer } from 'lucide-react';
import { ARCHITECTURAL_SCALES, DIMENSIONS, DOORS, ROOMS, WINDOWS } from '../data/floorPlanData';

interface SchedulesPanelProps {
  scaleRatio: number;
  onChangeScaleRatio: (scale: number) => void;
  onDownloadPy: () => void;
  onDownloadDyn: () => void;
  onDownloadDxf: () => void;
  onDownloadSvg: () => void;
  onPrint: () => void;
}

export const SchedulesPanel: React.FC<SchedulesPanelProps> = ({
  scaleRatio,
  onChangeScaleRatio,
  onDownloadPy,
  onDownloadDyn,
  onDownloadDxf,
  onDownloadSvg,
  onPrint,
}) => {
  const totalInteriorArea = ROOMS.filter((r) => r.finish !== 'exterior').reduce(
    (sum, r) => sum + r.areaSqm,
    0
  );

  return (
    <div className="max-w-7xl mx-auto px-6 py-8 space-y-8">
      {/* Export Deliverable Bar */}
      <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              2D CAD &amp; Revit 2026 Deliverables (Scale 1:{scaleRatio})
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              All exports are generated directly from the verified 1082 × 511 cm outer (471 cm clear) architectural coordinate model (Scale 1:{scaleRatio}, strictly 2D).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-medium text-slate-600 mr-1">Export Scale:</span>
            {ARCHITECTURAL_SCALES.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => onChangeScaleRatio(s)}
                className={`px-2.5 py-1 text-xs font-mono rounded border transition-colors cursor-pointer ${
                  scaleRatio === s
                    ? 'bg-[#0F52BA] text-white border-[#0F52BA] font-semibold'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                1:{s}
              </button>
            ))}
          </div>
        </div>
        <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onDownloadDyn}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#0F52BA] hover:bg-blue-800 rounded-md transition-colors whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Revit Dynamo (.dyn · 1:{scaleRatio})
          </button>
          <button
            type="button"
            onClick={onDownloadPy}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap cursor-pointer"
          >
            <FileCode2 className="w-3.5 h-3.5" />
            pyRevit (.py · 1:{scaleRatio})
          </button>
          <button
            type="button"
            onClick={onDownloadDxf}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap cursor-pointer"
          >
            <FileOutput className="w-3.5 h-3.5" />
            AutoCAD / Revit 2D (.dxf · 1:{scaleRatio})
          </button>
          <button
            type="button"
            onClick={onDownloadSvg}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Vector Plan (.svg · 1:{scaleRatio})
          </button>
          <button
            type="button"
            onClick={onPrint}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            Print 1:{scaleRatio} PDF
          </button>
        </div>
      </section>

      {/* Room & Area Schedule */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900">Room &amp; Area Schedule</h3>
          <span className="text-xs text-slate-500 font-mono tabular-nums">
            Net Interior Area: {totalInteriorArea.toFixed(1)} m² · Overall Footprint: 1082 × 511 cm (471 cm clear)
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 font-medium">
                <th className="py-2.5 px-6">Code</th>
                <th className="py-2.5 px-4">Room Name (EN)</th>
                <th className="py-2.5 px-4">Original Label (FA)</th>
                <th className="py-2.5 px-4">Floor Pattern</th>
                <th className="py-2.5 px-4">Dimensions</th>
                <th className="py-2.5 px-6 text-right">Area (m²)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {ROOMS.map((room) => (
                <tr key={room.id} className="hover:bg-slate-50/70">
                  <td className="py-3 px-6 font-mono text-slate-500">{room.code}</td>
                  <td className="py-3 px-4 font-medium text-slate-900">{room.nameEn}</td>
                  <td className="py-3 px-4 font-persian text-slate-700">
                    {room.nameFa.replace('\n', ' ')}
                  </td>
                  <td className="py-3 px-4 text-slate-600 capitalize">{room.finish}</td>
                  <td className="py-3 px-4 font-mono tabular-nums text-slate-600">
                    {room.dimensionsText}
                  </td>
                  <td className="py-3 px-6 font-mono tabular-nums text-right font-medium text-slate-900">
                    {room.areaSqm.toFixed(1)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Two-Column Door & Window Schedules */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Door Schedule */}
        <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">Door Schedule (D1–D4)</h3>
            <span className="text-xs text-slate-500 tabular-nums">{DOORS.length} Doors</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 font-medium">
                  <th className="py-2.5 px-5">Tag</th>
                  <th className="py-2.5 px-3">Location</th>
                  <th className="py-2.5 px-3 text-right">Width</th>
                  <th className="py-2.5 px-5">Swing Direction</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {DOORS.map((d) => (
                  <tr key={d.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-5 font-mono font-semibold text-slate-900">{d.tag}</td>
                    <td className="py-3 px-3 text-slate-700">{d.name}</td>
                    <td className="py-3 px-3 font-mono tabular-nums text-right text-slate-900">
                      {d.width} cm
                    </td>
                    <td className="py-3 px-5 text-slate-600">{d.notes}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Window & Dimension Verification Schedule */}
        <div className="space-y-8">
          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">Window Schedule (W1)</h3>
              <span className="text-xs text-slate-500 tabular-nums">{WINDOWS.length} Windows</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 font-medium">
                    <th className="py-2.5 px-5">Tag</th>
                    <th className="py-2.5 px-3">Description</th>
                    <th className="py-2.5 px-3 text-right">Width</th>
                    <th className="py-2.5 px-5 text-right">Sill / Height</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {WINDOWS.map((w) => (
                    <tr key={w.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-5 font-mono font-semibold text-slate-900">{w.tag}</td>
                      <td className="py-3 px-3 text-slate-700">{w.name}</td>
                      <td className="py-3 px-3 font-mono tabular-nums text-right text-slate-900">
                        {w.w} cm
                      </td>
                      <td className="py-3 px-5 font-mono tabular-nums text-right text-slate-600">
                        {w.sillHeightCm} / {w.windowHeightCm} cm
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">
                Metric Dimension Audit
              </h3>
              <span className="text-xs font-mono tabular-nums text-slate-500">
                285 + 265 + 75 + 457 = 1082 cm
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 font-medium">
                    <th className="py-2.5 px-5">Dimension ID</th>
                    <th className="py-2.5 px-3">Axis</th>
                    <th className="py-2.5 px-5 text-right">Value</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {DIMENSIONS.map((dim) => (
                    <tr key={dim.id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-5 font-mono text-slate-700">{dim.id}</td>
                      <td className="py-2.5 px-3 text-slate-600 capitalize">
                        {dim.orientation} {dim.isInterior ? '(Interior)' : '(Exterior)'}
                      </td>
                      <td className="py-2.5 px-5 font-mono tabular-nums text-right font-medium text-slate-900">
                        {dim.displayValue}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
