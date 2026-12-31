export type Subject = 'chemistry' | 'physics';

export type CameraPresetId = 'default' | 'closeup' | 'top' | 'side';

export interface CameraPreset {
  id: CameraPresetId;
  label: string;
  position: [number, number, number];
  target: [number, number, number];
}

export type SceneFamily =
  | 'titration-mohr'
  | 'titration-oxalic'
  | 'salt-flame'
  | 'salt-cations'
  | 'salt-anions'
  | 'functional-groups'
  | 'kinetics-thiosulfate'
  | 'enthalpy-calorimeter'
  | 'colloid-sol'
  | 'daniell-cell'
  | 'phy-exp-1'
  | 'phy-exp-2'
  | 'phy-exp-3'
  | 'phy-exp-4'
  | 'phy-exp-5'
  | 'phy-exp-6'
  | 'phy-exp-7'
  | 'phy-exp-9'
  | 'phy-exp-10'
  | 'phy-exp-11'
  | 'phy-exp-13'
  | 'phy-act-3'
  | 'phy-act-4'
  | 'phy-act-6'
  | 'phy-act-8'
  | 'phy-act-11'
  | 'phy-act-12';

export type ControlDef =
  | {
      kind: 'slider';
      key: string;
      label: string;
      unit: string;
      min: number;
      max: number;
      step: number;
    }
  | {
      kind: 'select';
      key: string;
      label: string;
      options: { value: string; label: string }[];
    }
  | {
      kind: 'toggle';
      key: string;
      label: string;
    };

export interface ReadingMetric {
  label: string;
  value: string;
  unit?: string;
}

export interface VivaQuestion {
  question: string;
  answer: string;
}

export interface ObservationRow {
  id: string;
  timestamp: string;
  values: Record<string, string>;
}

export interface PracticalDefinition {
  id: SceneFamily;
  code: string;
  subject: Subject;
  unit: string;
  title: string;
  shortTitle: string;
  aim: string;
  apparatus: string[];
  formulaLabel: string;
  formulaText: string;
  procedure: string[];
  precautions: string[];
  viva: VivaQuestion[];
  controls: ControlDef[];
  defaults: Record<string, number | string | boolean>;
  observationColumns: { key: string; label: string; unit?: string }[];
  cameraPresets: Record<CameraPresetId, CameraPreset>;
  quickActions?: {
    id: string;
    label: string;
  }[];
}

export interface PartInfo {
  name: string;
  detail: string;
}

export interface SavedLabStore {
  observations: Record<string, ObservationRow[]>;
  completed: string[];
}
