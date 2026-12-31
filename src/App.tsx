import { useCallback, useEffect, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { PRACTICALS, getPracticalById } from './data/practicals';
import { computeMeterBridge, getLiveMetrics } from './simulation/math';
import type { CameraPresetId, PartInfo, PracticalDefinition, SavedLabStore, Subject } from './types/lab';
import { appendObservation, clearObservations, loadLabStore, removeObservation, saveLabStore } from './utils/storage';
import { playClickSound, playDropSound, playRecordSound } from './utils/audio';
import { LabViewport } from './components/LabViewport';
import { CatalogDrawer } from './components/CatalogDrawer';
import { NotebookDrawer, type NotebookTab } from './components/NotebookDrawer';
import { ControlDock } from './components/ControlDock';

export default function App() {
  const [activeId, setActiveId] = useState<string>(PRACTICALS[0].id);
  const practical = useMemo(() => getPracticalById(activeId), [activeId]);

  const [simState, setSimState] = useState<Record<string, number | string | boolean>>(() => ({ ...PRACTICALS[0].defaults }));
  const [activePreset, setActivePreset] = useState<CameraPresetId>('default');
  const [presetTick, setPresetTick] = useState(0);
  const [dockCollapsed, setDockCollapsed] = useState(false);

  const [catalogOpen, setCatalogOpen] = useState(false);
  const [catalogFilter, setCatalogFilter] = useState<'all' | Subject>('all');

  const [notebookOpen, setNotebookOpen] = useState(false);
  const [notebookTab, setNotebookTab] = useState<NotebookTab>('data');

  const [selectedPart, setSelectedPart] = useState<PartInfo | null>(null);
  const [muted, setMuted] = useState(false);
  const [recordFlash, setRecordFlash] = useState(false);

  const [store, setStore] = useState<SavedLabStore>(() => loadLabStore());

  useEffect(() => {
    saveLabStore(store);
  }, [store]);

  // Keyboard shortcut 'H' to toggle Zen mode (hide/show controls)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'SELECT' || target.tagName === 'TEXTAREA')) return;
      if (e.key === 'h' || e.key === 'H') {
        setDockCollapsed((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Gentle timer tick for Kinetics disappearing cross reaction
  useEffect(() => {
    if (practical.id !== 'kinetics-thiosulfate') return;
    if (!simState.running) return;
    const timer = window.setInterval(() => {
      setSimState((prev) => {
        const nextElapsed = Math.min(60, Number(prev.elapsed ?? 0) + 0.25);
        return { ...prev, elapsed: Number(nextElapsed.toFixed(2)) };
      });
    }, 250);
    return () => window.clearInterval(timer);
  }, [practical.id, simState.running]);

  const handleSelectPractical = useCallback((next: PracticalDefinition) => {
    playClickSound(muted);
    setActiveId(next.id);
    setSimState({ ...next.defaults });
    setActivePreset('default');
    setPresetTick((t) => t + 1);
    setSelectedPart(null);
  }, [muted]);

  const handleChangeValue = useCallback((key: string, value: number | string | boolean) => {
    setSimState((prev) => {
      const next = { ...prev, [key]: value };
      // Adjust voltage default cleanly when toggling P-N diode forward vs reverse bias
      if (practical.id === 'phy-exp-13' && key === 'bias') {
        next.voltage = value === 'reverse' ? 20 : 0.6;
      }
      return next;
    });
  }, [practical.id]);

  const handleQuickAction = useCallback((actionId: string) => {
    playDropSound(muted);
    setSimState((prev) => {
      if (actionId === 'drop') {
        return { ...prev, volume: Number(Math.min(35, Number(prev.volume ?? 0) + 0.2).toFixed(1)) };
      }
      if (actionId === 'pour1') {
        return { ...prev, volume: Number(Math.min(35, Number(prev.volume ?? 0) + 2.0).toFixed(1)) };
      }
      if (actionId === 'heat') {
        return { ...prev, temperature: 65 };
      }
      if (actionId === 'toggleRun') {
        return { ...prev, running: !prev.running };
      }
      if (actionId === 'findNull') {
        if (practical.id === 'phy-exp-2') {
          const r = Number(prev.knownR ?? 4);
          return { ...prev, jockey: Number(computeMeterBridge(r, 2.68, 50).balanceCm.toFixed(1)) };
        }
        if (practical.id === 'phy-exp-3') {
          const r = Number(prev.knownR ?? 2.2);
          const mode = String(prev.mode ?? 'series');
          const targetMap: Record<string, number> = {
            r1: 1.24,
            r2: 1.51,
            series: 2.75,
            parallel: 0.68,
          };
          const x = targetMap[mode] ?? 2.75;
          return { ...prev, jockey: Number(computeMeterBridge(r, x, 50).balanceCm.toFixed(1)) };
        }
      }
      if (actionId === 'allBulbsOn') {
        return { ...prev, bulb20: true, bulb50: true, bulb100: true, fuseIntact: true };
      }
      if (actionId === 'resetFuse') {
        return { ...prev, fuseIntact: true };
      }
      if (actionId === 'togglePolarity') {
        return { ...prev, reversed: !prev.reversed };
      }
      return prev;
    });
  }, [muted, practical.id]);

  const { metrics, observationRow } = useMemo(
    () => getLiveMetrics(practical.id, simState),
    [practical.id, simState]
  );

  const handleRecord = useCallback(() => {
    playRecordSound(muted);
    setStore((prev) => appendObservation(prev, practical.id, observationRow));
    setRecordFlash(true);
    window.setTimeout(() => setRecordFlash(false), 900);
  }, [muted, practical.id, observationRow]);

  const handleReset = useCallback(() => {
    playClickSound(muted);
    setSimState({ ...practical.defaults });
    setActivePreset('default');
    setPresetTick((t) => t + 1);
  }, [muted, practical.defaults]);

  const handleSelectPreset = useCallback((id: CameraPresetId) => {
    playClickSound(muted);
    setActivePreset(id);
    setPresetTick((t) => t + 1);
  }, [muted]);

  const openCatalog = (filter: 'all' | Subject) => {
    setCatalogFilter(filter);
    setCatalogOpen(true);
    setNotebookOpen(false);
  };

  const openNotebook = (tab: NotebookTab) => {
    setNotebookTab(tab);
    setNotebookOpen(true);
    setCatalogOpen(false);
  };

  const activeRows = store.observations[practical.id] ?? [];
  const totalSaved = Object.values(store.observations).reduce((acc, list) => acc + list.length, 0);

  return (
    <div className="relative flex h-screen w-screen flex-col overflow-hidden bg-[#e6ecf2] text-slate-900">
      {/* Clean 3-zone top bar */}
      <header className="z-30 flex h-14 shrink-0 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 sm:gap-8 sm:px-6">
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            handleSelectPreset('default');
          }}
          className="whitespace-nowrap shrink-0 text-base font-bold tracking-tight text-slate-900"
        >
          LabBench 3D
        </a>

        <nav className="hidden items-center gap-6 text-sm font-medium text-slate-600 md:flex" aria-label="Primary navigation">
          <button
            type="button"
            onClick={() => openCatalog('chemistry')}
            className="whitespace-nowrap shrink-0 transition-colors hover:text-slate-900 hover:underline underline-offset-4"
          >
            Chemistry
          </button>
          <button
            type="button"
            onClick={() => openCatalog('physics')}
            className="whitespace-nowrap shrink-0 transition-colors hover:text-slate-900 hover:underline underline-offset-4"
          >
            Physics
          </button>
          <button
            type="button"
            onClick={() => openCatalog('all')}
            className="whitespace-nowrap shrink-0 transition-colors hover:text-slate-900 hover:underline underline-offset-4"
          >
            All Practicals
          </button>
          <button
            type="button"
            onClick={() => openNotebook('viva')}
            className="whitespace-nowrap shrink-0 transition-colors hover:text-slate-900 hover:underline underline-offset-4"
          >
            Viva Notes
          </button>
        </nav>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => openCatalog('all')}
            className="whitespace-nowrap shrink-0 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 md:hidden"
          >
            Practicals
          </button>
          <button
            type="button"
            onClick={() => openNotebook('data')}
            className="whitespace-nowrap shrink-0 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-slate-800"
          >
            Lab Record{totalSaved > 0 ? ` (${totalSaved})` : ''}
          </button>
        </div>
      </header>

      {/* Main full-bleed 3D stage */}
      <main className="relative flex-1 overflow-hidden">
        <LabViewport
          practical={practical}
          simState={simState}
          cameraPreset={practical.cameraPresets[activePreset]}
          cameraPresetTick={presetTick}
          onSelectPart={setSelectedPart}
        />

        {/* Quiet top-left active practical title (unboxed typography, zero pills/dots) */}
        <div className="pointer-events-none fixed top-[68px] left-4 z-10 max-w-xs sm:left-6 sm:max-w-md">
          <div className="flex items-center gap-1.5 text-xs text-slate-600">
            <span className="font-mono font-medium tabular-nums">{practical.code}</span>
            <span aria-hidden="true">·</span>
            <span className="capitalize">{practical.subject}</span>
            <span aria-hidden="true">·</span>
            <span>{practical.unit}</span>
          </div>
          <h1 className="mt-0.5 text-lg font-semibold leading-tight tracking-tight text-slate-900 sm:text-xl">
            {practical.title}
          </h1>
          <p className="mt-0.5 hidden text-xs text-slate-600 sm:block">
            Drag to orbit · Scroll to zoom · Click apparatus to inspect
          </p>
        </div>

        {/* Click-to-inspect apparatus card (only visible after clicking a 3D part) */}
        {selectedPart && (
          <div className="fixed top-[68px] right-4 z-20 w-72 rounded-xl border border-slate-200 bg-[#fffffff5] p-3.5 shadow-md sm:right-6">
            <div className="flex items-start justify-between gap-2">
              <p className="text-sm font-semibold text-slate-900">{selectedPart.name}</p>
              <button
                type="button"
                onClick={() => setSelectedPart(null)}
                aria-label="Dismiss component details"
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">{selectedPart.detail}</p>
          </div>
        )}

        {/* Unified collapsible bottom control dock */}
        <ControlDock
          practical={practical}
          simState={simState}
          metrics={metrics}
          collapsed={dockCollapsed}
          onToggleCollapse={() => setDockCollapsed((c) => !c)}
          activePreset={activePreset}
          onSelectPreset={handleSelectPreset}
          onChangeValue={handleChangeValue}
          onQuickAction={handleQuickAction}
          onRecord={handleRecord}
          onReset={handleReset}
          muted={muted}
          onToggleMute={() => setMuted((m) => !m)}
          recordFlash={recordFlash}
        />
      </main>

      <CatalogDrawer
        open={catalogOpen}
        onClose={() => setCatalogOpen(false)}
        practicals={PRACTICALS}
        activeId={practical.id}
        initialFilter={catalogFilter}
        completedIds={store.completed}
        onSelect={handleSelectPractical}
      />

      <NotebookDrawer
        open={notebookOpen}
        onClose={() => setNotebookOpen(false)}
        practical={practical}
        rows={activeRows}
        initialTab={notebookTab}
        onDeleteRow={(rowId) => setStore((prev) => removeObservation(prev, practical.id, rowId))}
        onClearRows={() => setStore((prev) => clearObservations(prev, practical.id))}
        savedPracticalSummaries={Object.entries(store.observations)
          .filter(([id, list]) => id !== practical.id && list.length > 0)
          .map(([id, list]) => ({
            id,
            code: getPracticalById(id).code,
            count: list.length,
          }))}
        onJumpPractical={(id) => {
          handleSelectPractical(getPracticalById(id));
        }}
      />
    </div>
  );
}
