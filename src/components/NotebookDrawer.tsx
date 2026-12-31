import { useState } from 'react';
import { ChevronDown, Download, Trash2, X } from 'lucide-react';
import type { ObservationRow, PracticalDefinition } from '../types/lab';

export type NotebookTab = 'data' | 'manual' | 'viva';

interface NotebookDrawerProps {
  open: boolean;
  onClose: () => void;
  practical: PracticalDefinition;
  rows: ObservationRow[];
  initialTab: NotebookTab;
  onDeleteRow: (rowId: string) => void;
  onClearRows: () => void;
  savedPracticalSummaries?: { id: string; code: string; count: number }[];
  onJumpPractical?: (id: string) => void;
}

export function NotebookDrawer({
  open,
  onClose,
  practical,
  rows,
  initialTab,
  onDeleteRow,
  onClearRows,
  savedPracticalSummaries = [],
  onJumpPractical,
}: NotebookDrawerProps) {
  const [tab, setTab] = useState<NotebookTab>(initialTab);
  const [lastInitial, setLastInitial] = useState(initialTab);
  const [openViva, setOpenViva] = useState<number | null>(0);

  if (lastInitial !== initialTab) {
    setLastInitial(initialTab);
    setTab(initialTab);
  }

  if (!open) return null;

  const handleExportCsv = () => {
    const headers = ['#', 'Time', ...practical.observationColumns.map((c) => (c.unit ? `${c.label} (${c.unit})` : c.label))];
    const body = rows.map((r, idx) => [
      String(idx + 1),
      r.timestamp,
      ...practical.observationColumns.map((c) => `"${(r.values[c.key] ?? '').replace(/"/g, '""')}"`),
    ]);
    const csv = [headers.join(','), ...body.map((b) => b.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${practical.code.toLowerCase()}-observations.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="fixed inset-0 z-40 flex justify-end bg-slate-900/25"
      role="dialog"
      aria-modal="true"
      aria-label="Lab Manual and Observation Record"
    >
      <button
        type="button"
        aria-label="Close notebook backdrop"
        onClick={onClose}
        className="flex-1 cursor-default"
      />

      <div className="flex h-full w-full max-w-lg flex-col border-l border-slate-200 bg-white shadow-xl">
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div className="min-w-0">
            <p className="text-xs text-slate-500">
              <span className="font-mono font-medium">{practical.code}</span>
              <span className="mx-1.5" aria-hidden="true">·</span>
              <span className="capitalize">{practical.subject}</span>
            </p>
            <h2 className="mt-0.5 truncate text-base font-semibold text-slate-900">{practical.title}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close lab notebook"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="border-b border-slate-200 px-5 py-2.5">
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1" role="tablist">
            {(
              [
                ['data', `Observations (${rows.length})`],
                ['manual', 'Manual & Formula'],
                ['viva', 'Viva Voce'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={tab === key}
                onClick={() => setTab(key)}
                className={`flex-1 whitespace-nowrap rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  tab === key ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="lab-scroll flex-1 overflow-y-auto px-5 py-4">
          {tab === 'data' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs text-slate-600">
                  Saved locally in your browser. Click <span className="font-medium text-slate-900">Record Reading</span> in the dock to log trials.
                </p>
                {rows.length > 0 && (
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleExportCsv}
                      className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <Download className="h-3.5 w-3.5" />
                      CSV
                    </button>
                    <button
                      type="button"
                      onClick={onClearRows}
                      className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50"
                    >
                      Clear
                    </button>
                  </div>
                )}
              </div>

              {rows.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-4 py-10 text-center">
                  <p className="text-sm font-medium text-slate-700">No readings recorded yet</p>
                  <p className="mt-1 text-xs text-slate-500">
                    Adjust the 3D apparatus controls and press Record Reading to build your observation table.
                  </p>
                  {savedPracticalSummaries.length > 0 && onJumpPractical && (
                    <div className="mt-4 border-t border-slate-200 pt-3">
                      <p className="text-xs text-slate-500">Saved readings in other practicals:</p>
                      <div className="mt-2 flex flex-wrap justify-center gap-1.5">
                        {savedPracticalSummaries.map((s) => (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() => onJumpPractical(s.id)}
                            className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-800 hover:bg-slate-100"
                          >
                            <span className="font-mono">{s.code}</span> ({s.count})
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="overflow-x-auto rounded-lg border border-slate-200">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-600">
                      <tr>
                        <th className="px-3 py-2 font-medium">#</th>
                        {practical.observationColumns.map((col) => (
                          <th key={col.key} className="whitespace-nowrap px-3 py-2 font-medium">
                            {col.label}
                            {col.unit ? <span className="ml-0.5 text-slate-400">({col.unit})</span> : null}
                          </th>
                        ))}
                        <th className="px-2 py-2 text-right font-medium" aria-label="Actions" />
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 tabular-nums">
                      {rows.map((row, idx) => (
                        <tr key={row.id} className="hover:bg-slate-50/70">
                          <td className="px-3 py-2 font-mono text-slate-500">{idx + 1}</td>
                          {practical.observationColumns.map((col) => (
                            <td key={col.key} className="whitespace-nowrap px-3 py-2 font-mono text-slate-900">
                              {row.values[col.key] ?? '—'}
                            </td>
                          ))}
                          <td className="px-2 py-2 text-right">
                            <button
                              type="button"
                              onClick={() => onDeleteRow(row.id)}
                              aria-label={`Delete reading ${idx + 1}`}
                              className="inline-flex h-7 w-7 items-center justify-center rounded text-slate-400 hover:bg-red-50 hover:text-red-600"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {tab === 'manual' && (
            <div className="space-y-5 text-sm">
              <section>
                <h3 className="text-xs font-semibold tracking-wide text-slate-500 uppercase">Aim</h3>
                <p className="mt-1.5 leading-relaxed text-slate-800">{practical.aim}</p>
              </section>

              <section className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
                <p className="text-xs font-medium text-slate-500">{practical.formulaLabel}</p>
                <p className="mt-1 font-mono text-xs leading-relaxed text-slate-900">{practical.formulaText}</p>
              </section>

              <section>
                <h3 className="text-xs font-semibold tracking-wide text-slate-500 uppercase">Apparatus</h3>
                <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs text-slate-700">
                  {practical.apparatus.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </section>

              <section>
                <h3 className="text-xs font-semibold tracking-wide text-slate-500 uppercase">Procedure</h3>
                <ol className="mt-1.5 list-decimal space-y-1.5 pl-4 text-xs leading-relaxed text-slate-700">
                  {practical.procedure.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ol>
              </section>

              <section>
                <h3 className="text-xs font-semibold tracking-wide text-slate-500 uppercase">Precautions</h3>
                <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs text-slate-700">
                  {practical.precautions.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </section>
            </div>
          )}

          {tab === 'viva' && (
            <div className="divide-y divide-slate-200 rounded-lg border border-slate-200">
              {practical.viva.map((item, idx) => {
                const isOpen = openViva === idx;
                return (
                  <div key={item.question}>
                    <button
                      type="button"
                      onClick={() => setOpenViva(isOpen ? null : idx)}
                      aria-expanded={isOpen}
                      className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left text-sm font-medium text-slate-900 hover:bg-slate-50"
                    >
                      <span>{item.question}</span>
                      <ChevronDown className={`h-4 w-4 shrink-0 text-slate-500 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                    </button>
                    {isOpen && (
                      <div className="border-t border-slate-100 bg-slate-50/70 px-4 py-3 text-xs leading-relaxed text-slate-700">
                        {item.answer}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
