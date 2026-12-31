import type { ReadingMetric, SceneFamily } from '../types/lab';

export interface TitrationResult {
  volumeAdded: number;
  equivalenceVolume: number;
  flaskColorHex: number;
  endpointState: 'before' | 'approaching' | 'endpoint' | 'overshot';
  molarityKmno4: number;
  strengthGpl: number;
  isHeatedEnough: boolean;
}

export interface PrismResult {
  incidenceDeg: number;
  refraction1Deg: number;
  refraction2Deg: number;
  emergenceDeg: number;
  deviationDeg: number;
  minDeviationDeg: number;
  refractiveIndex: number;
  totalInternalReflection: boolean;
}

export interface OpticsResult {
  uCm: number;
  vCm: number;
  focalCm: number;
  magnification: number;
  isReal: boolean;
  isVirtual: boolean;
}

export function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * clamp(t, 0, 1);
}

/**
 * Computes redox titration color & stoichiometry for KMnO4 vs Mohr's salt / Oxalic acid.
 * Equivalence volume defaults to 20.0 mL for 0.05 M Mohr's salt (20 mL pipetted).
 */
export function computeTitration(
  volumeAdded: number,
  sampleMolarity: number,
  temperatureC = 25,
  requiresHeating = false
): TitrationResult {
  // 2 KMnO4 + 10 FeSO4 -> ratio 1:5; for 0.05 M Mohr's salt (20 mL), 0.02 M KMnO4 -> 10.0 mL or 0.01 M -> 20.0 mL
  // Use standard board scale: 20.0 mL titre for 0.05 M sample (standard M/100 KMnO4 with M/20 Mohr's salt)
  const equivalenceVolume = Number((sampleMolarity * 400).toFixed(2));
  const v = clamp(volumeAdded, 0, 50);
  const diff = v - equivalenceVolume;
  const isHeatedEnough = !requiresHeating || temperatureC >= 60;

  let endpointState: TitrationResult['endpointState'] = 'before';
  let flaskColorHex = requiresHeating ? 0xf1f5f9 : 0xd6eedb;

  if (diff < -1.0) {
    endpointState = 'before';
    flaskColorHex = requiresHeating ? 0xeef2f6 : 0xcbe8d1;
  } else if (diff < -0.1) {
    endpointState = 'approaching';
    const t = clamp((diff + 1.0) / 0.9, 0, 1);
    flaskColorHex = lerpHexColor(requiresHeating ? 0xeef2f6 : 0xd5ead9, 0xf2c6de, t * 0.45);
  } else if (diff <= 0.35) {
    endpointState = 'endpoint';
    flaskColorHex = 0xe982b8; // permanent faint pink
  } else {
    endpointState = 'overshot';
    const t = clamp((diff - 0.35) / 4.0, 0, 1);
    flaskColorHex = lerpHexColor(0xd14b96, 0x6f105f, t);
  }

  // If oxalic acid is cold, reaction stalls and pink appears falsely or lingers muddy brown
  if (requiresHeating && !isHeatedEnough && v > 0.8 && diff < 0) {
    flaskColorHex = 0xb8865f; // MnO2 brown intermediate when cold
  }

  const molarityKmno4 = v > 0.1 ? (sampleMolarity * 20) / (5 * v) : 0;
  const strengthGpl = molarityKmno4 * 158.03;

  return {
    volumeAdded: v,
    equivalenceVolume,
    flaskColorHex,
    endpointState,
    molarityKmno4,
    strengthGpl,
    isHeatedEnough,
  };
}

export function lerpHexColor(hexA: number, hexB: number, t: number): number {
  const k = clamp(t, 0, 1);
  const rA = (hexA >> 16) & 255;
  const gA = (hexA >> 8) & 255;
  const bA = hexA & 255;
  const rB = (hexB >> 16) & 255;
  const gB = (hexB >> 8) & 255;
  const bB = hexB & 255;
  const r = Math.round(rA + (rB - rA) * k);
  const g = Math.round(gA + (gB - gA) * k);
  const b = Math.round(bA + (bB - bA) * k);
  return (r << 16) | (g << 8) | b;
}

/**
 * Snell's Law calculation for an equilateral glass prism (A = 60°).
 */
export function computePrism(
  incidenceDeg: number,
  refractiveIndex = 1.52,
  prismAngleDeg = 60
): PrismResult {
  const iRad = (clamp(incidenceDeg, 20, 85) * Math.PI) / 180;
  const aRad = (prismAngleDeg * Math.PI) / 180;
  const sinR1 = clamp(Math.sin(iRad) / refractiveIndex, -1, 1);
  const r1Rad = Math.asin(sinR1);
  const r2Rad = aRad - r1Rad;
  const sinE = refractiveIndex * Math.sin(r2Rad);
  const totalInternalReflection = sinE > 1 || sinE < -1;
  const eRad = totalInternalReflection ? Math.PI / 2 : Math.asin(sinE);
  const deviationDeg = totalInternalReflection
    ? 90
    : ((iRad + eRad - aRad) * 180) / Math.PI;
  const minDeviationRad = 2 * Math.asin(clamp(refractiveIndex * Math.sin(aRad / 2), -1, 1)) - aRad;

  return {
    incidenceDeg,
    refraction1Deg: (r1Rad * 180) / Math.PI,
    refraction2Deg: (r2Rad * 180) / Math.PI,
    emergenceDeg: (eRad * 180) / Math.PI,
    deviationDeg,
    minDeviationDeg: (minDeviationRad * 180) / Math.PI,
    refractiveIndex,
    totalInternalReflection,
  };
}

/**
 * Thin lens / spherical mirror equation:
 * Returns positive magnitudes for uCm, vCm, focalCm matching Class 12 sign convention displays.
 */
export function computeThinLens(uCm: number, focalCm: number): OpticsResult {
  const u = Math.max(2, uCm);
  const f = Math.max(5, focalCm);
  const invV = 1 / f - 1 / u;
  const isVirtual = u <= f + 0.01;
  const vSigned = Math.abs(invV) < 1e-4 ? 999 : 1 / invV;
  const m = -vSigned / -u; // sign convention u < 0 => m = v/u
  return {
    uCm: u,
    vCm: Math.min(200, Math.abs(vSigned)),
    focalCm: f,
    magnification: clamp(Math.abs(m), 0.1, 6),
    isReal: !isVirtual,
    isVirtual,
  };
}

export function computeConcaveMirror(uCm: number, focalCm: number): OpticsResult {
  return computeThinLens(uCm, focalCm);
}

/**
 * Experiment 1: Ohm's Law & resistance per cm (manual defaults: R ≈ 1.56 Ω, l = 28 cm).
 */
export function computeOhmsLaw(voltage: number, wireLengthCm: number, resistancePerCm = 1.56 / 28) {
  const resistance = Math.max(0.2, wireLengthCm * resistancePerCm);
  const current = voltage / resistance; // in A
  const currentMa = current * 1000;
  return { voltage, current, currentMa, resistance, resistancePerCm };
}

/**
 * Experiment 2 & 3: Metre Bridge balance point: R / X = l / (100 - l) => l = 100 * R / (R + X)
 */
export function computeMeterBridge(knownR: number, unknownX: number, jockeyPosCm: number) {
  const balanceCm = (100 * knownR) / (knownR + unknownX);
  const diff = jockeyPosCm - balanceCm;
  const deflection = clamp(diff * 0.9, -30, 30);
  const calculatedX =
    jockeyPosCm > 1 && jockeyPosCm < 99 ? (knownR * (100 - jockeyPosCm)) / jockeyPosCm : 0;
  return { balanceCm, deflection, calculatedX, isNull: Math.abs(diff) <= 0.6 };
}

/**
 * Experiment 2: Specific resistance (resistivity) rho = X * pi * D^2 / (4 * L) (in Ω·cm).
 */
export function computeSpecificResistance(resistanceX: number, diameterCm: number, lengthCm: number): number {
  return (resistanceX * Math.PI * diameterCm * diameterCm) / Math.max(0.1, 4 * lengthCm);
}

/**
 * Experiment 4: Galvanometer half-deflection method (manual values: G = 70.8 Ω, k = 2.19e-5 A/div).
 */
export function computeGalvanometerMerit(
  emf: number,
  highR: number,
  shuntS: number,
  key1Closed: boolean,
  key2Closed: boolean
) {
  const gTrue = 70.8;
  const kTrue = 2.19e-5;
  if (!key1Closed) {
    return { theta: 0, thetaFull: 0, gCalc: (highR * shuntS) / Math.max(1, highR - shuntS), merit: kTrue };
  }
  const thetaFull = clamp(emf / ((highR + gTrue) * kTrue), 0, 30);
  const effectiveG = (gTrue * shuntS) / (gTrue + shuntS);
  const totalWithShunt = highR + effectiveG;
  const iThroughGalvo = (emf / totalWithShunt) * (shuntS / (gTrue + shuntS));
  const theta = key2Closed ? clamp(iThroughGalvo / kTrue, 0, 30) : thetaFull;
  const merit = thetaFull > 0.01 ? emf / ((highR + gTrue) * thetaFull) : kTrue;
  return { theta, thetaFull, gCalc: (highR * shuntS) / Math.max(1, highR - shuntS), merit };
}

/**
 * Experiment 5: Galvanometer conversion to Ammeter (0 to I0 amperes).
 * Manual: G = 70.8 Ω, k = 2.19e-5 A/div, N0 = 30 => Ig = 6.57e-4 A, S = 0.0155 Ω for I0 = 3 A.
 */
export function computeGalvoToAmmeter(targetRangeA: number, currentA: number) {
  const g = 70.8;
  const k = 2.19e-5;
  const n0 = 30;
  const iG = n0 * k;
  const i0 = Math.max(0.1, targetRangeA);
  const shuntS = (iG * g) / (i0 - iG);
  const rCm = 0.049;
  const rho = 1.92e-6;
  const wireLenCm = (shuntS * Math.PI * rCm * rCm) / rho;
  const lc = i0 / n0;
  const deflection = clamp(currentA / lc, 0, 30);
  return { iG, shuntS, wireLenCm, lc, deflection, readingA: deflection * lc };
}

/**
 * Experiment 10: Concave lens focal length via convex lens combination: f = (u * v) / (u - v)
 */
export function computeConcaveLensCombo(uCm: number, fConcaveCm = -17.0) {
  const u = Math.max(2, uCm);
  const invV = 1 / u + 1 / fConcaveCm;
  const v = Math.abs(invV) < 1e-4 ? 99 : Math.abs(1 / invV);
  const fCalc = Math.abs(u - v) < 0.05 ? fConcaveCm : (u * v) / (u - v);
  return { uCm: u, vCm: clamp(v, 3, 40), fConcaveCm, fCalc };
}

/**
 * Experiment 13: P-N Junction diode I-V matching manual ranges (Forward 0–1.0 V / mA, Reverse 0–45 V / µA).
 */
export function computeDiodeVI(voltageV: number, mode: 'forward' | 'reverse', material: 'Si' | 'Ge' = 'Si') {
  if (mode === 'forward') {
    const v = clamp(voltageV, 0, 1.0);
    const knee = material === 'Si' ? 0.55 : 0.25;
    const iMa =
      v <= 0.02
        ? 0
        : v < knee
          ? clamp(0.4 + Math.pow(v / knee, 2.3) * 2.8, 0, 30)
          : clamp(2.8 + Math.pow((v - knee) / 0.35, 1.35) * 5.2, 0, 30);
    return { voltageV: v, current: iMa, unit: 'mA', depletionScale: clamp(1.0 - v * 0.85, 0.14, 1.0) };
  }
  const vr = clamp(voltageV, 0, 45);
  const iUa = vr <= 0.5 ? 0 : clamp(1.4 * vr + 0.006 * vr * vr, 0, 90);
  return { voltageV: vr, current: iUa, unit: 'µA', depletionScale: clamp(1.0 + vr * 0.03, 1.0, 2.3) };
}

/**
 * Activity 3: Household 3-bulb parallel circuit (20 W, 50 W, 100 W at 220 V AC).
 */
export function computeHouseholdCircuit(b1: boolean, b2: boolean, b3: boolean, fuseIntact: boolean) {
  if (!fuseIntact) return { totalPowerW: 0, currentA: 0, fuseOk: false };
  const totalPowerW = (b1 ? 20 : 0) + (b2 ? 50 : 0) + (b3 ? 100 : 0);
  const currentA = totalPowerW / 220;
  return { totalPowerW, currentA, fuseOk: true };
}

/**
 * Activity 11: Malus's Law for polaroid analyser angle theta (degrees).
 */
export function computePolarisation(angleDeg: number) {
  const rad = (angleDeg * Math.PI) / 180;
  const transmitted = Math.pow(Math.cos(rad), 2); // 0 to 1 of polarised beam
  return { angleDeg, transmitted, pct: Math.round(transmitted * 100) };
}

/**
 * Activity 12: Single-slit diffraction fringe half-width (first minimum sin(theta) = lambda / d).
 */
export function computeDiffraction(slitMm: number, distanceM: number, wavelengthNm = 650) {
  const dM = Math.max(0.02, slitMm) * 1e-3;
  const lambdaM = wavelengthNm * 1e-9;
  const sinTheta = clamp(lambdaM / dM, 0, 0.99);
  const thetaDeg = (Math.asin(sinTheta) * 180) / Math.PI;
  const centralWidthMm = (2 * distanceM * lambdaM * 1000) / dM;
  return { slitMm, distanceM, wavelengthNm, thetaDeg, centralWidthMm };
}

/**
 * Chemical Kinetics: Na2S2O3 + 2HCl -> 2NaCl + SO2 + H2O + S(s)
 */
export function computeKinetics(concM: number, tempC: number, elapsedSec: number) {
  const baseTime = 42;
  const concFactor = 0.05 / Math.max(0.01, concM);
  const tempFactor = Math.pow(0.5, (tempC - 25) / 14);
  const crossDisappearTime = clamp(baseTime * concFactor * tempFactor, 6, 120);
  const turbidity = clamp(elapsedSec / crossDisappearTime, 0, 1);
  return {
    crossDisappearTime,
    turbidity,
    rate: 1 / crossDisappearTime,
    isObscured: turbidity >= 0.96,
  };
}

/**
 * Enthalpy calorimeter ΔT calculation.
 */
export function computeCalorimetry(reaction: 'neutralization' | 'dissolution', volumeMl: number, progress: number) {
  const tInitial = 25.0;
  const deltaMax =
    reaction === 'neutralization'
      ? 6.8 * (50 / Math.max(20, volumeMl))
      : -4.2 * (50 / Math.max(20, volumeMl));
  const currentTemp = tInitial + deltaMax * clamp(progress, 0, 1);
  const heatJ = 4.184 * (volumeMl * 2) * (currentTemp - tInitial);
  return { tInitial, currentTemp, deltaT: currentTemp - tInitial, heatJ, isExothermic: reaction === 'neutralization' };
}

/**
 * Daniell cell Nernst equation: E = 1.10 - (0.0591/2) * log10([Zn2+] / [Cu2+])
 */
export function computeDaniellCell(znConc: number, cuConc: number) {
  const q = Math.max(0.001, znConc) / Math.max(0.001, cuConc);
  const emf = 1.1 - (0.0591 / 2) * Math.log10(q);
  return { emf: clamp(emf, 0.85, 1.35), q };
}

export const FLAME_COLORS: Record<string, { label: string; colorHex: number; observation: string }> = {
  cu: { label: 'Cu²⁺ (Copper)', colorHex: 0x10b981, observation: 'Bluish-green flame' },
  ba: { label: 'Ba²⁺ (Barium)', colorHex: 0x84cc16, observation: 'Apple green flame' },
  sr: { label: 'Sr²⁺ (Strontium)', colorHex: 0xe11d48, observation: 'Crimson red flame' },
  ca: { label: 'Ca²⁺ (Calcium)', colorHex: 0xea580c, observation: 'Brick red flame' },
  na: { label: 'Na⁺ (Sodium)', colorHex: 0xfacc15, observation: 'Golden yellow flame' },
  k: { label: 'K⁺ (Potassium)', colorHex: 0xa855f7, observation: 'Lilac / violet flame' },
};

export const COMPONENT_INFO_MAP: Record<
  string,
  { name: string; legs: string; forward: string; reverse: string; light: string }
> = {
  resistor: { name: 'Carbon Resistor', legs: '2 terminals', forward: 'Steady deflection', reverse: 'Steady deflection', light: 'No' },
  capacitor: { name: 'Electrolytic Capacitor', legs: '2 terminals', forward: 'Initial kick → 0', reverse: 'Initial kick → 0', light: 'No' },
  diode: { name: 'P–N Diode', legs: '2 terminals', forward: 'Conducts (steady)', reverse: 'Zero deflection', light: 'No' },
  led: { name: 'LED', legs: '2 terminals', forward: 'Conducts & glows', reverse: 'Zero deflection', light: 'Yes' },
  transistor: { name: 'Transistor (NPN/PNP)', legs: '3 terminals (E, B, C)', forward: 'B–E / B–C junction', reverse: 'Blocked', light: 'No' },
  ic: { name: 'Integrated Circuit (DIP-8)', legs: '8 terminals (>3)', forward: 'Multi-pin package', reverse: 'N/A', light: 'No' },
};

/**
 * Generates live formatted readout metrics shown cleanly in the dock HUD.
 */
export function getLiveMetrics(
  id: SceneFamily,
  state: Record<string, number | string | boolean>
): { metrics: ReadingMetric[]; observationRow: Record<string, string> } {
  switch (id) {
    // ---- CHEMISTRY ----
    case 'titration-mohr':
    case 'titration-oxalic': {
      const vol = Number(state.volume ?? 0);
      const sampleM = Number(state.molarity ?? 0.05);
      const temp = Number(state.temperature ?? (id === 'titration-oxalic' ? 28 : 25));
      const res = computeTitration(vol, sampleM, temp, id === 'titration-oxalic');
      const statusText =
        res.endpointState === 'endpoint'
          ? 'Faint Pink Endpoint'
          : res.endpointState === 'overshot'
            ? 'Overshot'
            : res.endpointState === 'approaching'
              ? 'Near Endpoint'
              : 'Colorless / Pale';
      return {
        metrics: [
          { label: 'Volume', value: vol.toFixed(1), unit: 'mL' },
          { label: 'Molarity', value: res.molarityKmno4 > 0 ? res.molarityKmno4.toFixed(4) : '—', unit: 'M' },
          { label: 'State', value: statusText },
        ],
        observationRow: {
          initial: '0.0',
          final: vol.toFixed(1),
          volume: vol.toFixed(1),
          molarity: res.molarityKmno4.toFixed(4),
          state: statusText,
        },
      };
    }

    case 'salt-flame': {
      const ion = String(state.ion ?? 'cu');
      const flame = FLAME_COLORS[ion] ?? FLAME_COLORS.cu;
      return {
        metrics: [
          { label: 'Cation', value: flame.label.split(' ')[0] },
          { label: 'Flame', value: flame.observation },
        ],
        observationRow: {
          salt: flame.label,
          flame: flame.observation,
          inference: `Indicates presence of ${flame.label.split(' ')[0]}`,
        },
      };
    }

    case 'salt-cations': {
      const map: Record<string, { reagent: string; result: string; formula: string }> = {
        pb: { reagent: 'KI solution', result: 'Yellow crystalline precipitate', formula: 'PbI₂ ↓' },
        cu: { reagent: 'Excess NH₄OH', result: 'Deep azure blue solution', formula: '[Cu(NH₃)₄]²⁺' },
        fe: { reagent: 'K₄[Fe(CN)₆]', result: 'Prussian blue precipitate', formula: 'Fe₄[Fe(CN)₆]₃' },
        zn: { reagent: 'NaOH (dropwise)', result: 'White gelatinous precipitate', formula: 'Zn(OH)₂ ↓' },
        nh4: { reagent: 'Nessler’s reagent', result: 'Brown precipitate', formula: 'NH₂·HgO·HgI' },
      };
      const ion = String(state.cation ?? 'cu');
      const entry = map[ion] ?? map.cu;
      const added = Boolean(state.reagentAdded);
      return {
        metrics: [
          { label: 'Reagent', value: entry.reagent },
          { label: 'Result', value: added ? entry.result : 'Pending addition' },
        ],
        observationRow: {
          cation: ion.toUpperCase(),
          reagent: entry.reagent,
          result: added ? `${entry.result} (${entry.formula})` : 'Not added',
        },
      };
    }

    case 'salt-anions': {
      const map: Record<string, { reagent: string; result: string }> = {
        co3: { reagent: 'Dil. H₂SO₄ + Limewater', result: 'Brisk effervescence, milky limewater' },
        cl: { reagent: 'AgNO₃ + dil. HNO₃', result: 'Curdy white AgCl precipitate' },
        so4: { reagent: 'BaCl₂ solution', result: 'Heavy white BaSO₄ precipitate' },
        no3: { reagent: 'FeSO₄ + Conc. H₂SO₄', result: 'Brown ring at junction' },
        i: { reagent: 'Conc. H₂SO₄ (warm)', result: 'Violet iodine vapours' },
      };
      const ion = String(state.anion ?? 'no3');
      const entry = map[ion] ?? map.no3;
      const added = Boolean(state.reagentAdded);
      return {
        metrics: [
          { label: 'Test', value: entry.reagent },
          { label: 'Observation', value: added ? entry.result : 'Awaiting reagent' },
        ],
        observationRow: {
          anion: ion.toUpperCase(),
          reagent: entry.reagent,
          result: added ? entry.result : 'Pending',
        },
      };
    }

    case 'functional-groups': {
      const map: Record<string, { group: string; test: string; result: string }> = {
        alcohol: { group: '-OH (Alcohol)', test: 'Ceric Ammonium Nitrate', result: 'Wine-red coloration' },
        aldehyde: { group: '-CHO (Aldehyde)', test: 'Tollens’ Reagent', result: 'Silver mirror on glass wall' },
        ketone: { group: '>C=O (Ketone)', test: '2,4-DNP Test', result: 'Yellow-orange precipitate' },
        acid: { group: '-COOH (Acid)', test: 'NaHCO₃ Solution', result: 'Brisk CO₂ effervescence' },
        phenol: { group: 'Ar-OH (Phenol)', test: 'Neutral FeCl₃', result: 'Deep violet coloration' },
      };
      const grp = String(state.group ?? 'aldehyde');
      const entry = map[grp] ?? map.aldehyde;
      const added = Boolean(state.reagentAdded);
      return {
        metrics: [
          { label: 'Test', value: entry.test },
          { label: 'Result', value: added ? entry.result : 'Add reagent to test' },
        ],
        observationRow: {
          group: entry.group,
          test: entry.test,
          result: added ? entry.result : 'Pending',
        },
      };
    }

    case 'kinetics-thiosulfate': {
      const conc = Number(state.concentration ?? 0.05);
      const temp = Number(state.temperature ?? 25);
      const elapsed = Number(state.elapsed ?? 0);
      const res = computeKinetics(conc, temp, elapsed);
      return {
        metrics: [
          { label: 'Time (t)', value: elapsed.toFixed(1), unit: 's' },
          { label: 'Fade at', value: res.crossDisappearTime.toFixed(1), unit: 's' },
          { label: 'Rate (1/t)', value: res.rate.toFixed(3), unit: 's⁻¹' },
        ],
        observationRow: {
          conc: conc.toFixed(2),
          temp: temp.toFixed(0),
          time: res.crossDisappearTime.toFixed(1),
          rate: res.rate.toFixed(3),
        },
      };
    }

    case 'enthalpy-calorimeter': {
      const rxn = state.reaction === 'dissolution' ? 'dissolution' : 'neutralization';
      const vol = Number(state.volume ?? 50);
      const prog = Number(state.progress ?? 0);
      const res = computeCalorimetry(rxn, vol, prog);
      return {
        metrics: [
          { label: 'Temp', value: res.currentTemp.toFixed(2), unit: '°C' },
          { label: 'ΔT', value: `${res.deltaT >= 0 ? '+' : ''}${res.deltaT.toFixed(2)}`, unit: '°C' },
          { label: 'Heat (q)', value: res.heatJ.toFixed(0), unit: 'J' },
        ],
        observationRow: {
          reaction: rxn === 'neutralization' ? 'HCl + NaOH' : 'NH₄Cl + H₂O',
          tInitial: res.tInitial.toFixed(1),
          tFinal: res.currentTemp.toFixed(2),
          deltaT: res.deltaT.toFixed(2),
        },
      };
    }

    case 'colloid-sol': {
      const sample = String(state.sample ?? 'feoh3');
      const laser = Boolean(state.laserOn);
      const label =
        sample === 'feoh3' ? 'Fe(OH)₃ Sol (Lyophobic)' : sample === 'starch' ? 'Starch Sol (Lyophilic)' : 'NaCl True Solution';
      return {
        metrics: [
          { label: 'Medium', value: label },
          { label: 'Tyndall', value: !laser ? 'Laser Off' : sample === 'nacl' ? 'No Scattering' : 'Strong Cone' },
        ],
        observationRow: {
          sample: label,
          tyndall: sample === 'nacl' ? 'Negative' : 'Positive scattering cone',
          type: sample === 'feoh3' ? 'Lyophobic' : sample === 'starch' ? 'Lyophilic' : 'True solution',
        },
      };
    }

    case 'daniell-cell': {
      const zn = Number(state.znConc ?? 1.0);
      const cu = Number(state.cuConc ?? 1.0);
      const res = computeDaniellCell(zn, cu);
      return {
        metrics: [
          { label: 'Ecell', value: res.emf.toFixed(3), unit: 'V' },
          { label: 'Q = [Zn²⁺]/[Cu²⁺]', value: res.q.toFixed(2) },
        ],
        observationRow: {
          zn: zn.toFixed(2),
          cu: cu.toFixed(2),
          emf: res.emf.toFixed(3),
        },
      };
    }

    // ---- PHYSICS MANUAL 2024-25 (EXPERIMENTS) ----
    case 'phy-exp-1': {
      const keyOn = Boolean(state.keyClosed ?? true);
      const v = keyOn ? Number(state.voltage ?? 0.55) : 0;
      const len = Number(state.wireLength ?? 28);
      const res = computeOhmsLaw(v, len);
      return {
        metrics: [
          { label: 'V', value: res.voltage.toFixed(2), unit: 'V' },
          { label: 'I', value: res.currentMa.toFixed(0), unit: 'mA' },
          { label: 'R', value: keyOn ? res.resistance.toFixed(2) : '—', unit: keyOn ? 'Ω' : '' },
          { label: 'R/l', value: (res.resistance / len * 100).toFixed(2), unit: '×10⁻² Ω/cm' },
        ],
        observationRow: {
          current: `${res.currentMa.toFixed(0)}`,
          voltage: res.voltage.toFixed(2),
          resistance: res.resistance.toFixed(2),
          rPerCm: `${(res.resistance / len).toFixed(4)}`,
        },
      };
    }

    case 'phy-exp-2': {
      const r = Number(state.knownR ?? 4);
      const jockey = Number(state.jockey ?? 60);
      const dCm = Number(state.diameterCm ?? 0.035);
      const lWire = Number(state.wireLength ?? 25);
      const res = computeMeterBridge(r, 2.68, jockey);
      const rho = computeSpecificResistance(res.calculatedX, dCm, lWire);
      return {
        metrics: [
          { label: 'l', value: jockey.toFixed(1), unit: 'cm' },
          { label: 'X', value: res.calculatedX.toFixed(2), unit: 'Ω' },
          { label: 'ρ', value: (rho * 1e4).toFixed(2), unit: '×10⁻⁴ Ω·cm' },
        ],
        observationRow: {
          knownR: r.toFixed(1),
          l: jockey.toFixed(1),
          l2: (100 - jockey).toFixed(1),
          unknownX: res.calculatedX.toFixed(2),
          rho: `${(rho * 1e4).toFixed(2)}e-4`,
        },
      };
    }

    case 'phy-exp-3': {
      const mode = String(state.mode ?? 'series');
      const r = Number(state.knownR ?? 2.2);
      const targetMap: Record<string, { label: string; x: number }> = {
        r1: { label: 'r₁ only', x: 1.24 },
        r2: { label: 'r₂ only', x: 1.51 },
        series: { label: 'Series (r₁+r₂)', x: 2.75 },
        parallel: { label: 'Parallel (r₁∥r₂)', x: 0.68 },
      };
      const target = targetMap[mode] ?? targetMap.series;
      const jockey = Number(state.jockey ?? 45);
      const res = computeMeterBridge(r, target.x, jockey);
      return {
        metrics: [
          { label: 'Coil', value: target.label },
          { label: 'l', value: jockey.toFixed(1), unit: 'cm' },
          { label: 'r', value: res.calculatedX.toFixed(2), unit: 'Ω' },
          { label: 'Null', value: res.isNull ? '0 div' : `${res.deflection.toFixed(1)} div` },
        ],
        observationRow: {
          mode: target.label,
          knownR: r.toFixed(1),
          l: jockey.toFixed(1),
          l2: (100 - jockey).toFixed(1),
          rCalc: res.calculatedX.toFixed(2),
        },
      };
    }

    case 'phy-exp-4': {
      const r = Number(state.highR ?? 4500);
      const s = Number(state.shuntS ?? 70);
      const k1 = Boolean(state.key1Closed ?? true);
      const k2 = Boolean(state.key2Closed ?? false);
      const res = computeGalvanometerMerit(3.0, r, s, k1, k2);
      return {
        metrics: [
          { label: 'θ', value: res.theta.toFixed(1), unit: 'div' },
          { label: 'G', value: res.gCalc.toFixed(1), unit: 'Ω' },
          { label: 'k', value: (res.merit * 1e5).toFixed(2), unit: '×10⁻⁵ A/div' },
        ],
        observationRow: {
          r: r.toFixed(0),
          theta: res.thetaFull.toFixed(1),
          s: s.toFixed(0),
          g: res.gCalc.toFixed(1),
          k: `${(res.merit * 1e5).toFixed(2)}e-5`,
        },
      };
    }

    case 'phy-exp-5': {
      const targetRange = Number(state.rangeA ?? 3.0);
      const currentA = Number(state.currentA ?? 0.7);
      const res = computeGalvoToAmmeter(targetRange, currentA);
      return {
        metrics: [
          { label: 'Shunt S', value: res.shuntS.toFixed(4), unit: 'Ω' },
          { label: 'Wire l', value: res.wireLenCm.toFixed(1), unit: 'cm' },
          { label: 'I (Conv)', value: res.readingA.toFixed(2), unit: 'A' },
        ],
        observationRow: {
          theta: res.deflection.toFixed(1),
          i1: res.readingA.toFixed(2),
          i2: currentA.toFixed(2),
          shunt: res.shuntS.toFixed(4),
        },
      };
    }

    case 'phy-exp-6': {
      const u = Number(state.objectU ?? 21);
      const res = computeConcaveMirror(u, 10.5);
      return {
        metrics: [
          { label: 'u', value: `-${res.uCm.toFixed(1)}`, unit: 'cm' },
          { label: 'v', value: res.isVirtual ? `+${res.vCm.toFixed(1)}` : `-${res.vCm.toFixed(1)}`, unit: 'cm' },
          { label: 'f', value: `-${res.focalCm.toFixed(1)}`, unit: 'cm' },
        ],
        observationRow: {
          u: res.uCm.toFixed(1),
          v: res.vCm.toFixed(1),
          invU: (1 / res.uCm).toFixed(3),
          invV: (1 / res.vCm).toFixed(3),
        },
      };
    }

    case 'phy-exp-7': {
      const lensPos = Number(state.lensPos ?? 50);
      const mirrorPos = Number(state.mirrorPos ?? 60);
      const rVal = 13.8;
      const imgPos = mirrorPos + rVal;
      return {
        metrics: [
          { label: 'L–M', value: (mirrorPos - lensPos).toFixed(1), unit: 'cm' },
          { label: 'R (MI)', value: rVal.toFixed(1), unit: 'cm' },
          { label: 'f = R/2', value: `+${(rVal / 2).toFixed(1)}`, unit: 'cm' },
        ],
        observationRow: {
          lensPos: lensPos.toFixed(1),
          mirrorPos: mirrorPos.toFixed(1),
          imgPos: imgPos.toFixed(1),
          radius: rVal.toFixed(1),
          f: (rVal / 2).toFixed(1),
        },
      };
    }

    case 'phy-exp-9': {
      const u = Number(state.objectU ?? 20);
      const res = computeThinLens(u, 10.1);
      return {
        metrics: [
          { label: 'u', value: res.uCm.toFixed(1), unit: 'cm' },
          { label: 'v', value: res.vCm.toFixed(1), unit: 'cm' },
          { label: 'f', value: `+${res.focalCm.toFixed(1)}`, unit: 'cm' },
        ],
        observationRow: {
          u: res.uCm.toFixed(1),
          v: res.vCm.toFixed(1),
          invU: (1 / res.uCm).toFixed(3),
          invV: (1 / res.vCm).toFixed(3),
        },
      };
    }

    case 'phy-exp-10': {
      const u = Number(state.uDist ?? 6.5);
      const res = computeConcaveLensCombo(u, -17.0);
      return {
        metrics: [
          { label: 'u (IL₂)', value: res.uCm.toFixed(1), unit: 'cm' },
          { label: 'v (I′L₂)', value: res.vCm.toFixed(1), unit: 'cm' },
          { label: 'f', value: `${res.fCalc.toFixed(1)}`, unit: 'cm' },
        ],
        observationRow: {
          u: res.uCm.toFixed(1),
          v: res.vCm.toFixed(1),
          f: res.fCalc.toFixed(1),
        },
      };
    }

    case 'phy-exp-11': {
      const i = Number(state.incidence ?? 45);
      const n = Number(state.refractiveIndex ?? 1.508);
      const res = computePrism(i, n);
      return {
        metrics: [
          { label: 'i', value: res.incidenceDeg.toFixed(1), unit: '°' },
          { label: 'D', value: res.totalInternalReflection ? 'TIR' : res.deviationDeg.toFixed(1), unit: res.totalInternalReflection ? '' : '°' },
          { label: 'μ', value: res.refractiveIndex.toFixed(4) },
        ],
        observationRow: {
          i: res.incidenceDeg.toFixed(1),
          e: res.totalInternalReflection ? 'TIR' : res.emergenceDeg.toFixed(1),
          delta: res.totalInternalReflection ? 'TIR' : res.deviationDeg.toFixed(1),
          mu: res.refractiveIndex.toFixed(4),
        },
      };
    }

    case 'phy-exp-13': {
      const mode = state.bias === 'reverse' ? 'reverse' : 'forward';
      const v = Number(state.voltage ?? (mode === 'forward' ? 0.6 : 20));
      const res = computeDiodeVI(v, mode, 'Si');
      return {
        metrics: [
          { label: 'Mode', value: mode === 'forward' ? 'Forward' : 'Reverse' },
          { label: 'V', value: res.voltageV.toFixed(mode === 'forward' ? 2 : 0), unit: 'V' },
          { label: 'I', value: res.current.toFixed(1), unit: res.unit },
        ],
        observationRow: {
          bias: mode === 'forward' ? 'Forward' : 'Reverse',
          voltage: res.voltageV.toFixed(mode === 'forward' ? 2 : 0),
          current: `${res.current.toFixed(1)} ${res.unit}`,
        },
      };
    }

    // ---- PHYSICS MANUAL 2024-25 (ACTIVITIES) ----
    case 'phy-act-3': {
      const b1 = Boolean(state.bulb20);
      const b2 = Boolean(state.bulb50);
      const b3 = Boolean(state.bulb100);
      const fuse = Boolean(state.fuseIntact ?? true);
      const res = computeHouseholdCircuit(b1, b2, b3, fuse);
      return {
        metrics: [
          { label: 'Power', value: String(res.totalPowerW), unit: 'W' },
          { label: 'Current', value: res.currentA.toFixed(2), unit: 'A' },
          { label: 'Fuse', value: fuse ? 'Intact' : 'Blown' },
        ],
        observationRow: {
          bulbs: [b1 ? '20W' : '', b2 ? '50W' : '', b3 ? '100W' : ''].filter(Boolean).join(' + ') || 'None',
          power: `${res.totalPowerW} W`,
          current: `${res.currentA.toFixed(2)} A`,
          fuse: fuse ? 'OK' : 'Blown',
        },
      };
    }

    case 'phy-act-4': {
      const step = String(state.stage ?? 'complete');
      const labels: Record<string, string> = {
        series: 'Ammeter in Series',
        parallel: 'Voltmeter in Parallel',
        complete: 'Circuit Complete',
      };
      return {
        metrics: [
          { label: 'Stage', value: labels[step] ?? 'Complete' },
          { label: 'Key', value: state.keyClosed ? 'Closed' : 'Open' },
        ],
        observationRow: {
          stage: labels[step] ?? 'Complete',
          key: state.keyClosed ? 'Closed' : 'Open',
          status: step === 'complete' && state.keyClosed ? 'Functional' : 'Assembling',
        },
      };
    }

    case 'phy-act-6': {
      const fixed = Boolean(state.corrected);
      const key = Boolean(state.keyClosed ?? true);
      return {
        metrics: [
          { label: 'Circuit', value: fixed ? 'Corrected' : 'Faulty (Open)' },
          { label: 'Status', value: fixed && key ? 'Functional' : 'No Current' },
        ],
        observationRow: {
          state: fixed ? 'Corrected Order' : 'Wrong Order',
          key: key ? 'Closed' : 'Open',
          result: fixed && key ? 'Meters read normally' : 'Open / Fault detected',
        },
      };
    }

    case 'phy-act-8': {
      const comp = String(state.component ?? 'led');
      const rev = Boolean(state.reversed);
      const info = COMPONENT_INFO_MAP[comp] ?? COMPONENT_INFO_MAP.led;
      return {
        metrics: [
          { label: 'Part', value: info.name },
          { label: 'Legs', value: info.legs },
          { label: 'Meter', value: rev ? info.reverse : info.forward },
        ],
        observationRow: {
          part: info.name,
          legs: info.legs,
          meter: rev ? info.reverse : info.forward,
          light: info.light,
        },
      };
    }

    case 'phy-act-11': {
      const angle = Number(state.angleDeg ?? 0);
      const res = computePolarisation(angle);
      return {
        metrics: [
          { label: 'Angle θ', value: angle.toFixed(0), unit: '°' },
          { label: 'Intensity', value: `${res.pct}%` },
          { label: 'State', value: res.pct < 5 ? 'Crossed (Dark)' : res.pct > 90 ? 'Parallel (Bright)' : 'Partial' },
        ],
        observationRow: {
          angle: `${angle.toFixed(0)}°`,
          cos2: res.transmitted.toFixed(3),
          intensity: `${res.pct}%`,
        },
      };
    }

    case 'phy-act-12': {
      const slit = Number(state.slitMm ?? 0.14);
      const dist = Number(state.distanceM ?? 0.5);
      const res = computeDiffraction(slit, dist);
      return {
        metrics: [
          { label: 'Slit d', value: slit.toFixed(2), unit: 'mm' },
          { label: 'Screen D', value: dist.toFixed(2), unit: 'm' },
          { label: 'Width 2y₁', value: res.centralWidthMm.toFixed(1), unit: 'mm' },
        ],
        observationRow: {
          slit: `${slit.toFixed(2)} mm`,
          dist: `${dist.toFixed(2)} m`,
          width: `${res.centralWidthMm.toFixed(1)} mm`,
        },
      };
    }
  }
}
