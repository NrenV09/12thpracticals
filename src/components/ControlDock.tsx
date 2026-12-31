import { ChevronDown, ChevronUp, ClipboardPlus, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import type { CameraPresetId, PracticalDefinition, ReadingMetric } from '../types/lab';

interface ControlDockProps {
  practical: PracticalDefinition;
  simState: Record<string, number | string | boolean>;
  metrics: ReadingMetric[];
  collapsed: boolean;
  onToggleCollapse: () => void;
  activePreset: CameraPresetId;
  onSelectPreset: (id: CameraPresetId) => void;
  onChangeValue: (key: string, value: number | string | boolean) => void;
  onQuickAction: (actionId: string) => void;
  onRecord: () => void;
  onReset: () => void;
  muted: boolean;
  onToggleMute: () => void;
  recordFlash: boolean;
}

export function ControlDock({
  practical,
  simState,
  metrics,
  collapsed,
  onToggleCollapse,
  activePreset,
  onSelectPreset,
  onChangeValue,
  onQuickAction,
  onRecord,
  onReset,
  muted,
  onToggleMute,
  recordFlash,
}: ControlDockProps) {
  return (
    <div className="pointer-events-none fixed right-0 bottom-3 left-0 z-20 flex flex-col items-center px-3 sm:bottom-5">
      <div className="pointer-events-auto flex flex-col items-center">
        <button
          type="button"
          onClick={onToggleCollapse}
          aria-expanded={!collapsed}
          className="mb-1.5 inline-flex items-center gap-1.5 rounded-t-lg border border-slate-200/90 bg-[#fffffff2] px-3 py-1 text-xs font-medium text-slate-700 shadow-sm transition-colors hover:bg-white hover:text-slate-900"
        >
          {collapsed ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          {collapsed ? 'Show Controls' : 'Hide Controls'}
        </button>

        {!collapsed && (
          <div className="w-[min(960px,95vw)] rounded-xl border border-slate-200 bg-[#fffffff2] px-4 py-3 shadow-lg">
            {/* Row 1: Readout metrics & primary actions */}
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-slate-100 pb-2.5">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                {metrics.map((m) => (
                  <div key={m.label} className="flex items-baseline gap-1.5">
                    <span className="text-xs text-slate-500">{m.label}:</span>
                    <span className="font-mono text-xs font-semibold tabular-nums text-slate-900">
                      {m.value}
                      {m.unit ? <span className="ml-0.5 font-normal text-slate-500">{m.unit}</span> : null}
                    </span>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {practical.quickActions?.map((qa) => (
                  <button
                    key={qa.id}
                    type="button"
                    onClick={() => onQuickAction(qa.id)}
                    className="whitespace-nowrap rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-100"
                  >
                    {qa.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={onRecord}
                  className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium text-white transition-colors ${
                    recordFlash ? 'bg-emerald-700' : 'bg-blue-700 hover:bg-blue-800'
                  }`}
                >
                  <ClipboardPlus className="h-3.5 w-3.5" />
                  {recordFlash ? 'Recorded' : 'Record Reading'}
                </button>
                <button
                  type="button"
                  onClick={onReset}
                  aria-label="Reset apparatus"
                  title="Reset apparatus"
                  className="flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={onToggleMute}
                  aria-label={muted ? 'Unmute lab audio' : 'Mute lab audio'}
                  title={muted ? 'Unmute lab audio' : 'Mute lab audio'}
                  className="flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
                >
                  {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
                </button>
              </div>
            </div>

            {/* Row 2: Practical controls + camera view selector */}
            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-x-5 gap-y-2.5">
              <div className="flex flex-1 flex-wrap items-center gap-x-5 gap-y-2.5">
                {practical.controls.map((ctrl) => {
                  if (ctrl.kind === 'slider') {
                    const isDiodeRev =
                      practical.id === 'phy-exp-13' && ctrl.key === 'voltage' && simState.bias === 'reverse';
                    const sliderMin = isDiodeRev ? 0 : ctrl.min;
                    const sliderMax = isDiodeRev ? 45 : ctrl.max;
                    const sliderStep = isDiodeRev ? 1 : ctrl.step;
                    const rawVal = Number(simState[ctrl.key] ?? sliderMin);
                    const displayVal =
                      sliderStep < 0.1 ? rawVal.toFixed(2) : sliderStep < 1 ? rawVal.toFixed(1) : rawVal.toFixed(0);
                    return (
                      <label key={ctrl.key} className="flex min-w-[168px] flex-1 max-w-[230px] flex-col gap-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-slate-700">{ctrl.label}</span>
                          <span className="font-mono tabular-nums text-slate-900">
                            {ctrl.unit === '%' ? `${Math.round(rawVal * 100)}%` : `${displayVal}${ctrl.unit ? ` ${ctrl.unit}` : ''}`}
                          </span>
                        </div>
                        <input
                          type="range"
                          className="lab-slider w-full"
                          min={sliderMin}
                          max={sliderMax}
                          step={sliderStep}
                          value={rawVal}
                          onChange={(e) => onChangeValue(ctrl.key, Number(e.target.value))}
                        />
                      </label>
                    );
                  }

                  if (ctrl.kind === 'select') {
                    return (
                      <label key={ctrl.key} className="flex items-center gap-2 text-xs">
                        <span className="font-medium text-slate-700 whitespace-nowrap">{ctrl.label}</span>
                        <select
                          value={String(simState[ctrl.key] ?? ctrl.options[0].value)}
                          onChange={(e) => onChangeValue(ctrl.key, e.target.value)}
                          className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-900 focus:border-blue-600 focus:outline-none"
                        >
                          {ctrl.options.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </label>
                    );
                  }

                  const checked = Boolean(simState[ctrl.key]);
                  return (
                    <button
                      key={ctrl.key}
                      type="button"
                      aria-pressed={checked}
                      onClick={() => onChangeValue(ctrl.key, !checked)}
                      className={`whitespace-nowrap rounded-md border px-3 py-1.5 text-xs font-medium transition-colors ${
                        checked
                          ? 'border-blue-700 bg-blue-700 text-white'
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {ctrl.label}: {checked ? 'On' : 'Off'}
                    </button>
                  );
                })}
              </div>

              {/* Camera preset segmented buttons */}
              <div className="flex shrink-0 items-center gap-1 rounded-lg bg-slate-100 p-0.5" role="group" aria-label="Camera views">
                {(['default', 'closeup', 'top', 'side'] as CameraPresetId[]).map((presetId) => {
                  const active = activePreset === presetId;
                  return (
                    <button
                      key={presetId}
                      type="button"
                      onClick={() => onSelectPreset(presetId)}
                      className={`whitespace-nowrap rounded-md px-2 py-1 text-xs font-medium transition-colors ${
                        active ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {practical.cameraPresets[presetId].label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
