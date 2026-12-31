import type { ObservationRow, SavedLabStore } from '../types/lab';

const STORAGE_KEY = 'labbench3d_store_v1';

const DEFAULT_STORE: SavedLabStore = {
  observations: {},
  completed: [],
};

export function loadLabStore(): SavedLabStore {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STORE;
    const parsed = JSON.parse(raw) as Partial<SavedLabStore>;
    return {
      observations: parsed.observations ?? {},
      completed: Array.isArray(parsed.completed) ? parsed.completed : [],
    };
  } catch {
    return DEFAULT_STORE;
  }
}

export function saveLabStore(store: SavedLabStore): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Ignore quota / privacy mode errors
  }
}

export function appendObservation(
  store: SavedLabStore,
  practicalId: string,
  values: Record<string, string>
): SavedLabStore {
  const row: ObservationRow = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    values,
  };
  const existing = store.observations[practicalId] ?? [];
  const completed = store.completed.includes(practicalId)
    ? store.completed
    : [...store.completed, practicalId];
  return {
    observations: {
      ...store.observations,
      [practicalId]: [...existing, row],
    },
    completed,
  };
}

export function removeObservation(
  store: SavedLabStore,
  practicalId: string,
  rowId: string
): SavedLabStore {
  const existing = store.observations[practicalId] ?? [];
  return {
    ...store,
    observations: {
      ...store.observations,
      [practicalId]: existing.filter((r) => r.id !== rowId),
    },
  };
}

export function clearObservations(store: SavedLabStore, practicalId: string): SavedLabStore {
  const next = { ...store.observations };
  delete next[practicalId];
  return { ...store, observations: next };
}
